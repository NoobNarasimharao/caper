"""Phase 4 Dev-Seed Tuning & Diagnostic Sweeps (Stages 3, 4, and 5).

Runs strictly on dev seeds (500..504) BEFORE touching the 30-seed evaluation set (1000..1029)
so no threshold selection leaks into final test estimates.

Outputs: `experiments/results_v4/dev_tuning_stage3_to_5.json`.
"""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.archetypes import ArchetypeLibrary, EnemyArchetype, build_default_archetype_library
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.player_model.profile import PlayerProfile
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from algorithm.world_model.region import RegionConfig, RegionRegistry, SpawnZone, TerrainCharacteristics
from experiments.v3.run_v3_suite import _aggregate_seed_metrics
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent, build_extended_player_cohort
from simulation.simulator import EncounterSimulator

DEV_SEEDS = [500, 501, 502, 503, 504]


def _make_expanded_6arch_env() -> tuple[SimulationEnvironment, ArchetypeLibrary, CompositionConstraintEngine]:
    env = SimulationEnvironment()
    library = env.library
    exp_arch_dict = {a.archetype_id: a for a in library.all()}
    exp_arch_dict["pyromancer"] = EnemyArchetype(
        archetype_id="pyromancer",
        display_name="Pyromancer",
        difficulty_weight=0.45,
        combat_role="ranged_caster",
        max_health=80.0,
        attack_damage=24.0,
        movement_speed=3.6,
        attack_range=8.0,
        allowed_regions=("rocky_mountains", "ancient_ruins", "frostpeak_citadel"),
        factions=("iron_clans", "oathbound_order"),
        behaviour_config={"aggression": 0.78, "flank_tendency": 0.45, "guard_tendency": 0.15, "dodge_tendency": 0.65},
        unity_prefab="Prefabs/Enemies/Enemy_Pyro",
    )
    exp_arch_dict["warden"] = EnemyArchetype(
        archetype_id="warden",
        display_name="Frost Warden",
        difficulty_weight=0.52,
        combat_role="heavy_tank",
        max_health=210.0,
        attack_damage=22.0,
        movement_speed=2.8,
        attack_range=2.6,
        allowed_regions=("northern_forest", "rocky_mountains", "frostpeak_citadel"),
        factions=("iron_clans", "mountain_watch", "forest_raiders"),
        behaviour_config={"aggression": 0.42, "flank_tendency": 0.20, "guard_tendency": 0.85, "dodge_tendency": 0.20},
        unity_prefab="Prefabs/Enemies/Enemy_Warden",
    )
    exp_lib = ArchetypeLibrary(exp_arch_dict)
    exp_reg_dict = {r.region_id: r for r in env.regions.all()}
    exp_reg_dict["frostpeak_citadel"] = RegionConfig(
        region_id="frostpeak_citadel",
        display_name="Frostpeak Citadel",
        environment_type="alpine",
        terrain=TerrainCharacteristics(0.25, 0.80, 0.65, 0.60, 0.45),
        available_factions=("iron_clans", "oathbound_order", "mountain_watch"),
        allowed_archetypes=("scout", "guard", "elite", "commander", "pyromancer", "warden"),
        min_enemies=2,
        max_enemies=4,
        min_difficulty=0.32,
        max_difficulty=0.92,
        spawn_zones=(SpawnZone("fp_gate", "Frostpeak Gate", (0.0, 0.0, 0.0)),),
        default_prior_difficulty=0.58,
    )
    exp_regs = RegionRegistry(exp_reg_dict)
    exp_env = SimulationEnvironment(region_registry=exp_regs, archetype_library=exp_lib)
    return exp_env, exp_lib, CompositionConstraintEngine(exp_lib)


def _unseen_cohort() -> list[SyntheticPlayerAgent]:
    return [
        SyntheticPlayerAgent("unseen_1", "GlassCannon", LatentPlayerParams(0.72, 0.92, 0.12, 0.65, 0.25, 0.06)),
        SyntheticPlayerAgent("unseen_2", "TacticalTurtle", LatentPlayerParams(0.68, 0.22, 0.90, 0.20, 0.88, 0.05)),
        SyntheticPlayerAgent("unseen_3", "HighNoiseNovice", LatentPlayerParams(0.22, 0.45, 0.45, 0.40, 0.35, 0.14)),
        SyntheticPlayerAgent("unseen_4", "VeteranAllRounder", LatentPlayerParams(0.91, 0.58, 0.55, 0.56, 0.78, 0.04)),
        SyntheticPlayerAgent("unseen_5", "EvasiveStriker", LatentPlayerParams(0.48, 0.72, 0.22, 0.88, 0.52, 0.06)),
        SyntheticPlayerAgent("unseen_6", "Speedrunner", LatentPlayerParams(0.84, 0.88, 0.20, 0.76, 0.32, 0.05)),
    ]


def sweep_stage3_adaptive_horizon(ml_v3: CalibratedDifficultyModelV3) -> list[dict[str, object]]:
    """Sweep adaptive-horizon variants on dev seeds 500..504 + Starter-Zone Step 3 identifiability."""
    env = SimulationEnvironment()
    library = env.library
    ce = CompositionConstraintEngine(library)
    sim = EncounterSimulator(env=env, outcome_model=ProbabilisticOutcomeModel(library))
    ood_base = OodCalibrationWrapper.from_observable_csv(ml_v3, library, env.regions)

    candidates: list[tuple[str, AdaptiveBhBrsConfig]] = [
        ("always_h1", AdaptiveBhBrsConfig(horizon_mode="always_h1")),
        ("always_h2", AdaptiveBhBrsConfig(horizon_mode="always_h2")),
        ("std_gated_0.09", AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.09)),
        ("std_gated_0.11", AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11)),
        ("std_gated_0.13", AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.13)),
        ("std_gated_0.15", AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.15)),
        ("entropy_gated_0.66", AdaptiveBhBrsConfig(horizon_mode="entropy_gated", entropy_threshold=0.66)),
        ("entropy_gated_0.72", AdaptiveBhBrsConfig(horizon_mode="entropy_gated", entropy_threshold=0.72)),
        ("entropy_gated_0.78", AdaptiveBhBrsConfig(horizon_mode="entropy_gated", entropy_threshold=0.78)),
        ("info_gated_0.040", AdaptiveBhBrsConfig(horizon_mode="info_gated", epistemic_spread_threshold=0.040)),
        ("info_gated_0.055", AdaptiveBhBrsConfig(horizon_mode="info_gated", epistemic_spread_threshold=0.055)),
        ("info_gated_0.075", AdaptiveBhBrsConfig(horizon_mode="info_gated", epistemic_spread_threshold=0.075)),
        ("cold_or_shift_4", AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4)),
        ("cold_or_shift_6", AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=6)),
    ]

    om = ProbabilisticOutcomeModel(library)
    nf_ctx = env.create_context("northern_forest")

    rows: list[dict[str, object]] = []
    for label, sel_cfg in candidates:
        per_seed_mm, per_seed_cold, per_seed_mae, per_seed_over, per_seed_cov = [], [], [], [], []
        h2_activations = []
        lat_all = []
        step3_maes = []
        step4_maes = []

        for seed in DEV_SEEDS:
            eng = AdaptiveBhBrsEngine(
                library=library,
                ml_model_v3=ml_v3,
                ood_wrapper=ood_base,
                selector_config=sel_cfg,
                algorithm_version=f"v4_{label}",
            )
            # Track H=2 rate cleanly via wrap or generate directly
            orig_gen = eng.generate_encounter
            def _wrapped_gen(*args, **kwargs):
                res = orig_gen(*args, **kwargs)
                h2_activations.append(1.0 if res.lookahead_horizon_used == 2 else 0.0)
                lat_all.append(res.generation_latency_ms)
                return res
            eng.generate_encounter = _wrapped_gen  # type: ignore[method-assign]

            logs = sim.simulate_cohort(eng, build_extended_player_cohort(), n_encounters_per_agent=30, base_seed=seed, dwell_steps=6)
            df = sim.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, library.list_ids(), ce, env)
            per_seed_mm.append(agg["diff_mismatch"])
            per_seed_cold.append(agg["cold_mismatch"])
            per_seed_mae.append(agg["skill_mae"])
            per_seed_over.append(agg["overload_violation"])
            per_seed_cov.append(agg["ci95_cov"])

            # Starter-zone Step 3/4 identifiability (true_skill=0.25 in northern_forest)
            id_eng = AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_base, selector_config=sel_cfg)
            ag = SyntheticPlayerAgent("id_low", "low", LatentPlayerParams(0.25, 0.45, 0.45, 0.42, 0.40, 0.04))
            prof = PlayerProfile("id_low")
            ctx = WorldContext(region=nf_ctx.region)
            for t in range(5):
                enc = id_eng.generate_encounter(prof, ctx, seed=seed * 20 + t)
                out = om.simulate(enc.encounter_id, enc.composition, ag, ctx, seed=seed * 100 + t)
                id_eng.observe_outcome(enc, out, prof, ctx)
                id_eng.sync_profile_after_update(prof)
                b = id_eng.get_or_create_belief("id_low")
                if t == 2:
                    step3_maes.append(abs(b.skill_mean - 0.25))
                elif t == 3:
                    step4_maes.append(abs(b.skill_mean - 0.25))

        rows.append({
            "variant": label,
            "horizon_mode": sel_cfg.horizon_mode,
            "h2_activation_pct": round(100.0 * float(np.mean(h2_activations)), 2),
            "mean_latency_ms": round(float(np.mean(lat_all)), 3),
            "p95_latency_ms": round(float(np.percentile(lat_all, 95)), 3),
            "difficulty_mismatch": round(float(np.mean(per_seed_mm)), 4),
            "cold_start_mismatch": round(float(np.mean(per_seed_cold)), 4),
            "latent_skill_mae": round(float(np.mean(per_seed_mae)), 4),
            "starter_step3_mae": round(float(np.mean(step3_maes)), 4),
            "starter_step4_mae": round(float(np.mean(step4_maes)), 4),
            "overload_violation_rate": round(float(np.mean(per_seed_over)), 4),
            "ci95_coverage": round(float(np.mean(per_seed_cov)), 4),
        })
    return rows


def sweep_stage4_ood(ml_v3: CalibratedDifficultyModelV3) -> list[dict[str, object]]:
    """Sweep OOD uncertainty calibration on 6-archetype catalog + Frostpeak Citadel (dev seeds)."""
    exp_env, exp_lib, ce_exp = _make_expanded_6arch_env()
    sim_exp = EncounterSimulator(env=exp_env, outcome_model=ProbabilisticOutcomeModel(exp_lib))
    rows: list[dict[str, object]] = []

    configs = [
        ("no_ml_heur_0.085", None, 0.085, 2.2, 0.045),
        ("no_ml_heur_0.120", None, 0.120, 2.2, 0.045),
        ("no_ml_heur_0.145", None, 0.145, 2.2, 0.045),
        ("no_ml_heur_0.175", None, 0.175, 2.2, 0.045),
        ("partial_ml_ood_0.145_z2.2", ml_v3, 0.145, 2.2, 0.045),
        ("partial_ml_ood_0.145_z1.8", ml_v3, 0.145, 1.8, 0.060),
    ]
    for label, ml_mod, h_sig, z_thr, slope in configs:
        ood_w = OodCalibrationWrapper.from_observable_csv(
            ml_mod, exp_lib, exp_env.regions,
            heuristic_base_sigma=h_sig, ood_z_threshold=z_thr, ood_inflation_slope=slope,
        )
        mms, overs, covs, entropies, unqs = [], [], [], [], []
        for seed in DEV_SEEDS:
            eng = AdaptiveBhBrsEngine(
                library=exp_lib,
                ml_model_v3=ml_mod,
                ood_wrapper=ood_w,
                selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
            )
            logs = sim_exp.simulate_cohort(eng, _unseen_cohort(), n_encounters_per_agent=20, base_seed=seed, dwell_steps=5)
            df = sim_exp.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, exp_lib.list_ids(), ce_exp, exp_env)
            mms.append(agg["diff_mismatch"])
            overs.append(agg["overload_violation"])
            covs.append(agg["ci95_cov"])
            entropies.append(agg["entropy"])
            unqs.append(agg["unique_per_player"])
        rows.append({
            "config": label,
            "heuristic_base_sigma": h_sig,
            "uses_partial_ml": ml_mod is not None,
            "difficulty_mismatch": round(float(np.mean(mms)), 4),
            "overload_violation_rate": round(float(np.mean(overs)), 4),
            "ci95_coverage": round(float(np.mean(covs)), 4),
            "archetype_entropy": round(float(np.mean(entropies)), 4),
            "unique_compositions": round(float(np.mean(unqs)), 2),
        })
    return rows


def sweep_stage5_regime_switching(ml_v3: CalibratedDifficultyModelV3) -> dict[str, list[dict[str, object]]]:
    """Compare original K-BOCPD vs Anchor-Protected & Tempered K-BOCPD across all 9 Exp C scenarios."""
    env = SimulationEnvironment()
    outcome_model = ProbabilisticOutcomeModel(env.library)
    ood_w = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)

    scenarios = {
        "stationary": lambda: SyntheticPlayerAgent("reg_stat", "stat", LatentPlayerParams(0.76, 0.72, 0.30, 0.35, 0.68, telemetry_noise_std=0.05)),
        "single_outlier": None,
        "two_step_noise_streak": None,
        "abrupt_skill_drop": lambda: SyntheticPlayerAgent(
            "reg_abrupt", "abrupt", LatentPlayerParams(0.84, 0.75, 0.30, 0.35, 0.70, 0.045),
            shift_at_step=12, shifted_params=LatentPlayerParams(0.26, 0.72, 0.32, 0.35, 0.65, 0.045),
        ),
        "gradual_skill_drift": None,
        "style_only_shift": lambda: SyntheticPlayerAgent(
            "reg_style", "style", LatentPlayerParams(0.78, 0.86, 0.16, 0.25, 0.55, 0.045),
            shift_at_step=12, shifted_params=LatentPlayerParams(0.78, 0.18, 0.86, 0.28, 0.85, 0.045),
        ),
        "simultaneous_compound_shift": lambda: SyntheticPlayerAgent(
            "reg_comp", "comp", LatentPlayerParams(0.82, 0.85, 0.18, 0.22, 0.60, 0.045),
            shift_at_step=12, shifted_params=LatentPlayerParams(0.32, 0.20, 0.84, 0.25, 0.85, 0.045),
        ),
        "high_noise_stationary": lambda: SyntheticPlayerAgent("reg_noisy", "noisy", LatentPlayerParams(0.65, 0.50, 0.50, 0.50, 0.55, 0.16)),
        "alternating_builds": None,
    }

    b_variants = [
        ("kbocpd_base", BeliefConfigV4(preserve_anchor=False, streak_hazard_temper=1.0)),
        ("kbocpd_anchor", BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5, streak_hazard_temper=1.0)),
        ("kbocpd_anchor_temper0.8", BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5, streak_hazard_temper=0.80)),
    ]

    out: dict[str, list[dict[str, object]]] = {}
    for scen_name in scenarios:
        out[scen_name] = []
        for b_label, b_cfg in b_variants:
            pre_errs, post_errs, metric_special = [], [], []
            for seed in DEV_SEEDS:
                eng = AdaptiveBhBrsEngine(
                    library=env.library,
                    ml_model_v3=ml_v3,
                    ood_wrapper=ood_w,
                    belief_config=b_cfg,
                    selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
                )
                profile = PlayerProfile(f"p_{scen_name}")
                history = []
                regions = env.sample_region_sequence(26, seed=seed, dwell_steps=6)
                agent = scenarios[scen_name]() if scenarios[scen_name] is not None else SyntheticPlayerAgent(
                    f"p_{scen_name}", scen_name, LatentPlayerParams(0.80, 0.78, 0.24, 0.30, 0.72, 0.045)
                )
                sk_errs, shifts = [], []
                for t in range(26):
                    if scen_name == "single_outlier":
                        agent.params = LatentPlayerParams(0.22 if t == 10 else 0.80, 0.78, 0.24, 0.30, 0.72, 0.045)
                    elif scen_name == "two_step_noise_streak":
                        agent.params = LatentPlayerParams(0.24 if t in (10, 11) else 0.80, 0.78, 0.24, 0.30, 0.72, 0.045)
                    elif scen_name == "gradual_skill_drift":
                        sk = max(0.26, 0.82 - 0.032 * max(0, t - 6))
                        agent.params = LatentPlayerParams(sk, 0.65, 0.35, 0.35, 0.62, 0.045)
                    elif scen_name == "alternating_builds":
                        agent.params = (
                            LatentPlayerParams(0.75, 0.86, 0.16, 0.24, 0.55, 0.045)
                            if (t // 6) % 2 == 0
                            else LatentPlayerParams(0.75, 0.18, 0.86, 0.26, 0.84, 0.045)
                        )
                    ctx = env.create_context(regions[t], history=history)
                    enc = eng.generate_encounter(profile, ctx, seed=seed * 100 + t, encounter_id=f"{scen_name}_{seed}_{t}")
                    out_sim = outcome_model.simulate(enc.encounter_id, enc.composition, agent, ctx, seed=seed * 100 + t + 9999)
                    eng.observe_outcome(enc, out_sim, profile, ctx)
                    eng.sync_profile_after_update(profile)
                    history.append(EncounterHistoryEntry(enc.encounter_id, enc.region_id, dict(enc.composition.counts), out_sim.telemetry.completed, out_sim.telemetry.player_survived))
                    b = eng.get_or_create_belief(profile.player_id)
                    sk_errs.append(abs(b.skill_mean - agent.current_params.true_skill))
                    shifts.append(b.last_skill_shift_prob)
                    agent.advance_step()

                pre_errs.append(float(np.mean(sk_errs[4:10])))
                post_errs.append(float(np.mean(sk_errs[13:])))
                if scen_name in ("stationary", "high_noise_stationary"):
                    metric_special.append(float(np.mean([1.0 if s > 0.35 else 0.0 for s in shifts[4:]])))
                elif scen_name in ("single_outlier", "two_step_noise_streak"):
                    metric_special.append(float(np.mean(sk_errs[12:15])))
                else:
                    rec = 14
                    for idx_r, e_val in enumerate(sk_errs[12:]):
                        if e_val <= 0.14:
                            rec = idx_r
                            break
                    metric_special.append(float(rec))
            out[scen_name].append({
                "variant": b_label,
                "pre_shift_mae": round(float(np.mean(pre_errs)), 4),
                "post_shift_mae": round(float(np.mean(post_errs)), 4),
                "special_fp_or_recovery": round(float(np.mean(metric_special)), 4),
            })
    return out


def main() -> None:
    t0 = time.perf_counter()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    print("[Dev Sweep] Stage 3 Adaptive Horizon...")
    s3 = sweep_stage3_adaptive_horizon(ml_v3)
    print("[Dev Sweep] Stage 4 OOD Calibration...")
    s4 = sweep_stage4_ood(ml_v3)
    print("[Dev Sweep] Stage 5 Regime Switching...")
    s5 = sweep_stage5_regime_switching(ml_v3)

    out_dir = ROOT / "experiments" / "results_v4"
    out_dir.mkdir(parents=True, exist_ok=True)
    res = {
        "dev_seeds": DEV_SEEDS,
        "elapsed_sec": round(time.perf_counter() - t0, 2),
        "stage3_adaptive_horizon": s3,
        "stage4_ood_calibration": s4,
        "stage5_regime_switching": s5,
    }
    out_path = out_dir / "dev_tuning_stage3_to_5.json"
    out_path.write_text(json.dumps(res, indent=2), encoding="utf-8")
    print(f"Saved dev sweep to {out_path} in {res['elapsed_sec']}s")
    print("\n--- Stage 3 Summary ---")
    for r in s3:
        print(f"  {r['variant']:<20} H2%={r['h2_activation_pct']:>6.2f}%  lat={r['mean_latency_ms']:>6.3f}ms  mm={r['difficulty_mismatch']:.4f}  cold={r['cold_start_mismatch']:.4f}  step3={r['starter_step3_mae']:.4f}  mae={r['latent_skill_mae']:.4f}")
    print("\n--- Stage 4 Summary ---")
    for r in s4:
        print(f"  {r['config']:<26} mm={r['difficulty_mismatch']:.4f}  over={r['overload_violation_rate']:.4f}  cov={r['ci95_coverage']:.4f}  ent={r['archetype_entropy']:.4f}")


if __name__ == "__main__":
    main()
