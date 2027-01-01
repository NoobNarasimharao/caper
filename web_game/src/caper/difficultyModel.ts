import type { ArchetypeLibrary } from './archetypes';
import type { EncounterComposition } from './composition';
import type { WorldContext } from './constraints';
import type {
  BehaviourVector,
  DifficultyModelV1Json,
  DifficultyModelV3Json,
  SerializedTree,
} from '../types';
import { clamp01 } from './math';

/** Evaluate a single serialized sklearn decision tree matching float32 input comparisons. */
function predictTree(tree: SerializedTree, xF32: Float32Array): number {
  let node = 0;
  const f = tree.f;
  const t = tree.t;
  const l = tree.l;
  const r = tree.r;
  const v = tree.v;
  while (f[node] >= 0) {
    node = xF32[f[node]] <= t[node] ? l[node] : r[node];
  }
  return v[node];
}

/** Exact 18-feature builder matching build_v3_difficulty_features / build_difficulty_features. */
export function buildDifficultyFeatures(
  comp: EncounterComposition,
  library: ArchetypeLibrary,
  skillEstimate: number,
  behAggressive: number,
  behDefensive: number,
  behResource: number,
  ctx: WorldContext,
  archetypeOrder: readonly string[]
): number[] {
  const counts = comp.toCountVector(archetypeOrder);
  const baseRaw = comp.baseDifficultySum(library);
  const baseNorm = clamp01(baseRaw / Math.max(ctx.region.max_enemies * 0.4, 1.0));

  let totalHp = 0;
  let totalDps = 0;
  for (const [a, c] of Object.entries(comp.counts)) {
    const arch = library.get(a);
    totalHp += arch.max_health * c;
    totalDps += arch.attack_damage * c;
  }
  const terrain = ctx.region.terrain;
  return [
    ...counts,
    comp.totalEnemies,
    comp.uniqueArchetypes,
    baseNorm,
    totalHp / 1000.0,
    totalDps / 150.0,
    skillEstimate,
    behAggressive,
    behDefensive,
    behResource,
    terrain.foliage_density,
    terrain.elevation_variance,
    terrain.chokepoint_factor,
    terrain.visibility,
    terrain.cover_density,
  ];
}

/** Calibrated EM-IRT Random Forest surrogate (v3) preserving individual tree predictions. */
export class CalibratedDifficultyModelV3 {
  public readonly archetypeOrder: string[];
  public readonly skillColIdx: number;
  public readonly calibration: DifficultyModelV3Json['calibration'];
  public readonly ood: DifficultyModelV3Json['ood'];
  private readonly trees: SerializedTree[];
  private readonly nTrees: number;

  constructor(json: DifficultyModelV3Json) {
    this.archetypeOrder = [...json.archetype_order];
    this.skillColIdx = json.skill_col_idx;
    this.calibration = { ...json.calibration };
    this.ood = {
      ...json.ood,
      ctx_mean: [...json.ood.ctx_mean],
      ctx_std: [...json.ood.ctx_std],
    };
    this.trees = json.trees;
    this.nTrees = json.trees.length;
  }

  get nEstimators(): number {
    return this.nTrees;
  }

  rawPredictOne(features: readonly number[]): { mu: number; rfStd: number } {
    const xF32 = Float32Array.from(features);
    return this.rawPredictF32(xF32);
  }

  private rawPredictF32(xF32: Float32Array): { mu: number; rfStd: number } {
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < this.nTrees; i++) {
      const p = predictTree(this.trees[i], xF32);
      sum += p;
      sumSq += p * p;
    }
    const mean = sum / this.nTrees;
    const variance = Math.max(0.0, sumSq / this.nTrees - mean * mean);
    return {
      mu: clamp01(mean),
      rfStd: Math.max(0.015, Math.sqrt(variance)),
    };
  }

  predictOneCalibrated(features: readonly number[]): { mu: number; rfStd: number; totStd: number } {
    const { mu, rfStd } = this.rawPredictOne(features);
    const scaledRf = this.calibration.rf_scale * rfStd;
    const obs = this.calibration.obs_noise_sigma;
    return {
      mu,
      rfStd: scaledRf,
      totStd: Math.sqrt(scaledRf * scaledRf + obs * obs),
    };
  }

  precomputeRegionTable(
    candidates: readonly EncounterComposition[],
    ctx: WorldContext,
    library: ArchetypeLibrary,
    behAggressive: number,
    behDefensive: number,
    behResource: number,
    gridC: ArrayLike<number>
  ): { predMat: Float64Array[]; rfStdMat: Float64Array[]; totStdMat: Float64Array[] } {
    const nCand = candidates.length;
    const gSize = gridC.length;
    const predMat: Float64Array[] = new Array(nCand);
    const rfStdMat: Float64Array[] = new Array(nCand);
    const totStdMat: Float64Array[] = new Array(nCand);
    const obsSq = this.calibration.obs_noise_sigma ** 2;
    const rfScale = this.calibration.rf_scale;

    for (let i = 0; i < nCand; i++) {
      const base = buildDifficultyFeatures(
        candidates[i],
        library,
        0.5,
        behAggressive,
        behDefensive,
        behResource,
        ctx,
        this.archetypeOrder
      );
      const xF32 = Float32Array.from(base);
      const muRow = new Float64Array(gSize);
      const rfRow = new Float64Array(gSize);
      const totRow = new Float64Array(gSize);
      for (let g = 0; g < gSize; g++) {
        xF32[this.skillColIdx] = Math.fround(gridC[g]);
        const { mu, rfStd } = this.rawPredictF32(xF32);
        const scaledRf = rfScale * rfStd;
        muRow[g] = mu;
        rfRow[g] = scaledRf;
        totRow[g] = Math.sqrt(scaledRf * scaledRf + obsSq);
      }
      predMat[i] = muRow;
      rfStdMat[i] = rfRow;
      totStdMat[i] = totRow;
    }
    return { predMat, rfStdMat, totStdMat };
  }
}

/** Legacy v1 RF difficulty model used by api/state.py's ContinuousDDABaseline (Condition A). */
export class DifficultyModelV1 {
  public readonly archetypeOrder: string[];
  public readonly residualStd: number;
  private readonly trees: SerializedTree[];
  private readonly nTrees: number;

  constructor(json: DifficultyModelV1Json) {
    this.archetypeOrder = [...json.archetype_order];
    this.residualStd = json.residual_std;
    this.trees = json.trees;
    this.nTrees = json.trees.length;
  }

  get nEstimators(): number {
    return this.nTrees;
  }

  predictOne(features: readonly number[]): { mu: number; std: number } {
    const xF32 = Float32Array.from(features);
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < this.nTrees; i++) {
      const p = predictTree(this.trees[i], xF32);
      sum += p;
      sumSq += p * p;
    }
    const mean = sum / this.nTrees;
    const variance = Math.max(0.0, sumSq / this.nTrees - mean * mean);
    return {
      mu: clamp01(mean),
      std: Math.max(this.residualStd * 0.5, Math.sqrt(variance)),
    };
  }
}

/** Helper matching DifficultyEstimator.baseline_difficulty. */
export function computeBaselineDifficulty(
  comp: EncounterComposition,
  library: ArchetypeLibrary,
  ctx: WorldContext
): number {
  const raw = comp.baseDifficultySum(library);
  const denom = Math.max(ctx.region.max_enemies * 0.4, 1.0);
  return clamp01(raw / denom);
}

/** Behavioural suitability scorer matching algorithm/generation/behavioural_suitability.py. */
export function evaluateBehaviouralSuitability(
  comp: EncounterComposition,
  library: ArchetypeLibrary,
  behaviour: BehaviourVector
): number {
  const total = Math.max(comp.totalEnemies, 1);
  let flankShare = 0;
  let guardShare = 0;
  let eliteShare = 0;
  let commanderShare = 0;

  for (const [archId, count] of Object.entries(comp.counts)) {
    const role = library.get(archId).combat_role.toLowerCase();
    const frac = count / total;
    if (role.includes('scout') || role.includes('flanker') || role.includes('skirmish')) flankShare += frac;
    else if (role.includes('guard') || role.includes('frontline')) guardShare += frac;
    else if (role.includes('tank') || role.includes('heavy') || role.includes('elite')) eliteShare += frac;
    else if (role.includes('commander') || role.includes('leader')) commanderShare += frac;
  }

  let activeBuckets = 0;
  for (const s of [flankShare, guardShare, eliteShare, commanderShare]) {
    if (s > 0) activeBuckets++;
  }
  const squadSynergy = Math.min(1.0, activeBuckets / 2.5);

  const aggFit = 0.5 * Math.min(1.0, guardShare + 0.7 * flankShare) + 0.5 * (1.0 - Math.max(0.0, eliteShare - 0.6));
  const defFit = 0.55 * Math.min(1.0, guardShare + 0.8 * eliteShare) + 0.45 * (1.0 - Math.abs(flankShare - 0.25));
  const balFit = squadSynergy;
  const evaFit = 0.6 * Math.min(1.0, flankShare + 0.6 * guardShare) + 0.4 * (1.0 - 0.6 * eliteShare);
  const compactness = clamp01(1.0 - Math.max(0, total - 2) * 0.2);
  const resFit = 0.6 * compactness + 0.4 * (1.0 - 0.5 * eliteShare);

  const weights = [
    behaviour.aggressive,
    behaviour.defensive,
    behaviour.balanced,
    behaviour.evasive,
    behaviour.resource_conscious,
  ];
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum <= 1e-6) return clamp01(0.5 * squadSynergy + 0.5);

  const fits = [aggFit, defFit, balFit, evaFit, resFit];
  let wScore = 0;
  for (let i = 0; i < 5; i++) wScore += weights[i] * fits[i];
  wScore /= weightSum;
  return clamp01(0.8 * wScore + 0.2 * squadSynergy);
}
