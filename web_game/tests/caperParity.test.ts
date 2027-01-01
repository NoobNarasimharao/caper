import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AdaptiveBhBrsEngine, FROZEN_V4_CONFIG, MATCHED_H1_CONFIG } from '../src/caper/adaptiveEngine';
import { ArchetypeLibrary } from '../src/caper/archetypes';
import { ContinuousDDABaseline } from '../src/caper/baselines';
import { EncounterComposition } from '../src/caper/composition';
import { createWorldContext } from '../src/caper/constraints';
import { CalibratedDifficultyModelV3, DifficultyModelV1 } from '../src/caper/difficultyModel';
import { OodCalibrationWrapper } from '../src/caper/oodCalibrator';
import { RegionRegistry } from '../src/caper/regions';
import { extractObservedDifficulty } from '../src/caper/telemetryFeatures';
import type {
  DifficultyModelV1Json,
  DifficultyModelV3Json,
  EncounterHistoryEntry,
  EncounterTelemetry,
  RegionConfig,
} from '../src/types';

const ROOT = path.resolve(__dirname, '..');
const v3Json = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'public/data/difficulty_model_v3.json'), 'utf-8')
) as DifficultyModelV3Json;
const v1Json = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'public/data/difficulty_model_v1.json'), 'utf-8')
) as DifficultyModelV1Json;
const parity = JSON.parse(fs.readFileSync(path.join(__dirname, 'parity_vectors.json'), 'utf-8'));

describe('CAPER Python-to-TypeScript Numerical Parity', () => {
  const lib = new ArchetypeLibrary();
  const regs = new RegionRegistry();
  const m3 = new CalibratedDifficultyModelV3(v3Json);
  const m1 = new DifficultyModelV1(v1Json);
  const ood = new OodCalibrationWrapper(m3, lib);

  it('matches candidate pool sizes across all 4 regions exactly', () => {
    const eng = new AdaptiveBhBrsEngine(lib, ood, FROZEN_V4_CONFIG);
    for (const [rid, expectedSize] of Object.entries(parity.region_pool_sizes as Record<string, number>)) {
      const pool = eng.candidateGenerator.generate(createWorldContext(regs.get(rid)));
      expect(pool.valid.length).toBe(expectedSize);
    }
  });

  it('matches exported v3 Random Forest predictions and calibrated uncertainties', () => {
    for (const probe of parity.rf_v3_probes) {
      const res = m3.predictOneCalibrated(probe.features);
      expect(res.mu).toBeCloseTo(probe.mu, 10);
      expect(res.rfStd).toBeCloseTo(probe.rf_std, 10);
      expect(res.totStd).toBeCloseTo(probe.tot_std, 10);
    }
  });

  it('matches unknown-archetype OOD fallback predictions and sigma_tot = 0.145', () => {
    const libOod = new ArchetypeLibrary();
    libOod.register({
      archetype_id: 'frost_wolf',
      display_name: 'Frost Wolf',
      difficulty_weight: 0.25,
      combat_role: 'skirmisher_flanker',
      max_health: 80,
      attack_damage: 12,
      movement_speed: 5.2,
      attack_range: 2.0,
      attack_cooldown: 1.4,
      detection_radius: 16,
      allowed_regions: ['frostpeak'],
      factions: ['frost_pack'],
      behaviour_config: { aggression: 0.7, flank_tendency: 0.8, guard_tendency: 0.1, dodge_tendency: 0.6 },
      preferred_terrain: 'glacial_peak',
      mobility: 0.8,
    });
    const oodReg: RegionConfig = {
      region_id: 'frostpeak',
      display_name: 'Frostpeak',
      environment_type: 'glacial_peak',
      terrain: { foliage_density: 0.1, elevation_variance: 0.95, chokepoint_factor: 0.8, visibility: 0.5, cover_density: 0.35 },
      available_factions: ['frost_pack'],
      allowed_archetypes: ['frost_wolf'],
      min_enemies: 2,
      max_enemies: 3,
      min_difficulty: 0.2,
      max_difficulty: 0.8,
      spawn_zones: [],
      archetype_caps: {},
      preferred_archetypes: [],
      allow_mixed_factions: false,
      compatible_faction_pairs: [],
      default_prior_difficulty: 0.5,
    };
    const oodW = new OodCalibrationWrapper(m3, libOod);
    const grid = Array.from({ length: 31 }, (_, i) => 0.05 + (i * 0.9) / 30);
    const out = oodW.predictRegionTables(
      [new EncounterComposition({ frost_wolf: 2 })],
      createWorldContext(oodReg),
      0.5,
      0.5,
      0.5,
      grid
    );
    expect(out.predMat[0][0]).toBeCloseTo(parity.ood_unknown_archetype_probe.mu_0, 10);
    expect(out.predMat[0][15]).toBeCloseTo(parity.ood_unknown_archetype_probe.mu_15, 10);
    expect(out.predMat[0][30]).toBeCloseTo(parity.ood_unknown_archetype_probe.mu_30, 10);
    expect(out.rfStdMat[0][0]).toBeCloseTo(parity.ood_unknown_archetype_probe.rf_std_0, 10);
    expect(out.totStdMat[0][0]).toBeCloseTo(parity.ood_unknown_archetype_probe.tot_std_0, 10);
  });

  it('reproduces Condition B (Matched H=1) across 7 scripted encounters', () => {
    const eng = new AdaptiveBhBrsEngine(
      lib,
      ood,
      MATCHED_H1_CONFIG,
      { preserveAnchor: true, anchorMinLogWeight: -7.5 },
      'caper-matched-h1'
    );
    const history: EncounterHistoryEntry[] = [];
    for (const expected of parity.condition_B_steps) {
      const ctx = createWorldContext(regs.get(expected.region_id), history);
      const gen = eng.generateEncounter('parity_p', ctx, null, `par_B_${expected.step}`);
      expect(gen.lookahead_horizon_used).toBe(1);
      expect(gen.composition_signature).toBe(expected.signature);
      expect(gen.predicted_difficulty).toBeCloseTo(expected.predicted_difficulty, 6);
      expect(gen.target_difficulty).toBeCloseTo(expected.target_difficulty, 6);
      expect(gen.tail_risk).toBeCloseTo(expected.tail_risk, 5);
      expect(gen.safe_pool_size).toBe(expected.safe_pool_size);
      expect(gen.rejected_unsafe_count).toBe(expected.rejected_unsafe_count);
      expect(gen.safety_fallback_triggered).toBe(expected.safety_fallback_triggered);
      expect(gen.total_score).toBeCloseTo(expected.total_score, 6);
      expect(gen.novelty_score).toBeCloseTo(expected.novelty_score, 6);
      expect(gen.behavioural_suitability).toBeCloseTo(expected.behavioural_suitability, 6);
      expect(gen.context_score).toBeCloseTo(expected.context_score, 6);

      const comp = new EncounterComposition(gen.composition, gen.faction_assignment);
      const bAfter = eng.updateFromTelemetry('parity_p', comp, ctx, expected.telemetry as EncounterTelemetry);
      expect(bAfter.skillMean).toBeCloseTo(expected.posterior_mean_after, 6);
      expect(bAfter.skillStd).toBeCloseTo(expected.posterior_std_after, 6);
      expect(bAfter.lastSkillShiftProb).toBeCloseTo(expected.skill_shift_prob_after, 6);
      expect(bAfter.lastStyleShiftProb).toBeCloseTo(expected.style_shift_prob_after, 6);
      expect(bAfter.behaviourUncertainty).toBeCloseTo(expected.behaviour_uncertainty_after, 6);
      expect(bAfter.behaviourVector.aggressive).toBeCloseTo(expected.behaviour_after.aggressive, 6);
      expect(bAfter.behaviourVector.defensive).toBeCloseTo(expected.behaviour_after.defensive, 6);

      history.push({
        encounter_id: gen.encounter_id,
        region_id: expected.region_id,
        composition: { ...gen.composition },
        timestamp: '2026-01-01T00:00:00Z',
        predicted_difficulty: gen.predicted_difficulty,
        completed: expected.telemetry.completed,
        player_survived: expected.telemetry.player_survived,
        algorithm_version: gen.algorithm_version,
      });
    }
  });

  it('reproduces Condition C (Adaptive H=2 Lookahead) across 7 scripted encounters', () => {
    const eng = new AdaptiveBhBrsEngine(
      lib,
      ood,
      FROZEN_V4_CONFIG,
      { preserveAnchor: true, anchorMinLogWeight: -7.5 },
      'caper-bhbrs-v0.4.0'
    );
    const history: EncounterHistoryEntry[] = [];
    for (const expected of parity.condition_C_steps) {
      const ctx = createWorldContext(regs.get(expected.region_id), history);
      const gen = eng.generateEncounter('parity_p', ctx, null, `par_C_${expected.step}`);
      expect(gen.lookahead_horizon_used).toBe(expected.lookahead_horizon_used);
      expect(gen.composition_signature).toBe(expected.signature);
      expect(gen.lookahead_voi).toBeCloseTo(expected.lookahead_voi, 5);
      expect(gen.predicted_difficulty).toBeCloseTo(expected.predicted_difficulty, 6);
      expect(gen.target_difficulty).toBeCloseTo(expected.target_difficulty, 6);
      expect(gen.tail_risk).toBeCloseTo(expected.tail_risk, 5);
      expect(gen.total_score).toBeCloseTo(expected.total_score, 5);

      const comp = new EncounterComposition(gen.composition, gen.faction_assignment);
      const bAfter = eng.updateFromTelemetry('parity_p', comp, ctx, expected.telemetry as EncounterTelemetry);
      expect(bAfter.skillMean).toBeCloseTo(expected.posterior_mean_after, 6);
      expect(bAfter.skillStd).toBeCloseTo(expected.posterior_std_after, 6);
      expect(bAfter.lastSkillShiftProb).toBeCloseTo(expected.skill_shift_prob_after, 6);

      history.push({
        encounter_id: gen.encounter_id,
        region_id: expected.region_id,
        composition: { ...gen.composition },
        timestamp: '2026-01-01T00:00:00Z',
        predicted_difficulty: gen.predicted_difficulty,
        completed: expected.telemetry.completed,
        player_survived: expected.telemetry.player_survived,
        algorithm_version: gen.algorithm_version,
      });
    }
  });

  it('reproduces Condition A (ContinuousDDABaseline w/ v1 RF) across 7 scripted encounters', () => {
    const dda = new ContinuousDDABaseline(lib, m1);
    dda.resetPlayer('parity_a');
    const history: EncounterHistoryEntry[] = [];
    for (const expected of parity.condition_A_steps) {
      const ctx = createWorldContext(regs.get(expected.region_id), history);
      const gen = dda.generateEncounter('parity_a', ctx, null, `par_A_${expected.step}`);
      expect(gen.composition_signature).toBe(expected.signature);
      expect(gen.predicted_difficulty).toBeCloseTo(expected.predicted_difficulty, 6);
      expect(gen.target_difficulty).toBeCloseTo(expected.target_difficulty, 6);

      const y = extractObservedDifficulty(expected.telemetry as EncounterTelemetry);
      expect(y).toBeCloseTo(expected.observed_strain, 10);
      const nextTgt = dda.updateFromTelemetry('parity_a', expected.telemetry as EncounterTelemetry);
      expect(nextTgt).toBeCloseTo(expected.next_target, 10);

      history.push({
        encounter_id: gen.encounter_id,
        region_id: expected.region_id,
        composition: { ...gen.composition },
        timestamp: '2026-01-01T00:00:00Z',
        predicted_difficulty: gen.predicted_difficulty,
        completed: expected.telemetry.completed,
        player_survived: expected.telemetry.player_survived,
        algorithm_version: gen.algorithm_version,
      });
    }
  });
});
