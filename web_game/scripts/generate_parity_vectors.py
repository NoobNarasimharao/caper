"""Generate deterministic Python reference vectors for browser TypeScript parity tests."""
from __future__ import annotations

import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.config import CaperConfig
from algorithm.generation.archetypes import build_default_archetype_library
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3, build_v3_difficulty_features
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import WorldContext
from algorithm.world_model.region import RegionConfig, TerrainCharacteristics, build_default_region_registry
from experiments.baselines.generators import ContinuousDDABaseline


def _make_tel(idx: int, enc_id: str, comp: EncounterComposition, dmg_rx: float, dur: float, completed: bool, off: int, df: int, ev: int, res_spent: float) -> EncounterTelemetry:
    return EncounterTelemetry(
        encounter_id=enc_id,
        completed=completed,
        abandoned=False,
        player_survived=completed,
        combat_duration_sec=dur,
        damage_dealt=180.0 if completed else 60.0,
        damage_received=dmg_rx,
        damage_mitigated=12.0 * df,
        offensive_actions=off,
        defensive_actions=df,
        evasive_actions=ev,
        resources_consumed=res_spent,
        resources_available=160.0,
        player_max_health=100.0,
        enemies_defeated=comp.total_enemies if completed else max(0, comp.total_enemies - 1),
        total_enemies=comp.total_enemies,
        encounter_difficulty_hint=0.5,
    )


def main() -> None:
    cfg = CaperConfig()
    lib = build_default_archetype_library()
    regs = build_default_region_registry()
    m3 = CalibratedDifficultyModelV3.load(ROOT / "models/difficulty_model_v3/difficulty_em_irt_v3.pkl")
    m1 = MLDifficultyModel.load(ROOT / "models/difficulty_model/difficulty_regressor.pkl")
    ood = OodCalibrationWrapper.from_observable_csv(
        m3, lib, regs, ROOT / "datasets/processed/observable_offline_cohort_v3.csv", heuristic_base_sigma=0.145
    )

    # 1. Direct RF predictions (v3 calibrated & OOD fallback)
    probe_comp = EncounterComposition({"guard": 1, "scout": 2})
    probe_ctx = WorldContext(region=regs.get("northern_forest"))
    rf_probes = []
    for skill in (0.15, 0.50, 0.85):
        feats = build_v3_difficulty_features(probe_comp, lib, skill, 0.6, 0.3, 0.5, probe_ctx, m3.archetype_order)
        import numpy as np
        mu, rf_s, tot_s = m3.predict_batch_calibrated(np.asarray([feats], dtype=np.float32))
        rf_probes.append({"features": feats, "mu": float(mu[0]), "rf_std": float(rf_s[0]), "tot_std": float(tot_s[0])})

    # 2. Multi-step sequence for Condition C (Adaptive H=2), Condition B (Matched H=1), Condition A (Continuous DDA)
    scripted_outcomes = [
        ("northern_forest", 18.0, 22.0, True, 9, 2, 4, 85.0),
        ("northern_forest", 32.0, 34.0, True, 11, 3, 5, 110.0),
        ("ancient_ruins", 48.0, 44.0, True, 13, 5, 4, 130.0),
        ("rocky_mountains", 88.0, 58.0, False, 10, 4, 3, 145.0),
        ("village_outskirts", 12.0, 19.0, True, 7, 1, 2, 65.0),
        ("northern_forest", 76.0, 52.0, False, 12, 3, 6, 152.0),  # sharp shift candidate
        ("ancient_ruins", 26.0, 29.0, True, 10, 4, 4, 98.0),
    ]

    def run_engine(mode: str):
        eng = AdaptiveBhBrsEngine(
            config=cfg,
            library=lib,
            ml_model_v3=m3,
            ood_wrapper=ood,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=(
                AdaptiveBhBrsConfig.frozen_v4()
                if mode == "C"
                else AdaptiveBhBrsConfig(horizon_mode="always_h1")
            ),
        )
        prof = PlayerProfile(player_id="parity_p", config=cfg)
        history = []
        steps = []
        for idx, (rid, dmg, dur, comp_ok, off, df, ev, res) in enumerate(scripted_outcomes):
            ctx = WorldContext(region=regs.get(rid), history=list(history))
            gen = eng.generate_encounter(prof, ctx, seed=None, encounter_id=f"par_{mode}_{idx}")
            b = eng.get_or_create_belief("parity_p")
            tel = _make_tel(idx, gen.encounter_id, gen.composition, dmg, dur, comp_ok, off, df, ev, res)
            eng.update_from_telemetry("parity_p", gen.composition, ctx, tel)
            eng.sync_profile_after_update(prof)
            b_after = eng.get_or_create_belief("parity_p")
            from algorithm.world_model.context import EncounterHistoryEntry
            history.append(
                EncounterHistoryEntry(
                    encounter_id=gen.encounter_id,
                    region_id=rid,
                    composition=dict(gen.composition.counts),
                    predicted_difficulty=gen.predicted_difficulty,
                    completed=comp_ok,
                    player_survived=comp_ok,
                    algorithm_version=gen.algorithm_version,
                )
            )
            steps.append({
                "step": idx,
                "region_id": rid,
                "signature": gen.composition.signature,
                "counts": dict(gen.composition.counts),
                "predicted_difficulty": float(gen.predicted_difficulty),
                "target_difficulty": float(gen.target_difficulty),
                "difficulty_uncertainty": float(gen.difficulty_uncertainty),
                "difficulty_suitability": float(gen.difficulty_suitability),
                "behavioural_suitability": float(gen.behavioural_suitability),
                "novelty_score": float(gen.novelty_score),
                "context_score": float(gen.context_score),
                "total_score": float(gen.total_score),
                "tail_risk": float(gen.tail_risk),
                "safe_pool_size": int(gen.safe_pool_size),
                "rejected_unsafe_count": int(gen.rejected_unsafe_count),
                "safety_fallback_triggered": bool(gen.safety_fallback_triggered),
                "lookahead_voi": float(gen.lookahead_voi),
                "lookahead_horizon_used": int(gen.lookahead_horizon_used),
                "posterior_mean_after": float(b_after.skill_mean),
                "posterior_std_after": float(b_after.skill_std),
                "skill_shift_prob_after": float(b_after.last_skill_shift_prob),
                "style_shift_prob_after": float(b_after.last_style_shift_prob),
                "behaviour_after": b_after.behaviour_vector.as_dict(),
                "behaviour_uncertainty_after": float(b_after.behaviour_uncertainty),
                "telemetry": tel.model_dump(),
            })
        return steps

    # 3. Condition A (ContinuousDDABaseline w/ v1 RF)
    dda = ContinuousDDABaseline(library=lib, ml_model=m1, config=cfg)
    prof_a = PlayerProfile(player_id="parity_a", config=cfg)
    dda.reset_player("parity_a")
    hist_a = []
    steps_a = []
    for idx, (rid, dmg, dur, comp_ok, off, df, ev, res) in enumerate(scripted_outcomes):
        ctx = WorldContext(region=regs.get(rid), history=list(hist_a))
        gen = dda.generate_encounter(prof_a, ctx, seed=None, encounter_id=f"par_A_{idx}")
        tel = _make_tel(idx, gen.encounter_id, gen.composition, dmg, dur, comp_ok, off, df, ev, res)
        from algorithm.player_model.telemetry_features import extract_observed_difficulty
        y = extract_observed_difficulty(tel)
        tgt_after = dda.update_from_strain("parity_a", y, completed=comp_ok)
        dda.sync_profile_after_update(prof_a)
        from algorithm.world_model.context import EncounterHistoryEntry
        hist_a.append(EncounterHistoryEntry(encounter_id=gen.encounter_id, region_id=rid, composition=dict(gen.composition.counts), completed=comp_ok, player_survived=comp_ok))
        steps_a.append({
            "step": idx,
            "region_id": rid,
            "signature": gen.composition.signature,
            "predicted_difficulty": float(gen.predicted_difficulty),
            "target_difficulty": float(gen.target_difficulty),
            "observed_strain": float(y),
            "next_target": float(tgt_after),
            "telemetry": tel.model_dump(),
        })

    # 4. Unknown archetype OOD fallback probe
    from algorithm.generation.archetypes import EnemyArchetype
    lib_ood = build_default_archetype_library()
    lib_ood.register(EnemyArchetype("frost_wolf", "Frost Wolf", 0.25, "skirmisher_flanker", 80, 12, 5.2, 2.0, ("frostpeak",), ("frost_pack",)))
    ood_reg = RegionConfig(
        region_id="frostpeak", display_name="Frostpeak", environment_type="glacial_peak",
        terrain=TerrainCharacteristics(0.1, 0.95, 0.8, 0.5, 0.35),
        available_factions=("frost_pack",), allowed_archetypes=("frost_wolf",),
        min_enemies=2, max_enemies=3, min_difficulty=0.2, max_difficulty=0.8, spawn_zones=(),
    )
    ood_eng = AdaptiveBhBrsEngine(config=cfg, library=lib_ood, ml_model_v3=m3, ood_wrapper=OodCalibrationWrapper.from_observable_csv(m3, lib_ood, regs, ROOT / "datasets/processed/observable_offline_cohort_v3.csv", heuristic_base_sigma=0.145))
    import numpy as np
    grid = np.linspace(0.05, 0.95, 31)
    ood_mu, ood_rf, ood_tot = ood_eng.ood_wrapper.predict_region_tables(
        [EncounterComposition({"frost_wolf": 2})], WorldContext(region=ood_reg), 0.5, 0.5, 0.5, grid
    )

    payload = {
        "rf_v3_probes": rf_probes,
        "condition_B_steps": run_engine("B"),
        "condition_C_steps": run_engine("C"),
        "condition_A_steps": steps_a,
        "ood_unknown_archetype_probe": {
            "mu_0": float(ood_mu[0, 0]),
            "mu_15": float(ood_mu[0, 15]),
            "mu_30": float(ood_mu[0, 30]),
            "rf_std_0": float(ood_rf[0, 0]),
            "tot_std_0": float(ood_tot[0, 0]),
        },
        "region_pool_sizes": {
            rid: len(AdaptiveBhBrsEngine(config=cfg, library=lib, ml_model_v3=m3, ood_wrapper=ood).candidate_generator.generate(WorldContext(region=regs.get(rid))).valid)
            for rid in regs.list_ids()
        },
    }
    out = ROOT / "web_game" / "tests" / "parity_vectors.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote {out} ({out.stat().st_size:,} bytes)")
    print("Pool sizes:", payload["region_pool_sizes"])
    print("Condition C horizons:", [s["lookahead_horizon_used"] for s in payload["condition_C_steps"]])
    print("Condition C sigs:", [s["signature"] for s in payload["condition_C_steps"]])


if __name__ == "__main__":
    main()
