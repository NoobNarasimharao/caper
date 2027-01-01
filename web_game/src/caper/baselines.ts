import type { ArchetypeLibrary } from './archetypes';
import { CandidateGenerator } from './candidateGenerator';
import { EncounterComposition } from './composition';
import { CompositionConstraintEngine, type WorldContext } from './constraints';
import {
  buildDifficultyFeatures,
  computeBaselineDifficulty,
  evaluateBehaviouralSuitability,
  type DifficultyModelV1,
} from './difficultyModel';
import { clamp } from './math';
import { extractObservedDifficulty } from './telemetryFeatures';
import type { BehaviourVector, EncounterTelemetry, GeneratedEncounterPlan } from '../types';

const DEFAULT_BEHAVIOUR: BehaviourVector = {
  aggressive: 0.5,
  defensive: 0.5,
  balanced: 0.5,
  evasive: 0.5,
  resource_conscious: 0.5,
};

/** Exact port of experiments/baselines/generators.py ContinuousDDABaseline (Condition A). */
export class ContinuousDDABaseline {
  public readonly algorithmVersion = 'baseline-continuous-dda-v1';
  public readonly constraintEngine: CompositionConstraintEngine;
  public readonly candidateGenerator: CandidateGenerator;
  private readonly targets = new Map<string, number>();
  private readonly skills = new Map<string, number>();
  private readonly behaviours = new Map<string, BehaviourVector>();
  private readonly obsCounts = new Map<string, number>();

  constructor(
    public readonly library: ArchetypeLibrary,
    public readonly mlModel: DifficultyModelV1 | null,
    public readonly targetStrain = 0.48,
    public readonly gainK = 0.45,
    public readonly suitabilitySigma = 0.18
  ) {
    this.constraintEngine = new CompositionConstraintEngine(library);
    this.candidateGenerator = new CandidateGenerator(library, this.constraintEngine);
  }

  resetPlayer(playerId: string): void {
    this.targets.set(playerId, 0.5);
    this.skills.set(playerId, 0.5);
    this.behaviours.set(playerId, { ...DEFAULT_BEHAVIOUR });
    this.obsCounts.set(playerId, 0);
  }

  getTarget(playerId: string): number {
    return this.targets.get(playerId) ?? 0.5;
  }

  getSkillEstimate(playerId: string): number {
    return this.skills.get(playerId) ?? 0.5;
  }

  generateEncounter(
    playerId: string,
    ctx: WorldContext,
    seed: number | null = null,
    encounterId?: string
  ): GeneratedEncounterPlan {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const pool = this.candidateGenerator.generate(ctx, seed);
    const rawTarget = this.getTarget(playerId);
    const targetD = clamp(rawTarget, ctx.region.min_difficulty, ctx.region.max_difficulty);
    const skill = this.getSkillEstimate(playerId);
    const beh = this.behaviours.get(playerId) ?? DEFAULT_BEHAVIOUR;

    let bestComp = pool.valid[0];
    let bestErr = Infinity;
    let bestPred = 0.5;
    let bestStd = 0.08;

    for (const comp of pool.valid) {
      let predD: number;
      let std: number;
      if (this.mlModel) {
        const feats = buildDifficultyFeatures(
          comp,
          this.library,
          skill,
          beh.aggressive,
          beh.defensive,
          beh.resource_conscious,
          ctx,
          this.mlModel.archetypeOrder
        );
        const r = this.mlModel.predictOne(feats);
        predD = r.mu;
        std = r.std;
      } else {
        predD = computeBaselineDifficulty(comp, this.library, ctx);
        std = 0.04 + 0.06 * (comp.uniqueArchetypes / Math.max(this.library.listIds().length, 1));
      }
      const err = Math.abs(predD - targetD);
      if (err < bestErr || (err === bestErr && comp.signature < bestComp.signature)) {
        bestErr = err;
        bestComp = comp;
        bestPred = predD;
        bestStd = std;
      }
    }

    const diff = bestPred - targetD;
    const qd = Math.exp(-(diff * diff) / (2.0 * this.suitabilitySigma * this.suitabilitySigma));
    const qb = evaluateBehaviouralSuitability(bestComp, this.library, beh);
    const qc = this.constraintEngine.validate(bestComp, ctx).softAffinity;
    const elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

    return {
      encounter_id: encounterId ?? `enc_dda_${Math.random().toString(16).slice(2, 12)}`,
      region_id: ctx.region.region_id,
      spawn_zone_id: ctx.spawnZoneId,
      composition: { ...bestComp.counts },
      faction_assignment: { ...bestComp.factionAssignment },
      composition_signature: bestComp.signature,
      total_enemies: bestComp.totalEnemies,
      predicted_difficulty: bestPred,
      baseline_difficulty: computeBaselineDifficulty(bestComp, this.library, ctx),
      target_difficulty: targetD,
      difficulty_uncertainty: bestStd,
      difficulty_suitability: qd,
      behavioural_suitability: qb,
      novelty_score: 0.0,
      context_score: qc,
      total_score: qd,
      tail_risk: 0.0,
      safe_pool_size: pool.valid.length,
      rejected_unsafe_count: 0,
      safety_fallback_triggered: false,
      lookahead_voi: 0.0,
      lookahead_horizon_used: 1,
      posterior_entropy: 1.0,
      skill_mean: skill,
      skill_std: 0.18,
      skill_ci_low: clamp(skill - 0.25, 0.05, 0.95),
      skill_ci_high: clamp(skill + 0.25, 0.05, 0.95),
      skill_shift_prob: 0.0,
      style_shift_prob: 0.0,
      behaviour_estimate: { ...beh },
      behaviour_uncertainty: 1.0,
      generation_latency_ms: elapsedMs,
      algorithm_version: this.algorithmVersion,
      selection_explanation: `Continuous scalar DDA matching target=${targetD.toFixed(2)}.`,
      is_fallback: false,
    };
  }

  updateFromTelemetry(playerId: string, telemetry: EncounterTelemetry): number {
    const y = extractObservedDifficulty(telemetry);
    const cur = this.getTarget(playerId);
    const updated = clamp(cur + this.gainK * (this.targetStrain - y), 0.15, 0.9);
    this.targets.set(playerId, updated);
    this.skills.set(playerId, clamp((updated - 0.22) / 0.63, 0.05, 0.95));
    this.obsCounts.set(playerId, (this.obsCounts.get(playerId) ?? 0) + 1);
    return updated;
  }
}

/** Explicit documented fallback matching Unity EncounterManager.BuildDocumentedOfflineFallback. */
export function buildDocumentedOfflineFallback(regionId: string, spawnZoneId: string | null): GeneratedEncounterPlan {
  const counts = { guard: 1, scout: 1 };
  return {
    encounter_id: `fallback_${Math.random().toString(16).slice(2, 10)}`,
    region_id: regionId,
    spawn_zone_id: spawnZoneId,
    composition: counts,
    faction_assignment: { guard: 'forest_raiders', scout: 'forest_raiders' },
    composition_signature: 'guard:1|scout:1',
    total_enemies: 2,
    predicted_difficulty: 0.35,
    baseline_difficulty: 0.29,
    target_difficulty: 0.5,
    difficulty_uncertainty: 0.145,
    difficulty_suitability: 0.6,
    behavioural_suitability: 0.6,
    novelty_score: 0.0,
    context_score: 0.5,
    total_score: 0.6,
    tail_risk: 0.0,
    safe_pool_size: 1,
    rejected_unsafe_count: 0,
    safety_fallback_triggered: false,
    lookahead_voi: 0.0,
    lookahead_horizon_used: 1,
    posterior_entropy: 1.0,
    skill_mean: 0.5,
    skill_std: 0.26,
    skill_ci_low: 0.05,
    skill_ci_high: 0.95,
    skill_shift_prob: 0.0,
    style_shift_prob: 0.0,
    behaviour_estimate: { ...DEFAULT_BEHAVIOUR },
    behaviour_uncertainty: 1.0,
    generation_latency_ms: 0.0,
    algorithm_version: 'offline-fallback',
    selection_explanation: 'OFFLINE FALLBACK: Model failed to load; spawned static guard:1|scout:1 squad.',
    is_fallback: true,
  };
}
