import type { BehaviourVector, EncounterTelemetry } from '../types';
import { clamp01, dirichletMultinomialLogPmf, logSumExp } from './math';
import { extractObservedDifficulty } from './telemetryFeatures';

export interface BeliefConfigV4 {
  gridSize: number;
  gridMin: number;
  gridMax: number;
  studentTDf: number;
  maxHypotheses: number;
  skillHazard: number;
  skillLocalDrift: number;
  styleHazard: number;
  styleWithinDiscount: number;
  stylePriorAlpha: [number, number, number];
  resourcePrior: [number, number];
  styleUncertaintyTau: number;
  expectedActionRateHz: number;
  preserveAnchor: boolean;
  anchorMinLogWeight: number;
  streakHazardTemper: number;
}

export const DEFAULT_BELIEF_CONFIG_V4: BeliefConfigV4 = {
  gridSize: 31,
  gridMin: 0.05,
  gridMax: 0.95,
  studentTDf: 4.0,
  maxHypotheses: 4,
  skillHazard: 0.025,
  skillLocalDrift: 0.032,
  styleHazard: 0.04,
  styleWithinDiscount: 0.92,
  stylePriorAlpha: [1.5, 1.5, 1.5],
  resourcePrior: [2.0, 2.0],
  styleUncertaintyTau: 35.0,
  expectedActionRateHz: 0.8,
  preserveAnchor: true,
  anchorMinLogWeight: -7.5,
  streakHazardTemper: 1.0,
};

interface SkillHypothesis {
  runLength: number;
  logWeight: number;
  pGrid: Float64Array;
}

interface StyleHypothesis {
  runLength: number;
  logWeight: number;
  alphaB: [number, number, number];
  alphaRes: number;
  betaRes: number;
}

function applyLocalTridiagonalDrift(p: Float64Array, eps: number): Float64Array {
  const n = p.length;
  if (eps <= 0 || n < 2) return p;
  const half = 0.5 * eps;
  const out = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    let val = (1.0 - eps) * p[i];
    if (i > 0) val += half * p[i - 1];
    if (i < n - 1) val += half * p[i + 1];
    out[i] = val;
  }
  // Reflective boundary conservation
  out[0] += half * p[0];
  out[n - 1] += half * p[n - 1];
  for (let i = 0; i < n; i++) sum += out[i];
  if (sum > 0) {
    for (let i = 0; i < n; i++) out[i] /= sum;
  }
  return out;
}

/** Exact port of BeliefStateV3 + BeliefStateV4 (truncated K-BOCPD w/ anchor preservation). */
export class BeliefStateV4 {
  public readonly config: BeliefConfigV4;
  public readonly gridC: Float64Array;
  public readonly priorP0: Float64Array;

  public skillHyps: SkillHypothesis[];
  public styleHyps: StyleHypothesis[];
  public offTempoEma = 0.5;
  public evaTempoEma = 0.5;
  public mitRatioEma = 0.5;
  public observationCount = 0;
  public lastSkillShiftProb = 0.0;
  public lastStyleShiftProb = 0.0;
  public lastObservedDifficulty = 0.5;

  constructor(config: Partial<BeliefConfigV4> = {}) {
    this.config = { ...DEFAULT_BELIEF_CONFIG_V4, ...config };
    const c = this.config;
    this.gridC = new Float64Array(c.gridSize);
    const step = (c.gridMax - c.gridMin) / (c.gridSize - 1);
    for (let i = 0; i < c.gridSize; i++) this.gridC[i] = c.gridMin + i * step;
    this.priorP0 = new Float64Array(c.gridSize).fill(1.0 / c.gridSize);

    this.skillHyps = [{ runLength: 0, logWeight: 0.0, pGrid: Float64Array.from(this.priorP0) }];
    this.styleHyps = [
      {
        runLength: 0,
        logWeight: 0.0,
        alphaB: [...c.stylePriorAlpha],
        alphaRes: c.resourcePrior[0],
        betaRes: c.resourcePrior[1],
      },
    ];
  }

  get pSkill(): Float64Array {
    const out = new Float64Array(this.config.gridSize);
    for (const h of this.skillHyps) {
      const w = Math.exp(h.logWeight);
      for (let g = 0; g < out.length; g++) out[g] += w * h.pGrid[g];
    }
    let sum = 0;
    for (let g = 0; g < out.length; g++) sum += out[g];
    if (sum > 0) {
      for (let g = 0; g < out.length; g++) out[g] /= sum;
      return out;
    }
    return Float64Array.from(this.priorP0);
  }

  get skillMean(): number {
    const p = this.pSkill;
    let m = 0;
    for (let g = 0; g < p.length; g++) m += p[g] * this.gridC[g];
    return m;
  }

  get skillStd(): number {
    const p = this.pSkill;
    const mu = this.skillMean;
    let v = 0;
    for (let g = 0; g < p.length; g++) {
      const d = this.gridC[g] - mu;
      v += p[g] * d * d;
    }
    return Math.sqrt(Math.max(0.0, v));
  }

  get skillConfidence(): number {
    const unifStd = (this.config.gridMax - this.config.gridMin) / Math.sqrt(12.0);
    return clamp01(1.0 - this.skillStd / Math.max(unifStd, 1e-6));
  }

  get posteriorEntropyNormalized(): number {
    const p = this.pSkill;
    let ent = 0;
    for (let g = 0; g < p.length; g++) {
      const pg = Math.max(p[g], 1e-12);
      ent -= pg * Math.log(pg);
    }
    const maxEnt = Math.log(Math.max(p.length, 2));
    return clamp01(ent / maxEnt);
  }

  credibleInterval(alpha = 0.05): [number, number] {
    const p = this.pSkill;
    let cdf = 0;
    let loIdx = p.length - 1;
    let hiIdx = p.length - 1;
    let loFound = false;
    let hiFound = false;
    for (let g = 0; g < p.length; g++) {
      cdf += p[g];
      if (!loFound && cdf >= alpha / 2.0) {
        loIdx = g;
        loFound = true;
      }
      if (!hiFound && cdf >= 1.0 - alpha / 2.0) {
        hiIdx = g;
        hiFound = true;
      }
    }
    loIdx = Math.max(0, Math.min(p.length - 1, loIdx));
    hiIdx = Math.max(loIdx, Math.min(p.length - 1, hiIdx));
    const halfStep = p.length > 1 ? 0.5 * (this.gridC[1] - this.gridC[0]) : 0.015;
    return [clamp01(this.gridC[loIdx] - halfStep), clamp01(this.gridC[hiIdx] + halfStep)];
  }

  get marginalAlphaB(): [number, number, number] {
    const out: [number, number, number] = [0, 0, 0];
    for (const h of this.styleHyps) {
      const w = Math.exp(h.logWeight);
      out[0] += w * h.alphaB[0];
      out[1] += w * h.alphaB[1];
      out[2] += w * h.alphaB[2];
    }
    return out;
  }

  get behaviourUncertainty(): number {
    const priorSum =
      this.config.stylePriorAlpha[0] +
      this.config.stylePriorAlpha[1] +
      this.config.stylePriorAlpha[2];
    const m = this.marginalAlphaB;
    const excess = Math.max(0.0, m[0] + m[1] + m[2] - priorSum);
    return 1.0 / (1.0 + excess / Math.max(this.config.styleUncertaintyTau, 1e-6));
  }

  get behaviourVector(): BehaviourVector {
    const a = this.marginalAlphaB;
    const aSum = Math.max(a[0] + a[1] + a[2], 1e-9);
    const pO = a[0] / aSum;
    const pD = a[1] / aSum;
    const pE = a[2] / aSum;

    const aggressive = clamp01(0.65 * pO + 0.35 * this.offTempoEma);
    const defensive = clamp01(0.7 * pD + 0.3 * this.mitRatioEma);
    const evasive = clamp01(0.75 * pE + 0.25 * this.evaTempoEma);

    const meanShare = 1 / 3;
    const variance = ((pO - meanShare) ** 2 + (pD - meanShare) ** 2 + (pE - meanShare) ** 2) / 3.0;
    const maxStd = Math.SQRT2 / 3.0;
    const balanced = clamp01(1.0 - Math.sqrt(variance) / maxStd);

    let alphaRes = 0;
    let betaRes = 0;
    for (const h of this.styleHyps) {
      const w = Math.exp(h.logWeight);
      alphaRes += w * h.alphaRes;
      betaRes += w * h.betaRes;
    }
    const resource_conscious = clamp01(alphaRes / Math.max(alphaRes + betaRes, 1e-9));

    return { aggressive, defensive, balanced, evasive, resource_conscious };
  }

  computeSkillLogLikelihood(
    yStrain: number,
    predictedMuGrid: Float64Array,
    predictedTotSigmaGrid: Float64Array
  ): Float64Array {
    const n = predictedMuGrid.length;
    const nu = this.config.studentTDf;
    const out = new Float64Array(n);
    for (let g = 0; g < n; g++) {
      const s = Math.max(predictedTotSigmaGrid[g], 1e-3);
      const err = yStrain - predictedMuGrid[g];
      out[g] = -0.5 * (nu + 1.0) * Math.log1p((err * err) / (nu * s * s)) - Math.log(s);
    }
    return out;
  }

  private stepSkillCandidates(logLik: Float64Array): {
    kept: SkillHypothesis[];
    lws: number[];
  } {
    const cfg = this.config;
    const h0 = cfg.skillHazard;
    const logNew = Math.log(Math.max(h0, 1e-12));
    const logKeep = Math.log(Math.max(1.0 - h0, 1e-12));
    const tau = cfg.streakHazardTemper;
    const n = this.priorP0.length;

    const candidates: SkillHypothesis[] = [];

    // Changepoint branch r=0
    const logNum0 = new Array<number>(n);
    for (let g = 0; g < n; g++) logNum0[g] = Math.log(Math.max(this.priorP0[g], 1e-15)) + logLik[g];
    const logZ0 = logSumExp(logNum0);
    const p0Post = new Float64Array(n);
    let s0 = 0;
    for (let g = 0; g < n; g++) {
      p0Post[g] = Math.exp(logNum0[g] - logZ0);
      s0 += p0Post[g];
    }
    for (let g = 0; g < n; g++) p0Post[g] /= s0;
    candidates.push({ runLength: 0, logWeight: logNew + tau * logZ0, pGrid: p0Post });

    // Continuing branches
    for (const h of this.skillHyps) {
      const pPred = applyLocalTridiagonalDrift(h.pGrid, cfg.skillLocalDrift);
      const logNum = new Array<number>(n);
      for (let g = 0; g < n; g++) logNum[g] = Math.log(Math.max(pPred[g], 1e-15)) + logLik[g];
      const logZ = logSumExp(logNum);
      const pPost = new Float64Array(n);
      let s = 0;
      for (let g = 0; g < n; g++) {
        pPost[g] = Math.exp(logNum[g] - logZ);
        s += pPost[g];
      }
      for (let g = 0; g < n; g++) pPost[g] /= s;
      candidates.push({
        runLength: h.runLength + 1,
        logWeight: h.logWeight + logKeep + tau * logZ,
        pGrid: pPost,
      });
    }

    let longest = candidates[0];
    for (const c of candidates) {
      if (c.runLength > longest.runLength) longest = c;
    }
    const byWeight = [...candidates].sort((a, b) => b.logWeight - a.logWeight);
    let kept: SkillHypothesis[];
    const topK = byWeight.slice(0, cfg.maxHypotheses);
    if (cfg.preserveAnchor && !topK.includes(longest)) {
      kept = [...byWeight.slice(0, Math.max(1, cfg.maxHypotheses - 1)), longest];
    } else {
      kept = topK;
    }

    const lws = kept.map((k) => k.logWeight);
    let norm = logSumExp(lws);
    for (let i = 0; i < lws.length; i++) lws[i] -= norm;

    if (cfg.preserveAnchor) {
      let longestIdx = 0;
      for (let i = 1; i < kept.length; i++) {
        if (kept[i].runLength > kept[longestIdx].runLength) longestIdx = i;
      }
      if (lws[longestIdx] < cfg.anchorMinLogWeight) {
        lws[longestIdx] = cfg.anchorMinLogWeight;
        norm = logSumExp(lws);
        for (let i = 0; i < lws.length; i++) lws[i] -= norm;
      }
    }

    return { kept, lws };
  }

  simulateHypotheticalSkillPosterior(
    yStrain: number,
    predictedMuGrid: Float64Array,
    predictedTotSigmaGrid: Float64Array,
    useRegimeSwitching = true
  ): Float64Array {
    const logLik = this.computeSkillLogLikelihood(yStrain, predictedMuGrid, predictedTotSigmaGrid);
    const n = this.priorP0.length;
    if (!useRegimeSwitching || this.observationCount === 0) {
      const pCur = applyLocalTridiagonalDrift(
        this.pSkill,
        this.observationCount > 0 ? this.config.skillLocalDrift : 0.0
      );
      const logPost = new Array<number>(n);
      for (let g = 0; g < n; g++) logPost[g] = Math.log(Math.max(pCur[g], 1e-15)) + logLik[g];
      const norm = logSumExp(logPost);
      const pOut = new Float64Array(n);
      let s = 0;
      for (let g = 0; g < n; g++) {
        pOut[g] = Math.exp(logPost[g] - norm);
        s += pOut[g];
      }
      for (let g = 0; g < n; g++) pOut[g] /= s;
      return pOut;
    }

    const { kept, lws } = this.stepSkillCandidates(logLik);
    const marginal = new Float64Array(n);
    for (let i = 0; i < kept.length; i++) {
      const w = Math.exp(lws[i]);
      for (let g = 0; g < n; g++) marginal[g] += w * kept[i].pGrid[g];
    }
    let s = 0;
    for (let g = 0; g < n; g++) s += marginal[g];
    for (let g = 0; g < n; g++) marginal[g] /= s;
    return marginal;
  }

  updateSkill(
    telemetry: EncounterTelemetry,
    predictedMuGrid: Float64Array,
    predictedTotSigmaGrid: Float64Array,
    useRegimeSwitching = true
  ): number {
    const yDiff = extractObservedDifficulty(telemetry);
    this.lastObservedDifficulty = yDiff;
    const logLik = this.computeSkillLogLikelihood(yDiff, predictedMuGrid, predictedTotSigmaGrid);
    const n = this.priorP0.length;

    if (!useRegimeSwitching || this.observationCount === 0) {
      const top = this.skillHyps[0];
      const pPred = applyLocalTridiagonalDrift(
        top.pGrid,
        this.observationCount > 0 ? this.config.skillLocalDrift : 0.0
      );
      const logPost = new Array<number>(n);
      for (let g = 0; g < n; g++) logPost[g] = Math.log(Math.max(pPred[g], 1e-15)) + logLik[g];
      const norm = logSumExp(logPost);
      const pPost = new Float64Array(n);
      let s = 0;
      for (let g = 0; g < n; g++) {
        pPost[g] = Math.exp(logPost[g] - norm);
        s += pPost[g];
      }
      for (let g = 0; g < n; g++) pPost[g] /= s;
      this.skillHyps = [{ runLength: top.runLength + 1, logWeight: 0.0, pGrid: pPost }];
      this.lastSkillShiftProb = 0.0;
      this.observationCount += 1;
      return 0.0;
    }

    const { kept, lws } = this.stepSkillCandidates(logLik);
    for (let i = 0; i < kept.length; i++) kept[i].logWeight = lws[i];
    this.skillHyps = kept;
    let hc = 0;
    for (const k of kept) {
      if (k.runLength <= 1) hc += Math.exp(k.logWeight);
    }
    this.lastSkillShiftProb = clamp01(hc);
    this.observationCount += 1;
    return this.lastSkillShiftProb;
  }

  updatePlaystyle(telemetry: EncounterTelemetry, useRegimeSwitching = true): number {
    const cfg = this.config;
    const counts = [telemetry.offensive_actions, telemetry.defensive_actions, telemetry.evasive_actions];
    const totalAct = counts[0] + counts[1] + counts[2];
    const prior = cfg.stylePriorAlpha;
    const resPres =
      telemetry.resources_available <= 1e-6
        ? 0.5
        : clamp01(1.0 - telemetry.resources_consumed / telemetry.resources_available);

    let hb = 0.0;
    if (!useRegimeSwitching || this.observationCount === 0 || totalAct === 0) {
      const top = this.styleHyps[0];
      const g = cfg.styleWithinDiscount;
      this.styleHyps = [
        {
          runLength: top.runLength + 1,
          logWeight: 0.0,
          alphaB: [g * top.alphaB[0] + counts[0], g * top.alphaB[1] + counts[1], g * top.alphaB[2] + counts[2]],
          alphaRes: g * top.alphaRes + resPres,
          betaRes: g * top.betaRes + (1.0 - resPres),
        },
      ];
    } else {
      const h0 = cfg.styleHazard;
      const logNew = Math.log(Math.max(h0, 1e-12));
      const logKeep = Math.log(Math.max(1.0 - h0, 1e-12));
      const g = cfg.styleWithinDiscount;
      const candidates: StyleHypothesis[] = [];

      const llReset = dirichletMultinomialLogPmf(counts, prior);
      candidates.push({
        runLength: 0,
        logWeight: logNew + llReset,
        alphaB: [prior[0] + counts[0], prior[1] + counts[1], prior[2] + counts[2]],
        alphaRes: cfg.resourcePrior[0] + resPres,
        betaRes: cfg.resourcePrior[1] + (1.0 - resPres),
      });

      for (const h of this.styleHyps) {
        const eff: [number, number, number] = [
          Math.max(0.5, g * h.alphaB[0]),
          Math.max(0.5, g * h.alphaB[1]),
          Math.max(0.5, g * h.alphaB[2]),
        ];
        const llCont = dirichletMultinomialLogPmf(counts, eff);
        candidates.push({
          runLength: h.runLength + 1,
          logWeight: h.logWeight + logKeep + llCont,
          alphaB: [eff[0] + counts[0], eff[1] + counts[1], eff[2] + counts[2]],
          alphaRes: Math.max(0.5, g * h.alphaRes) + resPres,
          betaRes: Math.max(0.5, g * h.betaRes) + (1.0 - resPres),
        });
      }

      candidates.sort((a, b) => b.logWeight - a.logWeight);
      const kept = candidates.slice(0, cfg.maxHypotheses);
      const lws = kept.map((k) => k.logWeight);
      const norm = logSumExp(lws);
      for (let i = 0; i < kept.length; i++) kept[i].logWeight = lws[i] - norm;
      this.styleHyps = kept;
      for (const k of kept) {
        if (k.runLength <= 1) hb += Math.exp(k.logWeight);
      }
    }

    this.lastStyleShiftProb = clamp01(hb);

    const safeDur = Math.max(telemetry.combat_duration_sec, 1.0);
    const safeRate = Math.max(cfg.expectedActionRateHz, 0.1);
    const offTempo = clamp01(telemetry.offensive_actions / safeDur / safeRate);
    const evaTempo = clamp01(telemetry.evasive_actions / safeDur / (0.6 * safeRate));
    const mitDenom = telemetry.damage_mitigated + telemetry.damage_received;
    const defShare = totalAct > 0 ? telemetry.defensive_actions / totalAct : 1 / 3;
    const mitRatio = mitDenom > 1e-6 ? telemetry.damage_mitigated / mitDenom : defShare;

    const emaLr = Math.min(0.85, 0.3 + 0.45 * this.lastStyleShiftProb);
    this.offTempoEma = emaLr * offTempo + (1.0 - emaLr) * this.offTempoEma;
    this.evaTempoEma = emaLr * evaTempo + (1.0 - emaLr) * this.evaTempoEma;
    this.mitRatioEma = emaLr * mitRatio + (1.0 - emaLr) * this.mitRatioEma;
    return this.lastStyleShiftProb;
  }

  snapshot(): {
    skillMean: number;
    skillStd: number;
    ciLow: number;
    ciHigh: number;
    entropy: number;
    skillShiftProb: number;
    styleShiftProb: number;
    behaviour: BehaviourVector;
    behaviourUncertainty: number;
  } {
    const [ciLow, ciHigh] = this.credibleInterval(0.05);
    return {
      skillMean: this.skillMean,
      skillStd: this.skillStd,
      ciLow,
      ciHigh,
      entropy: this.posteriorEntropyNormalized,
      skillShiftProb: this.lastSkillShiftProb,
      styleShiftProb: this.lastStyleShiftProb,
      behaviour: this.behaviourVector,
      behaviourUncertainty: this.behaviourUncertainty,
    };
  }
}
