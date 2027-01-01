import type { ArchetypeLibrary } from './archetypes';
import type { EncounterComposition } from './composition';
import type { WorldContext } from './constraints';
import {
  buildDifficultyFeatures,
  computeBaselineDifficulty,
  type CalibratedDifficultyModelV3,
} from './difficultyModel';
import { clamp } from './math';

/** Exact port of algorithm/v4/ood_calibrator.py. */
export class OodCalibrationWrapper {
  private readonly knownArchetypes: Set<string>;
  private readonly heuristicBaseSigma: number;
  private readonly oodZThreshold: number;
  private readonly oodInflationSlope: number;
  private readonly ctxMean: number[] | null;
  private readonly ctxStd: number[] | null;

  constructor(
    public readonly mlModel: CalibratedDifficultyModelV3 | null,
    private readonly library: ArchetypeLibrary,
    opts?: {
      heuristicBaseSigma?: number;
      oodZThreshold?: number;
      oodInflationSlope?: number;
      ctxMean?: number[] | null;
      ctxStd?: number[] | null;
    }
  ) {
    this.knownArchetypes = new Set(mlModel ? mlModel.archetypeOrder : []);
    this.heuristicBaseSigma = opts?.heuristicBaseSigma ?? mlModel?.ood.heuristic_base_sigma ?? 0.145;
    this.oodZThreshold = opts?.oodZThreshold ?? mlModel?.ood.ood_z_threshold ?? 2.2;
    this.oodInflationSlope = opts?.oodInflationSlope ?? mlModel?.ood.ood_inflation_slope ?? 0.045;
    this.ctxMean = opts?.ctxMean ?? mlModel?.ood.ctx_mean ?? null;
    this.ctxStd = opts?.ctxStd ?? mlModel?.ood.ctx_std ?? null;
  }

  private structuralOodPenalty(feat: readonly number[]): number {
    if (!this.mlModel || !this.ctxMean || !this.ctxStd) return 0.0;
    const nA = this.mlModel.archetypeOrder.length;
    const struct = [...feat.slice(nA, nA + 5), ...feat.slice(feat.length - 5)];
    let sqSum = 0;
    for (let i = 0; i < struct.length; i++) {
      const z = Math.abs(struct[i] - this.ctxMean[i]) / this.ctxStd[i];
      sqSum += z * z;
    }
    const rmsZ = Math.sqrt(sqSum / struct.length);
    const excess = Math.max(0.0, rmsZ - this.oodZThreshold);
    return this.oodInflationSlope * excess;
  }

  predictRegionTables(
    candidates: readonly EncounterComposition[],
    ctx: WorldContext,
    behAggressive: number,
    behDefensive: number,
    behResource: number,
    gridC: ArrayLike<number>
  ): { predMat: Float64Array[]; rfStdMat: Float64Array[]; totStdMat: Float64Array[] } {
    const nCand = candidates.length;
    const gSize = gridC.length;

    if (!this.mlModel) {
      const predMat: Float64Array[] = [];
      const rfStdMat: Float64Array[] = [];
      const totStdMat: Float64Array[] = [];
      for (let i = 0; i < nCand; i++) {
        const baseD = computeBaselineDifficulty(candidates[i], this.library, ctx);
        const mu = new Float64Array(gSize);
        const rf = new Float64Array(gSize);
        const tot = new Float64Array(gSize);
        for (let g = 0; g < gSize; g++) {
          mu[g] = clamp(baseD * (1.2 - 0.5 * gridC[g]), 0.05, 0.95);
          rf[g] = this.heuristicBaseSigma * 0.78;
          tot[g] = this.heuristicBaseSigma;
        }
        predMat.push(mu);
        rfStdMat.push(rf);
        totStdMat.push(tot);
      }
      return { predMat, rfStdMat, totStdMat };
    }

    const inDistIdx: number[] = [];
    const oodIdx: number[] = [];
    for (let i = 0; i < nCand; i++) {
      const allKnown = Object.keys(candidates[i].counts).every((k) => this.knownArchetypes.has(k));
      if (allKnown) inDistIdx.push(i);
      else oodIdx.push(i);
    }

    const predMat: Float64Array[] = new Array(nCand);
    const rfStdMat: Float64Array[] = new Array(nCand);
    const totStdMat: Float64Array[] = new Array(nCand);

    if (inDistIdx.length > 0) {
      const inCands = inDistIdx.map((i) => candidates[i]);
      const inRes = this.mlModel.precomputeRegionTable(
        inCands,
        ctx,
        this.library,
        behAggressive,
        behDefensive,
        behResource,
        gridC
      );
      for (let pos = 0; pos < inDistIdx.length; pos++) {
        const origI = inDistIdx[pos];
        const sampleFeat = buildDifficultyFeatures(
          candidates[origI],
          this.library,
          0.5,
          behAggressive,
          behDefensive,
          behResource,
          ctx,
          this.mlModel.archetypeOrder
        );
        const pad = this.structuralOodPenalty(sampleFeat);
        const padSq = pad * pad;
        if (padSq > 0) {
          for (let g = 0; g < gSize; g++) {
            inRes.rfStdMat[pos][g] = Math.sqrt(inRes.rfStdMat[pos][g] ** 2 + padSq);
            inRes.totStdMat[pos][g] = Math.sqrt(inRes.totStdMat[pos][g] ** 2 + padSq);
          }
        }
        predMat[origI] = inRes.predMat[pos];
        rfStdMat[origI] = inRes.rfStdMat[pos];
        totStdMat[origI] = inRes.totStdMat[pos];
      }
    }

    for (const origI of oodIdx) {
      const baseD = computeBaselineDifficulty(candidates[origI], this.library, ctx);
      const mu = new Float64Array(gSize);
      const rf = new Float64Array(gSize);
      const tot = new Float64Array(gSize);
      for (let g = 0; g < gSize; g++) {
        mu[g] = clamp(baseD * (1.2 - 0.5 * gridC[g]), 0.05, 0.95);
        rf[g] = this.heuristicBaseSigma * 0.78;
        tot[g] = this.heuristicBaseSigma;
      }
      predMat[origI] = mu;
      rfStdMat[origI] = rf;
      totStdMat[origI] = tot;
    }

    return { predMat, rfStdMat, totStdMat };
  }

  predictSingleGrid(
    comp: EncounterComposition,
    ctx: WorldContext,
    behAggressive: number,
    behDefensive: number,
    behResource: number,
    gridC: ArrayLike<number>
  ): { muGrid: Float64Array; totSigGrid: Float64Array } {
    const res = this.predictRegionTables([comp], ctx, behAggressive, behDefensive, behResource, gridC);
    return { muGrid: res.predMat[0], totSigGrid: res.totStdMat[0] };
  }
}
