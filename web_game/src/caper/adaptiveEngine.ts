import type { ArchetypeLibrary } from './archetypes';
import { BeliefStateV4, type BeliefConfigV4 } from './beliefV4';
import { CandidateGenerator } from './candidateGenerator';
import type { EncounterComposition } from './composition';
import { CompositionConstraintEngine, type WorldContext } from './constraints';
import {
  computeBaselineDifficulty,
  evaluateBehaviouralSuitability,
} from './difficultyModel';
import { clamp, mulberry32, ndtr } from './math';
import type { OodCalibrationWrapper } from './oodCalibrator';
import type { EncounterHistoryEntry, EncounterTelemetry, GeneratedEncounterPlan } from '../types';

export type HorizonMode =
  | 'always_h1'
  | 'always_h2'
  | 'std_gated'
  | 'entropy_gated'
  | 'info_gated'
  | 'cold_or_shift_gated';

export interface AdaptiveBhBrsConfig {
  horizonMode: HorizonMode;
  stdThreshold: number;
  entropyThreshold: number;
  epistemicSpreadThreshold: number;
  shiftProbThreshold: number;
  coldStepsLimit: number;
  wD: number;
  wB: number;
  wN: number;
  wC: number;
  suitabilitySigma: number;
  deltaOverload: number;
  alphaOverload: number;
  lookaheadGamma: number;
  lookaheadTopM: number;
  historyDecay: number;
  historyWindow: number;
  tieEpsilon: number;
}

export const FROZEN_V4_CONFIG: AdaptiveBhBrsConfig = {
  horizonMode: 'cold_or_shift_gated',
  stdThreshold: 0.11,
  entropyThreshold: 0.72,
  epistemicSpreadThreshold: 0.055,
  shiftProbThreshold: 0.2,
  coldStepsLimit: 4,
  wD: 0.5,
  wB: 0.18,
  wN: 0.18,
  wC: 0.14,
  suitabilitySigma: 0.18,
  deltaOverload: 0.25,
  alphaOverload: 0.2,
  lookaheadGamma: 1.4,
  lookaheadTopM: 8,
  historyDecay: 0.65,
  historyWindow: 8,
  tieEpsilon: 1e-6,
};

export const MATCHED_H1_CONFIG: AdaptiveBhBrsConfig = {
  ...FROZEN_V4_CONFIG,
  horizonMode: 'always_h1',
};

const GH_NODES = [-Math.sqrt(3.0), 0.0, Math.sqrt(3.0)] as const;
const GH_WEIGHTS = [1.0 / 6.0, 2.0 / 3.0, 1.0 / 6.0] as const;

/** Exact TypeScript port of algorithm/v4/adaptive_bh_brs.py (AdaptiveBhBrsEngine). */
export class AdaptiveBhBrsEngine {
  public readonly constraintEngine: CompositionConstraintEngine;
  public readonly candidateGenerator: CandidateGenerator;
  public readonly archOrder: string[];
  public readonly selectorConfig: AdaptiveBhBrsConfig;
  public readonly beliefConfig: Partial<BeliefConfigV4>;
  public readonly algorithmVersion: string;
  private readonly beliefs = new Map<string, BeliefStateV4>();
  private readonly tableCache = new Map<
    string,
    { predMat: Float64Array[]; rfStdMat: Float64Array[]; totStdMat: Float64Array[] }
  >();

  constructor(
    public readonly library: ArchetypeLibrary,
    public readonly oodWrapper: OodCalibrationWrapper,
    selectorConfig: Partial<AdaptiveBhBrsConfig> = {},
    beliefConfig: Partial<BeliefConfigV4> = {},
    algorithmVersion = 'caper-bhbrs-v0.4.0'
  ) {
    this.selectorConfig = { ...FROZEN_V4_CONFIG, ...selectorConfig };
    this.beliefConfig = beliefConfig;
    this.algorithmVersion = algorithmVersion;
    this.constraintEngine = new CompositionConstraintEngine(library);
    this.candidateGenerator = new CandidateGenerator(library, this.constraintEngine);
    this.archOrder = library.listIds();
  }

  getOrCreateBelief(playerId: string): BeliefStateV4 {
    let b = this.beliefs.get(playerId);
    if (!b) {
      b = new BeliefStateV4(this.beliefConfig);
      this.beliefs.set(playerId, b);
    }
    return b;
  }

  resetPlayer(playerId: string): void {
    this.beliefs.set(playerId, new BeliefStateV4(this.beliefConfig));
  }

  private coverageCounts(history: readonly EncounterHistoryEntry[]): Float64Array {
    const vec = new Float64Array(this.archOrder.length);
    const recent = history.slice(-this.selectorConfig.historyWindow);
    const nHist = recent.length;
    for (let idx = 0; idx < nHist; idx++) {
      const decay = this.selectorConfig.historyDecay ** (nHist - 1 - idx);
      const entry = recent[idx];
      for (let aIdx = 0; aIdx < this.archOrder.length; aIdx++) {
        vec[aIdx] += decay * Number(entry.composition[this.archOrder[aIdx]] ?? 0);
      }
    }
    return vec;
  }

  private static concaveDiversity(compCounts: readonly number[], histVec: Float64Array): number {
    let tot = 0;
    let gain = 0;
    let maxGain = 0;
    for (let i = 0; i < compCounts.length; i++) {
      const c = compCounts[i];
      tot += c;
      if (c > 0) {
        gain += Math.sqrt(histVec[i] + c) - Math.sqrt(histVec[i]);
        maxGain += Math.sqrt(c);
      }
    }
    if (tot <= 0) return 0.0;
    return clamp(gain / Math.max(maxGain, 1e-6), 0.0, 1.0);
  }

  private getRegionTables(
    valid: readonly EncounterComposition[],
    belief: BeliefStateV4,
    ctx: WorldContext
  ): { predMat: Float64Array[]; rfStdMat: Float64Array[]; totStdMat: Float64Array[] } {
    const bVec = belief.behaviourVector;
    const agg = Math.round(bVec.aggressive * 20.0) / 20.0;
    const def = Math.round(bVec.defensive * 20.0) / 20.0;
    const res = Math.round(bVec.resource_conscious * 20.0) / 20.0;
    const fol = Math.round(ctx.region.terrain.foliage_density * 1000) / 1000;
    const chk = Math.round(ctx.region.terrain.chokepoint_factor * 1000) / 1000;
    const key = `${ctx.region.region_id}|${valid.map((c) => c.signature).join(',')}|${agg}|${def}|${res}|${fol}|${chk}`;
    const cached = this.tableCache.get(key);
    if (cached) return cached;
    const tbl = this.oodWrapper.predictRegionTables(valid, ctx, agg, def, res, belief.gridC);
    if (this.tableCache.size < 512) this.tableCache.set(key, tbl);
    return tbl;
  }

  private vectorizedQdAndOverload(
    predMat: readonly Float64Array[],
    rfStdMat: readonly Float64Array[],
    totStdMat: readonly Float64Array[],
    targetVec: Float64Array,
    pSkill: Float64Array
  ): { qdVec: Float64Array; overVec: Float64Array } {
    const cfg = this.selectorConfig;
    const n = predMat.length;
    const gLen = targetVec.length;
    const sigSq = cfg.suitabilitySigma * cfg.suitabilitySigma;
    const qdVec = new Float64Array(n);
    const overVec = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const muRow = predMat[i];
      const rfRow = rfStdMat[i];
      const totRow = totStdMat[i];
      let qd = 0;
      let ov = 0;
      for (let g = 0; g < gLen; g++) {
        const diff = muRow[g] - targetVec[g];
        qd += Math.exp(-(diff * diff) / (2.0 * (sigSq + rfRow[g] * rfRow[g]))) * pSkill[g];
        const zOver = (targetVec[g] + cfg.deltaOverload - muRow[g]) / Math.max(totRow[g], 1e-4);
        ov += (1.0 - ndtr(zOver)) * pSkill[g];
      }
      qdVec[i] = qd;
      overVec[i] = ov;
    }
    return { qdVec, overVec };
  }

  private shouldActivateH2(
    belief: BeliefStateV4,
    dEpVarVec: Float64Array,
    poolIndices: readonly number[]
  ): boolean {
    const cfg = this.selectorConfig;
    if (poolIndices.length <= 1 || cfg.horizonMode === 'always_h1') return false;
    if (cfg.horizonMode === 'always_h2') return true;
    if (cfg.horizonMode === 'std_gated') return belief.skillStd >= cfg.stdThreshold;
    if (cfg.horizonMode === 'entropy_gated') return belief.posteriorEntropyNormalized >= cfg.entropyThreshold;
    if (cfg.horizonMode === 'info_gated') {
      let maxEp = 0;
      for (const i of poolIndices) maxEp = Math.max(maxEp, Math.sqrt(Math.max(0, dEpVarVec[i])));
      return maxEp >= cfg.epistemicSpreadThreshold || belief.lastSkillShiftProb >= cfg.shiftProbThreshold;
    }
    if (cfg.horizonMode === 'cold_or_shift_gated') {
      return (
        belief.observationCount < cfg.coldStepsLimit ||
        belief.lastSkillShiftProb >= cfg.shiftProbThreshold
      );
    }
    throw new Error(`Unknown horizonMode: ${String(cfg.horizonMode)}`);
  }

  generateEncounter(
    playerId: string,
    ctx: WorldContext,
    seed: number | null = null,
    encounterId?: string
  ): GeneratedEncounterPlan {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const pool = this.candidateGenerator.generate(ctx, seed);
    if (pool.valid.length === 0) {
      throw new Error(`No valid compositions for region '${ctx.region.region_id}'.`);
    }

    const cfg = this.selectorConfig;
    const belief = this.getOrCreateBelief(playerId);
    const bVec = belief.behaviourVector;
    const uB = belief.behaviourUncertainty;
    const pSkill = belief.pSkill;

    const { predMat, rfStdMat, totStdMat } = this.getRegionTables(pool.valid, belief, ctx);
    const gLen = belief.gridC.length;
    const targetVec = new Float64Array(gLen);
    let targetMean = 0;
    for (let g = 0; g < gLen; g++) {
      const tVal = clamp(0.22 + 0.63 * belief.gridC[g], ctx.region.min_difficulty, ctx.region.max_difficulty);
      targetVec[g] = tVal;
      targetMean += pSkill[g] * tVal;
    }

    const effWB = cfg.wB * (1.0 - uB);
    const { qdVec, overVec } = this.vectorizedQdAndOverload(predMat, rfStdMat, totStdMat, targetVec, pSkill);
    const histVec = this.coverageCounts(ctx.history);
    const nCand = pool.valid.length;
    const candCounts = pool.valid.map((c) => c.toCountVector(this.archOrder));
    const qbVec = new Float64Array(nCand);
    const qcVec = new Float64Array(nCand);
    const divVec = new Float64Array(nCand);
    const staticUtil = new Float64Array(nCand);

    for (let i = 0; i < nCand; i++) {
      qbVec[i] = evaluateBehaviouralSuitability(pool.valid[i], this.library, bVec);
      qcVec[i] = this.constraintEngine.validate(pool.valid[i], ctx).softAffinity;
      divVec[i] = AdaptiveBhBrsEngine.concaveDiversity(candCounts[i], histVec);
      staticUtil[i] =
        cfg.wD * qdVec[i] +
        effWB * qbVec[i] +
        cfg.wN * divVec[i] +
        cfg.wC * qcVec[i] +
        cfg.wB * uB * 0.5;
    }

    const safeIndices: number[] = [];
    let minRisk = Infinity;
    for (let i = 0; i < nCand; i++) {
      if (overVec[i] < minRisk) minRisk = overVec[i];
      if (overVec[i] <= cfg.alphaOverload) safeIndices.push(i);
    }
    const safePoolSize = safeIndices.length;
    const rejectedUnsafeCount = nCand - safePoolSize;
    const safetyFallbackTriggered = safePoolSize === 0;
    const poolIndices = safetyFallbackTriggered
      ? Array.from({ length: nCand }, (_, i) => i).filter((i) => overVec[i] <= minRisk + 0.025)
      : safeIndices;

    const dMeanVec = new Float64Array(nCand);
    const dEpVarVec = new Float64Array(nCand);
    const dModVarVec = new Float64Array(nCand);
    for (let i = 0; i < nCand; i++) {
      let dm = 0;
      let mv = 0;
      for (let g = 0; g < gLen; g++) {
        dm += predMat[i][g] * pSkill[g];
        mv += rfStdMat[i][g] * rfStdMat[i][g] * pSkill[g];
      }
      let ev = 0;
      for (let g = 0; g < gLen; g++) {
        const d = predMat[i][g] - dm;
        ev += d * d * pSkill[g];
      }
      dMeanVec[i] = dm;
      dEpVarVec[i] = ev;
      dModVarVec[i] = mv;
    }

    const lookaheadBonus = new Float64Array(nCand);
    const voiByIdx = new Float64Array(nCand);
    const runH2 = this.shouldActivateH2(belief, dEpVarVec, poolIndices);
    const horizonUsed: 1 | 2 = runH2 ? 2 : 1;

    if (runH2) {
      const screenOrder = [...poolIndices]
        .sort(
          (a, b) =>
            -(staticUtil[a] + 0.15 * Math.sqrt(Math.max(0, dEpVarVec[a]))) -
            -(staticUtil[b] + 0.15 * Math.sqrt(Math.max(0, dEpVarVec[b])))
        )
        .slice(0, cfg.lookaheadTopM);

      for (const i of screenOrder) {
        const muY = dMeanVec[i];
        let varObs = 0;
        for (let g = 0; g < gLen; g++) varObs += totStdMat[i][g] * totStdMat[i][g] * pSkill[g];
        const sigY = Math.sqrt(Math.max(1e-5, dEpVarVec[i] + varObs));

        const histNext = new Float64Array(this.archOrder.length);
        for (let aIdx = 0; aIdx < histNext.length; aIdx++) {
          histNext[aIdx] = cfg.historyDecay * histVec[aIdx] + candCounts[i][aIdx];
        }
        const divNext = new Float64Array(nCand);
        const uNoLearn = new Float64Array(nCand);
        for (let j = 0; j < nCand; j++) {
          divNext[j] = AdaptiveBhBrsEngine.concaveDiversity(candCounts[j], histNext);
          uNoLearn[j] =
            cfg.wD * qdVec[j] +
            effWB * qbVec[j] +
            cfg.wN * divNext[j] +
            cfg.wC * qcVec[j] +
            cfg.wB * uB * 0.5;
        }
        let v1Prior = -Infinity;
        if (!safetyFallbackTriggered) {
          for (const j of safeIndices) if (uNoLearn[j] > v1Prior) v1Prior = uNoLearn[j];
        } else {
          for (const j of poolIndices) if (uNoLearn[j] > v1Prior) v1Prior = uNoLearn[j];
        }

        let expectedV1 = 0;
        for (let m = 0; m < 3; m++) {
          const yBranch = clamp(muY + GH_NODES[m] * sigY, 0.01, 0.99);
          const pNext = belief.simulateHypotheticalSkillPosterior(
            yBranch,
            predMat[i],
            totStdMat[i],
            true
          );
          const { qdVec: qdN, overVec: overN } = this.vectorizedQdAndOverload(
            predMat,
            rfStdMat,
            totStdMat,
            targetVec,
            pNext
          );
          let hasSafe = false;
          let minOvN = Infinity;
          for (let j = 0; j < nCand; j++) {
            if (overN[j] < minOvN) minOvN = overN[j];
            if (overN[j] <= cfg.alphaOverload) hasSafe = true;
          }
          let v1B = -Infinity;
          for (let j = 0; j < nCand; j++) {
            const eligible = hasSafe ? overN[j] <= cfg.alphaOverload : overN[j] <= minOvN + 0.025;
            if (!eligible) continue;
            const uN =
              cfg.wD * qdN[j] +
              effWB * qbVec[j] +
              cfg.wN * divNext[j] +
              cfg.wC * qcVec[j] +
              cfg.wB * uB * 0.5;
            if (uN > v1B) v1B = uN;
          }
          expectedV1 += GH_WEIGHTS[m] * v1B;
        }

        const pureVoi = Math.max(0.0, expectedV1 - v1Prior);
        lookaheadBonus[i] = cfg.lookaheadGamma * pureVoi;
        voiByIdx[i] = pureVoi;
      }
    }

    const totalScores = new Float64Array(nCand);
    for (let i = 0; i < nCand; i++) totalScores[i] = staticUtil[i] + lookaheadBonus[i];

    // Exact Python tie-break tuple: (round(total, 7), -round(over, 6), signature)
    const r7 = (v: number) => Math.round(v * 1e7) / 1e7;
    const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
    let bestIdx = poolIndices[0];
    for (let k = 1; k < poolIndices.length; k++) {
      const i = poolIndices[k];
      const bi = bestIdx;
      const tA = r7(totalScores[i]);
      const tB = r7(totalScores[bi]);
      if (tA > tB) bestIdx = i;
      else if (tA === tB) {
        const oA = -r6(overVec[i]);
        const oB = -r6(overVec[bi]);
        if (oA > oB) bestIdx = i;
        else if (oA === oB && pool.valid[i].signature > pool.valid[bi].signature) bestIdx = i;
      }
    }

    if (seed !== null && poolIndices.length > 1) {
      const bestSc = totalScores[bestIdx];
      const near = poolIndices.filter((i) => bestSc - totalScores[i] <= cfg.tieEpsilon);
      if (near.length > 1) {
        bestIdx = near[Math.floor(mulberry32(seed)() * near.length)];
      }
    }

    const chosen = pool.valid[bestIdx];
    const [ciLow, ciHigh] = belief.credibleInterval(0.05);
    const elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    const encId = encounterId ?? `enc_${Math.random().toString(16).slice(2, 14)}`;
    const compStr = Object.entries(chosen.counts)
      .map(([k, v]) => `${k}x${v}`)
      .join(', ');

    return {
      encounter_id: encId,
      region_id: ctx.region.region_id,
      spawn_zone_id: ctx.spawnZoneId,
      composition: { ...chosen.counts },
      faction_assignment: { ...chosen.factionAssignment },
      composition_signature: chosen.signature,
      total_enemies: chosen.totalEnemies,
      predicted_difficulty: dMeanVec[bestIdx],
      baseline_difficulty: computeBaselineDifficulty(chosen, this.library, ctx),
      target_difficulty: targetMean,
      difficulty_uncertainty: Math.sqrt(Math.max(0.0, dEpVarVec[bestIdx] + dModVarVec[bestIdx])),
      difficulty_suitability: qdVec[bestIdx],
      behavioural_suitability: qbVec[bestIdx],
      novelty_score: divVec[bestIdx],
      context_score: qcVec[bestIdx],
      total_score: totalScores[bestIdx],
      tail_risk: overVec[bestIdx],
      safe_pool_size: safePoolSize,
      rejected_unsafe_count: rejectedUnsafeCount,
      safety_fallback_triggered: safetyFallbackTriggered,
      lookahead_voi: voiByIdx[bestIdx],
      lookahead_horizon_used: horizonUsed,
      posterior_entropy: belief.posteriorEntropyNormalized,
      skill_mean: belief.skillMean,
      skill_std: belief.skillStd,
      skill_ci_low: ciLow,
      skill_ci_high: ciHigh,
      skill_shift_prob: belief.lastSkillShiftProb,
      style_shift_prob: belief.lastStyleShiftProb,
      behaviour_estimate: belief.behaviourVector,
      behaviour_uncertainty: uB,
      generation_latency_ms: elapsedMs,
      algorithm_version: this.algorithmVersion,
      selection_explanation: `${this.algorithmVersion} (H=${horizonUsed}, ${safetyFallbackTriggered ? 'FALLBACK' : `SAFE ${safePoolSize}/${nCand}`}) [${compStr}]: E[Qd]=${qdVec[bestIdx].toFixed(3)}, R_over=${overVec[bestIdx].toFixed(3)}, VoI=${voiByIdx[bestIdx] >= 0 ? '+' : ''}${voiByIdx[bestIdx].toFixed(4)}, theta=${belief.skillMean.toFixed(2)}+/-${belief.skillStd.toFixed(2)}.`,
      is_fallback: false,
    };
  }

  updateFromTelemetry(
    playerId: string,
    comp: EncounterComposition,
    ctx: WorldContext,
    telemetry: EncounterTelemetry
  ): BeliefStateV4 {
    const belief = this.getOrCreateBelief(playerId);
    belief.updatePlaystyle(telemetry, true);
    const bVec = belief.behaviourVector;
    const { muGrid, totSigGrid } = this.oodWrapper.predictSingleGrid(
      comp,
      ctx,
      bVec.aggressive,
      bVec.defensive,
      bVec.resource_conscious,
      belief.gridC
    );
    belief.updateSkill(telemetry, muGrid, totSigGrid, true);
    return belief;
  }
}
