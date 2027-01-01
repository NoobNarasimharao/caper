import type {
  AlgorithmId,
  DifficultyModelV1Json,
  DifficultyModelV3Json,
  EncounterTelemetry,
  GeneratedEncounterPlan,
} from '../types';
import { AdaptiveBhBrsEngine, FROZEN_V4_CONFIG, MATCHED_H1_CONFIG } from './adaptiveEngine';
import { ArchetypeLibrary } from './archetypes';
import { buildDocumentedOfflineFallback, ContinuousDDABaseline } from './baselines';
import { extractBehaviourFeatures } from './telemetryFeatures';
import { EncounterComposition } from './composition';
import type { WorldContext } from './constraints';
import { CalibratedDifficultyModelV3, DifficultyModelV1 } from './difficultyModel';
import { OodCalibrationWrapper } from './oodCalibrator';
import { RegionRegistry } from './regions';

export interface LoadedModels {
  library: ArchetypeLibrary;
  regions: RegionRegistry;
  modelV3: CalibratedDifficultyModelV3;
  modelV1: DifficultyModelV1;
  oodWrapper: OodCalibrationWrapper;
}

export interface UnifiedController {
  algorithmId: AlgorithmId;
  resetPlayer(playerId: string): void;
  generate(playerId: string, ctx: WorldContext, seed: number | null, encounterId?: string): GeneratedEncounterPlan;
  update(playerId: string, comp: EncounterComposition, ctx: WorldContext, tel: EncounterTelemetry): {
    skillMean: number;
    skillStd: number;
    ciLow: number;
    ciHigh: number;
    skillShiftProb: number;
    styleShiftProb: number;
    behaviour: GeneratedEncounterPlan['behaviour_estimate'];
  };
}

let cachedModelsPromise: Promise<LoadedModels> | null = null;

/** Load exported Random Forest JSON models via relative URL (works under any GitHub Pages subpath). */
export function loadCaperModels(): Promise<LoadedModels> {
  if (cachedModelsPromise) return cachedModelsPromise;
  cachedModelsPromise = (async () => {
    const base = import.meta.env.BASE_URL || './';
    const [v3Resp, v1Resp] = await Promise.all([
      fetch(`${base}data/difficulty_model_v3.json`),
      fetch(`${base}data/difficulty_model_v1.json`),
    ]);
    if (!v3Resp.ok || !v1Resp.ok) {
      throw new Error(`Failed to fetch exported RF models (v3=${v3Resp.status}, v1=${v1Resp.status})`);
    }
    const v3Json = (await v3Resp.json()) as DifficultyModelV3Json;
    const v1Json = (await v1Resp.json()) as DifficultyModelV1Json;
    const library = new ArchetypeLibrary();
    const regions = new RegionRegistry();
    const modelV3 = new CalibratedDifficultyModelV3(v3Json);
    const modelV1 = new DifficultyModelV1(v1Json);
    const oodWrapper = new OodCalibrationWrapper(modelV3, library);
    return { library, regions, modelV3, modelV1, oodWrapper };
  })();
  return cachedModelsPromise;
}

export function createController(algorithmId: AlgorithmId, models: LoadedModels | null): UnifiedController {
  if (!models || algorithmId === 'offline_fallback') {
    return {
      algorithmId: 'offline_fallback',
      resetPlayer: () => {},
      generate: (_pid, ctx) => buildDocumentedOfflineFallback(ctx.region.region_id, ctx.spawnZoneId),
      update: () => ({
        skillMean: 0.5,
        skillStd: 0.26,
        ciLow: 0.05,
        ciHigh: 0.95,
        skillShiftProb: 0,
        styleShiftProb: 0,
        behaviour: { aggressive: 0.5, defensive: 0.5, balanced: 0.5, evasive: 0.5, resource_conscious: 0.5 },
      }),
    };
  }

  if (algorithmId === 'continuous_dda') {
    const dda = new ContinuousDDABaseline(models.library, models.modelV1);
    return {
      algorithmId,
      resetPlayer: (pid) => dda.resetPlayer(pid),
      generate: (pid, ctx, seed, encId) => dda.generateEncounter(pid, ctx, seed, encId),
      update: (pid, _comp, _ctx, tel) => {
        dda.updateFromTelemetry(pid, tel);
        const s = dda.getSkillEstimate(pid);
        return {
          skillMean: s,
          skillStd: 0.18,
          ciLow: Math.max(0.05, s - 0.25),
          ciHigh: Math.min(0.95, s + 0.25),
          skillShiftProb: 0,
          styleShiftProb: 0,
          behaviour: extractBehaviourFeatures(tel),
        };
      },
    };
  }

  const cfg = algorithmId === 'caper_h1' ? MATCHED_H1_CONFIG : FROZEN_V4_CONFIG;
  const eng = new AdaptiveBhBrsEngine(
    models.library,
    models.oodWrapper,
    cfg,
    { preserveAnchor: true, anchorMinLogWeight: -7.5 },
    algorithmId === 'caper_h1' ? 'caper-matched-h1' : 'caper-bhbrs-v0.4.0'
  );
  return {
    algorithmId,
    resetPlayer: (pid) => eng.resetPlayer(pid),
    generate: (pid, ctx, seed, encId) => eng.generateEncounter(pid, ctx, seed, encId),
    update: (pid, comp, ctx, tel) => {
      const b = eng.updateFromTelemetry(pid, comp, ctx, tel);
      const snap = b.snapshot();
      return {
        skillMean: snap.skillMean,
        skillStd: snap.skillStd,
        ciLow: snap.ciLow,
        ciHigh: snap.ciHigh,
        skillShiftProb: snap.skillShiftProb,
        styleShiftProb: snap.styleShiftProb,
        behaviour: snap.behaviour,
      };
    },
  };
}
