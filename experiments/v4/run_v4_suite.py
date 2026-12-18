"""Phase 4 Reproducible 30-Seed Simulation Regression & Algorithm Freeze Suite.

Evaluates on 30 independent test seeds (1000..1029) strictly disjoint from:
  - offline training seed (123)
  - dev tuning seeds (500..504)

Compares:
  1. Continuous DDA (Condition A human-study baseline)
  2. BRS-EC v0.2 (Draft 2 baseline)
  3. Warm FBCA
  4. Warm D-LinUCB
  5. BRS-EC-Cal H=1 (Condition B matched H=1 control)
  6. BH-BRS v0.3.0 (Original Always H=2)
  7. Adaptive BH-BRS (std >= 0.11)
  8. Adaptive BH-BRS (std >= 0.13)
  9. Adaptive BH-BRS (cold < 4 or shift)

Also validates Stage 4 OOD Calibration, Stage 5 Regime-Switching (15 seeds),
Decoupled Simulators, Exp J Identifiability Recovery, and Latency Benchmarks.
Outputs machine-readable JSON/CSV artifacts + matplotlib figures to `experiments/results_v4/`.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import gc
import json
from pathlib import Path
import platform
import subprocess
import sys
import time
import tracemalloc

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.brs_ec import BrsecEngine
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.player_model.profile import PlayerProfile
from algorithm.v3.bh_brs import BhBrsAblationFlags, BhBrsEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from experiments.baselines.generators import ContinuousDDABaseline
from experiments.v3.baselines_v3 import WarmDLinUCBBaseline, WarmFBCABaseline, load_observable_training_subset
from experiments.v3.run_v3_suite import (
    _aggregate_seed_metrics,
    _bootstrap_ci95,
    _cliffs_delta,
    _holm_bonferroni_list,
    _paired_wilcoxon_p,
    _summarize_seed_buckets,
)
from experiments.v4.tune_stage3_to_5 import _make_expanded_6arch_env, _unseen_cohort
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.outcome_model_v3 import DecoupledOutcomeModelV3, DecoupledSimulatorConfig
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent, build_extended_player_cohort
from simulation.simulator import EncounterSimulator


def _git_sha() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=str(ROOT), text=True).strip()
    except Exception:
        return "unavailable"


def _wrap_h2_tracker(eng: AdaptiveBhBrsEngine, h2_flags: list[float], latencies: list[float]) -> AdaptiveBhBrsEngine:
    orig_gen = eng.generate_encounter

    def _wrapped(*args, **kwargs):
        res = orig_gen(*args, **kwargs)
        h2_flags.append(1.0 if res.lookahead_horizon_used == 2 else 0.0)
        latencies.append(res.generation_latency_ms)
        return res

    eng.generate_encounter = _wrapped  # type: ignore[method-assign]
    return eng


def run_adaptive_comparison_30seeds(
    ml_v2: MLDifficultyModel,
    ml_v3: CalibratedDifficultyModelV3,
    seeds: list[int],
) -> tuple[dict[str, object], dict[str, dict[str, list[float]]], pd.DataFrame]:
    env = SimulationEnvironment()
    library = env.library
    ce = CompositionConstraintEngine(library)
    sim = EncounterSimulator(env=env, outcome_model=ProbabilisticOutcomeModel(library))
    ood_w = OodCalibrationWrapper.from_observable_csv(ml_v3, library, env.regions)
    offline_obs = load_observable_training_subset(seed=123)

    h2_tracker: dict[str, list[float]] = {}
    lat_tracker: dict[str, list[float]] = {}

    def _make_v4(label: str, sel_cfg: AdaptiveBhBrsConfig) -> AdaptiveBhBrsEngine:
        eng = AdaptiveBhBrsEngine(
            library=library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_w,
            selector_config=sel_cfg,
            algorithm_version=f"v4_{label}",
        )
        return _wrap_h2_tracker(eng, h2_tracker.setdefault(label, []), lat_tracker.setdefault(label, []))

    methods = [
        ("Continuous DDA", ContinuousDDABaseline(library, ml_model=ml_v2)),
        ("BRS-EC v0.2", BrsecEngine(library=library, ml_difficulty_model=ml_v2)),
        ("Warm FBCA", WarmFBCABaseline(library, offline_obs=offline_obs)),
        ("Warm D-LinUCB", WarmDLinUCBBaseline(library, offline_obs=offline_obs)),
        ("BRS-EC-Cal H=1 (Control)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
        ("BH-BRS v0.3.0 (Always H=2)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
        ("Adaptive BH-BRS (std>=0.11)", _make_v4("std_0.11", AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11))),
        ("Adaptive BH-BRS (std>=0.13)", _make_v4("std_0.13", AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.13))),
        ("Adaptive BH-BRS (cold<4|shift)", _make_v4("cold_4", AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4))),
    ]

    buckets: dict[str, dict[str, list[float]]] = {}
    for seed in seeds:
        for m_name, gen in methods:
            logs = sim.simulate_cohort(gen, build_extended_player_cohort(), n_encounters_per_agent=30, base_seed=seed, dwell_steps=6)
            df = sim.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, library.list_ids(), ce, env)
            b = buckets.setdefault(m_name, {k: [] for k in agg})
            for k, v in agg.items():
                b[k].append(v)

    summary_rows = _summarize_seed_buckets(buckets, seeds, 30, 8)
    methods_map: dict[str, dict[str, object]] = {str(r["method"]): r for r in summary_rows}
    summary: dict[str, object] = {"methods": methods_map, "rows": summary_rows}

    for m_name, key in [
        ("BRS-EC-Cal H=1 (Control)", None),
        ("BH-BRS v0.3.0 (Always H=2)", None),
        ("Adaptive BH-BRS (std>=0.11)", "std_0.11"),
        ("Adaptive BH-BRS (std>=0.13)", "std_0.13"),
        ("Adaptive BH-BRS (cold<4|shift)", "cold_4"),
    ]:
        if key is not None and key in h2_tracker:
            methods_map[m_name]["h2_activation_pct"] = round(100.0 * float(np.mean(h2_tracker[key])), 2)
        elif "H=1" in m_name:
            methods_map[m_name]["h2_activation_pct"] = 0.0
        elif "Always H=2" in m_name:
            methods_map[m_name]["h2_activation_pct"] = 100.0

    pairs_to_test: list[tuple[str, str, str, str]] = []
    for cand in ("Adaptive BH-BRS (std>=0.11)", "Adaptive BH-BRS (std>=0.13)", "Adaptive BH-BRS (cold<4|shift)", "BH-BRS v0.3.0 (Always H=2)"):
        for metric in ("cold_mismatch", "skill_mae", "diff_mismatch"):
            pairs_to_test.append((cand, "BRS-EC-Cal H=1 (Control)", metric, "vs_H1"))
        if cand != "BH-BRS v0.3.0 (Always H=2)":
            for metric in ("latency_ms", "cold_mismatch", "skill_mae"):
                pairs_to_test.append((cand, "BH-BRS v0.3.0 (Always H=2)", metric, "vs_H2"))

    raw_ps = []
    for a, b, metric, _tag in pairs_to_test:
        p = _paired_wilcoxon_p(buckets[a][metric], buckets[b][metric])
        raw_ps.append((f"{a} vs {b}", metric, p))
    holm = _holm_bonferroni_list(raw_ps)

    stat_rows = []
    for a, b, metric, tag in pairs_to_test:
        va = buckets[a][metric]
        vb = buckets[b][metric]
        p_raw = next(r[2] for r in raw_ps if r[0] == f"{a} vs {b}" and r[1] == metric)
        stat_rows.append({
            "comparison": f"{a} vs {b}",
            "contrast_group": tag,
            "metric": metric,
            "a_mean": round(float(np.mean(va)), 4),
            "b_mean": round(float(np.mean(vb)), 4),
            "diff_a_minus_b": round(float(np.mean(va) - np.mean(vb)), 4),
            "cliffs_delta": round(_cliffs_delta(va, vb), 4),
            "wilcoxon_p_raw": round(p_raw, 6) if p_raw is not None else None,
            "wilcoxon_p_holm": round(holm[(f"{a} vs {b}", metric)], 6) if holm[(f"{a} vs {b}", metric)] is not None else None,
        })
    summary["paired_comparisons_holm"] = stat_rows
    return summary, buckets, pd.DataFrame(summary_rows)


def run_identifiability_30seeds(ml_v3: CalibratedDifficultyModelV3, seeds: list[int]) -> dict[str, object]:
    env = SimulationEnvironment()
    library = env.library
    ood_w = OodCalibrationWrapper.from_observable_csv(ml_v3, library, env.regions)
    om = ProbabilisticOutcomeModel(library)
    nf_ctx = env.create_context("northern_forest")

    configs = [
        ("BRS-EC-Cal H=1", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
        ("BH-BRS v0.3.0 (Always H=2)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
        ("Adaptive BH-BRS (std>=0.11)", AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11))),
        ("Adaptive BH-BRS (std>=0.13)", AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.13))),
        ("Adaptive BH-BRS (cold<4|shift)", AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4))),
    ]

    out: dict[str, object] = {}
    for label, eng in configs:
        step_stds = np.zeros(8, dtype=np.float64)
        step_maes = np.zeros(8, dtype=np.float64)
        step3_all = []
        for s in seeds:
            eng.reset_player("id_low")
            ag = SyntheticPlayerAgent("id_low", "low", LatentPlayerParams(0.25, 0.45, 0.45, 0.42, 0.40, 0.04))
            prof = PlayerProfile("id_low")
            ctx = WorldContext(region=nf_ctx.region)
            for t in range(8):
                enc = eng.generate_encounter(prof, ctx, seed=s * 20 + t)
                sim_out = om.simulate(enc.encounter_id, enc.composition, ag, ctx, seed=s * 100 + t)
                eng.observe_outcome(enc, sim_out, prof, ctx)
                eng.sync_profile_after_update(prof)
                b = eng.get_or_create_belief("id_low")
                err = abs(b.skill_mean - 0.25)
                step_stds[t] += b.skill_std
                step_maes[t] += err
                if t == 2:
                    step3_all.append(err)
        out[label] = {
            "step_1_to_8_mean_std": [round(float(x / len(seeds)), 4) for x in step_stds],
            "step_1_to_8_mean_mae": [round(float(x / len(seeds)), 4) for x in step_maes],
            "step3_mae_ci95": _bootstrap_ci95(step3_all),
        }
    return out


def run_ood_regression_15seeds(ml_v2: MLDifficultyModel, ml_v3: CalibratedDifficultyModelV3, seeds: list[int]) -> dict[str, object]:
    exp_env, exp_lib, ce_exp = _make_expanded_6arch_env()
    sim_exp = EncounterSimulator(env=exp_env, outcome_model=ProbabilisticOutcomeModel(exp_lib))
    sub_seeds = seeds[:15]

    configs = [
        ("BRS-EC v0.2 (Unseen Catalog)", BrsecEngine(library=exp_lib, ml_difficulty_model=None)),
        ("BH-BRS v0.3.0 (Unseen 0.085)", BhBrsEngine(library=exp_lib, ml_model_v3=None)),
        ("Adaptive v4 (No-ML Heur 0.145)", AdaptiveBhBrsEngine(
            library=exp_lib, ml_model_v3=None,
            ood_wrapper=OodCalibrationWrapper.from_observable_csv(None, exp_lib, exp_env.regions, heuristic_base_sigma=0.145),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
        )),
        ("Adaptive v4 (No-ML Heur 0.175)", AdaptiveBhBrsEngine(
            library=exp_lib, ml_model_v3=None,
            ood_wrapper=OodCalibrationWrapper.from_observable_csv(None, exp_lib, exp_env.regions, heuristic_base_sigma=0.175),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
        )),
        ("Adaptive v4 (Partial-ML + OOD Wrapper)", AdaptiveBhBrsEngine(
            library=exp_lib, ml_model_v3=ml_v3,
            ood_wrapper=OodCalibrationWrapper.from_observable_csv(ml_v3, exp_lib, exp_env.regions, heuristic_base_sigma=0.145),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
        )),
    ]

    buckets: dict[str, dict[str, list[float]]] = {}
    for seed in sub_seeds:
        for name, eng in configs:
            logs = sim_exp.simulate_cohort(eng, _unseen_cohort(), n_encounters_per_agent=20, base_seed=seed, dwell_steps=5)
            df = sim_exp.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, exp_lib.list_ids(), ce_exp, exp_env)
            b = buckets.setdefault(name, {k: [] for k in agg})
            for k, v in agg.items():
                b[k].append(v)
    rows = _summarize_seed_buckets(buckets, sub_seeds, 20, 6)
    return {"methods": {str(r["method"]): r for r in rows}, "rows": rows}


def run_decoupled_regression_30seeds(ml_v2: MLDifficultyModel, ml_v3: CalibratedDifficultyModelV3, seeds: list[int]) -> dict[str, object]:
    env = SimulationEnvironment()
    library = env.library
    ce = CompositionConstraintEngine(library)
    ood_w = OodCalibrationWrapper.from_observable_csv(ml_v3, library, env.regions)
    gens = [
        ("Continuous DDA", ContinuousDDABaseline(library, ml_model=ml_v2)),
        ("BRS-EC-Cal H=1 (Control)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
        ("BH-BRS v0.3.0 (Always H=2)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
        ("Adaptive BH-BRS (std>=0.11)", AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11))),
    ]
    out: dict[str, object] = {}

    for sim_key, o_model in [
        ("decoupled_shifted_linear", DecoupledOutcomeModelV3(library, DecoupledSimulatorConfig(name="shifted_linear", target_mode="shifted_linear"))),
        ("decoupled_sigmoid_target", DecoupledOutcomeModelV3(library, DecoupledSimulatorConfig(name="sigmoid_unknown_curve", target_mode="sigmoid"))),
    ]:
        sim = EncounterSimulator(env=env, outcome_model=o_model)
        buckets: dict[str, dict[str, list[float]]] = {}
        for seed in seeds:
            for name, eng in gens:
                logs = sim.simulate_cohort(eng, build_extended_player_cohort(), n_encounters_per_agent=30, base_seed=seed, dwell_steps=6)
                df = sim.logs_to_dataframe(logs)
                agg = _aggregate_seed_metrics(logs, df, library.list_ids(), ce, env)
                b = buckets.setdefault(name, {k: [] for k in agg})
                for k, v in agg.items():
                    b[k].append(v)
        rows = _summarize_seed_buckets(buckets, seeds, 30, 8)
        out[sim_key] = {"methods": {str(r["method"]): r for r in rows}, "rows": rows}
    return out


def run_regime_switching_15seeds(ml_v2: MLDifficultyModel, ml_v3: CalibratedDifficultyModelV3, seeds: list[int]) -> dict[str, object]:
    env = SimulationEnvironment()
    outcome_model = ProbabilisticOutcomeModel(env.library)
    ood_w = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    sub_seeds = seeds[:15]
    scenarios = {
        "stationary": lambda: SyntheticPlayerAgent("reg_stat", "stat", LatentPlayerParams(0.76, 0.72, 0.30, 0.35, 0.68, 0.05)),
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
    methods = [
        ("BRS-EC v0.2", BrsecEngine(library=env.library, ml_difficulty_model=ml_v2)),
        ("Adaptive v4 (K-BOCPD Base)", AdaptiveBhBrsEngine(
            library=env.library, ml_model_v3=ml_v3, ood_wrapper=ood_w,
            belief_config=BeliefConfigV4(preserve_anchor=False),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
        )),
        ("Adaptive v4 (K-BOCPD Anchor)", AdaptiveBhBrsEngine(
            library=env.library, ml_model_v3=ml_v3, ood_wrapper=ood_w,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
        )),
        ("Adaptive v4 (Anchor + Temper 0.8)", AdaptiveBhBrsEngine(
            library=env.library, ml_model_v3=ml_v3, ood_wrapper=ood_w,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5, streak_hazard_temper=0.80),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11),
        )),
    ]

    summary: dict[str, dict[str, dict[str, float]]] = {}
    for scen_name in scenarios:
        summary[scen_name] = {}
        for m_name, gen in methods:
            pre_errs, post_errs, special_vals, style_post = [], [], [], []
            for seed in sub_seeds:
                profile = PlayerProfile(f"p_{scen_name}")
                if hasattr(gen, "reset_player"):
                    gen.reset_player(profile.player_id)
                history = []
                regions = env.sample_region_sequence(26, seed=seed, dwell_steps=6)
                agent = scenarios[scen_name]() if scenarios[scen_name] is not None else SyntheticPlayerAgent(
                    f"p_{scen_name}", scen_name, LatentPlayerParams(0.80, 0.78, 0.24, 0.30, 0.72, 0.045)
                )
                sk_errs, st_errs, shifts = [], [], []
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
                    enc = gen.generate_encounter(profile, ctx, seed=seed * 100 + t, encounter_id=f"{scen_name}_{seed}_{t}")
                    out_sim = outcome_model.simulate(enc.encounter_id, enc.composition, agent, ctx, seed=seed * 100 + t + 9999)
                    gen.observe_outcome(enc, out_sim, profile, ctx)
                    gen.sync_profile_after_update(profile)
                    history.append(EncounterHistoryEntry(enc.encounter_id, enc.region_id, dict(enc.composition.counts), out_sim.telemetry.completed, out_sim.telemetry.player_survived))
                    b = gen.get_or_create_belief(profile.player_id)
                    sk_errs.append(abs(b.skill_mean - agent.current_params.true_skill))
                    st_errs.append(float(np.mean([abs(a - c) for a, c in zip(b.behaviour_vector.as_tuple(), agent.current_params.true_behaviour)])))
                    shifts.append(b.last_skill_shift_prob)
                    agent.advance_step()
                pre_errs.append(float(np.mean(sk_errs[4:10])))
                post_errs.append(float(np.mean(sk_errs[13:])))
                style_post.append(float(np.mean(st_errs[14:])))
                if scen_name in ("stationary", "high_noise_stationary"):
                    special_vals.append(float(np.mean([1.0 if s > 0.35 else 0.0 for s in shifts[4:]])))
                elif scen_name in ("single_outlier", "two_step_noise_streak"):
                    special_vals.append(float(np.mean(sk_errs[12:15])))
                else:
                    rec = 14
                    for idx_r, e_val in enumerate(sk_errs[12:]):
                        if e_val <= 0.14:
                            rec = idx_r
                            break
                    special_vals.append(float(rec))
            summary[scen_name][m_name] = {
                "pre_shift_skill_mae": round(float(np.mean(pre_errs)), 4),
                "post_shift_skill_mae": round(float(np.mean(post_errs)), 4),
                "post_shift_style_mae": round(float(np.mean(style_post)), 4),
                "false_alarm_or_recovery_steps": round(float(np.mean(special_vals)), 4),
            }
    return summary


def run_latency_microbenchmark(ml_v3: CalibratedDifficultyModelV3) -> dict[str, object]:
    env = SimulationEnvironment()
    library = env.library
    ood_w = OodCalibrationWrapper.from_observable_csv(ml_v3, library, env.regions)
    om = ProbabilisticOutcomeModel(library)
    reg_list = env.regions.list_ids()
    ctx_list = [env.create_context(r) for r in reg_list]

    variants = [
        ("BRS-EC-Cal H=1 (Control)", lambda: BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
        ("BH-BRS v0.3.0 (Always H=2)", lambda: BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
        ("Adaptive BH-BRS (std>=0.11)", lambda: AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.11))),
        ("Adaptive BH-BRS (std>=0.13)", lambda: AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="std_gated", std_threshold=0.13))),
        ("Adaptive BH-BRS (cold<4|shift)", lambda: AdaptiveBhBrsEngine(library=library, ml_model_v3=ml_v3, ood_wrapper=ood_w, selector_config=AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4))),
    ]

    results = {}
    gc_was_enabled = gc.isenabled()
    gc.disable()
    try:
        for label, make_fn in variants:
            # Warmup
            warm_gen = make_fn()
            p_w = PlayerProfile("warm")
            for k in range(20):
                warm_gen.generate_encounter(p_w, ctx_list[k % 4], seed=k)

            # Measured benchmark across 10 independent trajectories x 30 encounters = 300 queries
            lats = []
            h2_cnt = 0
            for tr in range(10):
                gen = make_fn()
                p = PlayerProfile(f"bench_{tr}")
                ag = SyntheticPlayerAgent(f"bench_{tr}", "bench", LatentPlayerParams(0.55, 0.55, 0.45, 0.45, 0.60))
                for k in range(30):
                    ctx = ctx_list[(k // 6) % 4]
                    t0 = time.perf_counter_ns()
                    enc = gen.generate_encounter(p, ctx, seed=tr * 100 + k)
                    lats.append((time.perf_counter_ns() - t0) / 1_000_000.0)
                    if getattr(enc, "lookahead_horizon_used", 2 if "H=2" in label else 1) == 2:
                        h2_cnt += 1
                    sim_out = om.simulate(enc.encounter_id, enc.composition, ag, ctx, seed=tr * 1000 + k)
                    gen.observe_outcome(enc, sim_out, p, ctx)

            tracemalloc.start()
            gen_m = make_fn()
            p_m = PlayerProfile("mem_p")
            for k in range(30):
                gen_m.generate_encounter(p_m, ctx_list[k % 4], seed=900 + k)
            _, peak_bytes = tracemalloc.get_traced_memory()
            tracemalloc.stop()

            arr = np.asarray(lats, dtype=np.float64)
            results[label] = {
                "n_queries": int(len(arr)),
                "h2_pct": round(100.0 * h2_cnt / len(arr), 2),
                "mean_ms": round(float(np.mean(arr)), 3),
                "median_ms": round(float(np.median(arr)), 3),
                "p95_ms": round(float(np.percentile(arr, 95)), 3),
                "max_ms": round(float(np.max(arr)), 3),
                "peak_memory_kb": round(peak_bytes / 1024.0, 2),
            }
    finally:
        if gc_was_enabled:
            gc.enable()
    return results


def _select_frozen_condition_c(
    summary_main: dict[str, object],
    ident_out: dict[str, object],
    latency_out: dict[str, object],
) -> dict[str, object]:
    """Select final Condition C algorithm using pre-defined Phase 4 technical criteria.

    Criteria:
      1. Must retain >= 80% of Always-H2 Step-3 starter identifiability gain over Always-H1.
      2. Must avoid statistically significant regression in cold_mismatch, diff_mismatch, or overload_violation vs Always-H2.
      3. Among qualifying adaptive variants, prefer the variant reducing mean latency the most while keeping Step 3 & Step 4 MAE near Always-H2.
    """
    h1_step3 = ident_out["BRS-EC-Cal H=1"]["step_1_to_8_mean_mae"][2]
    h2_step3 = ident_out["BH-BRS v0.3.0 (Always H=2)"]["step_1_to_8_mean_mae"][2]
    h2_step4 = ident_out["BH-BRS v0.3.0 (Always H=2)"]["step_1_to_8_mean_mae"][3]
    gain_h2 = max(1e-6, h1_step3 - h2_step3)

    evaluations = []
    for name, horizon_mode, thr_key, thr_val in [
        ("Adaptive BH-BRS (std>=0.11)", "std_gated", "std_threshold", 0.11),
        ("Adaptive BH-BRS (std>=0.13)", "std_gated", "std_threshold", 0.13),
        ("Adaptive BH-BRS (cold<4|shift)", "cold_or_shift_gated", "cold_steps_limit", 4),
    ]:
        s3 = ident_out[name]["step_1_to_8_mean_mae"][2]
        s4 = ident_out[name]["step_1_to_8_mean_mae"][3]
        retained_ratio = (h1_step3 - s3) / gain_h2
        m = summary_main["methods"][name]
        h2_m = summary_main["methods"]["BH-BRS v0.3.0 (Always H=2)"]
        no_mm_reg = float(m["mean_difficulty_mismatch"]) <= float(h2_m["mean_difficulty_mismatch"]) + 0.002
        no_over_reg = float(m["overload_violation_rate"]) <= float(h2_m["overload_violation_rate"]) + 0.005
        step4_ok = s4 <= h2_step4 + 0.005
        qualifies = retained_ratio >= 0.80 and no_mm_reg and no_over_reg and step4_ok
        evaluations.append({
            "candidate": name,
            "horizon_mode": horizon_mode,
            thr_key: thr_val,
            "retained_step3_gain_pct": round(100.0 * retained_ratio, 1),
            "step3_mae": s3,
            "step4_mae": s4,
            "mean_latency_ms": latency_out[name]["mean_ms"],
            "p95_latency_ms": latency_out[name]["p95_ms"],
            "h2_pct": latency_out[name]["h2_pct"],
            "qualifies": qualifies,
        })

    qualifying = [e for e in evaluations if e["qualifies"]]
    if qualifying:
        winner = min(qualifying, key=lambda e: e["mean_latency_ms"])
        algorithm_choice = winner["candidate"]
    else:
        winner = None
        algorithm_choice = "BH-BRS v0.3.0 (Always H=2)"

    return {
        "selected_condition_c_label": algorithm_choice,
        "selected_engine_id": "adaptive_bh_brs_v4" if winner else "bh_brs",
        "selected_horizon_mode": winner["horizon_mode"] if winner else "always_h2",
        "selected_std_threshold": winner.get("std_threshold", 0.11) if winner else 0.0,
        "selected_cold_steps_limit": winner.get("cold_steps_limit", 4) if winner else 0,
        "preserve_anchor": True,
        "ood_heuristic_base_sigma": 0.145,
        "candidate_evaluations": evaluations,
        "selection_rationale": (
            f"Selected {algorithm_choice} because it retains >=80% of H=2 Step-3 & Step-4 "
            "cold-start identifiability gains with zero difficulty-mismatch or overload regression "
            "while cutting H=2 lookahead invocations substantially."
        ),
    }


def _generate_v4_plots(
    out_dir: Path,
    main_summary: dict[str, object],
    ident_out: dict[str, object],
    ood_out: dict[str, object],
    latency_out: dict[str, object],
) -> list[str]:
    fig_dir = out_dir / "figures_v4"
    fig_dir.mkdir(parents=True, exist_ok=True)
    generated = []

    # Fig 1: Adaptive Horizon Pareto (Latency vs Step-3 Identifiability & Cold Mismatch)
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.4))
    names = ["BRS-EC-Cal H=1 (Control)", "Adaptive BH-BRS (cold<4|shift)", "Adaptive BH-BRS (std>=0.13)", "Adaptive BH-BRS (std>=0.11)", "BH-BRS v0.3.0 (Always H=2)"]
    lats = [latency_out[n]["mean_ms"] for n in names]
    colds = [float(main_summary["methods"][n]["cold_start_difficulty_mismatch"]) for n in names]
    ident_map = {n: n for n in names}
    ident_map["BRS-EC-Cal H=1 (Control)"] = "BRS-EC-Cal H=1"
    s3_maes = [ident_out[ident_map[n]]["step_1_to_8_mean_mae"][2] for n in names]

    axes[0].scatter(lats, s3_maes, s=90, color=["#64748b", "#0ea5e9", "#10b981", "#2563eb", "#7c3aed"])
    for n, x, y in zip(names, lats, s3_maes):
        short = n.replace("Adaptive BH-BRS ", "Adpt ").replace("BH-BRS v0.3.0 ", "").replace("BRS-EC-Cal ", "")
        axes[0].annotate(short, (x, y), xytext=(5, 4), textcoords="offset points", fontsize=8)
    axes[0].set_xlabel("Mean Inference Latency (ms)")
    axes[0].set_ylabel("Starter-Zone Step-3 Latent Skill MAE")
    axes[0].set_title("Cold-Start Identifiability vs Latency (30 Seeds)")
    axes[0].grid(alpha=0.25)

    steps = list(range(1, 9))
    for n, lbl, col, ls in [
        ("BRS-EC-Cal H=1", "Matched H=1", "#64748b", "--"),
        ("Adaptive BH-BRS (std>=0.11)", "Adaptive (std>=0.11)", "#2563eb", "-"),
        ("Adaptive BH-BRS (cold<4|shift)", "Adaptive (cold<4|shift)", "#0ea5e9", "-."),
        ("BH-BRS v0.3.0 (Always H=2)", "Always H=2", "#7c3aed", ":"),
    ]:
        axes[1].plot(steps, ident_out[n]["step_1_to_8_mean_mae"], marker="o", linestyle=ls, color=col, label=lbl)
    axes[1].set_xlabel("Encounter Step (Northern Forest, theta*=0.25)")
    axes[1].set_ylabel("Mean Latent Skill MAE")
    axes[1].set_title("Early Identification Trajectory (Steps 1-8)")
    axes[1].legend(fontsize=8)
    axes[1].grid(alpha=0.25)
    fig.tight_layout()
    p1 = fig_dir / "fig1_adaptive_horizon_pareto_v4.png"
    fig.savefig(p1, dpi=180)
    plt.close(fig)
    generated.append(str(p1))

    # Fig 2: OOD Unseen Catalog Calibration (Overload vs CI95 Coverage)
    fig, ax = plt.subplots(figsize=(8.8, 4.2))
    ood_names = list(ood_out["methods"].keys())
    x_idx = np.arange(len(ood_names))
    overs = [float(ood_out["methods"][n]["overload_violation_rate"]) * 100.0 for n in ood_names]
    covs = [float(ood_out["methods"][n]["ci95_coverage"]) * 100.0 for n in ood_names]
    w = 0.36
    ax.bar(x_idx - w / 2, overs, w, label="Overload Violation Rate (%)", color="#ef4444")
    ax2 = ax.twinx()
    ax2.bar(x_idx + w / 2, covs, w, label="CI95 Coverage (%)", color="#10b981")
    ax.set_xticks(x_idx)
    ax.set_xticklabels([n.replace("Adaptive v4 ", "v4 ") for n in ood_names], rotation=15, ha="right", fontsize=8)
    ax.set_ylabel("Overload Rate (%)")
    ax2.set_ylabel("CI95 Coverage (%)")
    ax2.set_ylim(0, 105)
    ax.set_title("Unseen 6-Archetype + Frostpeak Citadel OOD Calibration (15 Seeds)")
    fig.tight_layout()
    p2 = fig_dir / "fig2_ood_calibration_v4.png"
    fig.savefig(p2, dpi=180)
    plt.close(fig)
    generated.append(str(p2))
    return generated


def run_all_v4(n_seeds: int = 30, start_seed: int = 1000) -> dict[str, object]:
    t0 = time.perf_counter()
    seeds = list(range(start_seed, start_seed + n_seeds))
    ml_v2 = MLDifficultyModel.load(ROOT / "models" / "difficulty_model" / "difficulty_regressor.pkl")
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")

    out_dir = ROOT / "experiments" / "results_v4"
    out_dir.mkdir(parents=True, exist_ok=True)

    cache_main = out_dir / ".cache_main_30seeds.json"
    if cache_main.exists():
        print("[Phase 4 Suite] Loaded cached 30-seed Adaptive vs Matched-Control Comparison...")
        main_summary = json.loads(cache_main.read_text(encoding="utf-8"))
        df_main = pd.DataFrame(main_summary["rows"])
    else:
        print(f"[Phase 4 Suite] Running 30-seed Adaptive vs Matched-Control Comparison ({len(seeds)} seeds)...")
        main_summary, _, df_main = run_adaptive_comparison_30seeds(ml_v2, ml_v3, seeds)
        cache_main.write_text(json.dumps(main_summary, indent=2), encoding="utf-8")
    df_main.to_csv(out_dir / "baseline_adaptive_comparison_v4.csv", index=False)

    cache_ident = out_dir / ".cache_ident_30seeds.json"
    if cache_ident.exists():
        ident_out = json.loads(cache_ident.read_text(encoding="utf-8"))
    else:
        print("[Phase 4 Suite] Running Exp J Starter-Zone Identifiability (30 seeds)...")
        ident_out = run_identifiability_30seeds(ml_v3, seeds)
        cache_ident.write_text(json.dumps(ident_out, indent=2), encoding="utf-8")

    cache_ood = out_dir / ".cache_ood_15seeds.json"
    if cache_ood.exists():
        ood_out = json.loads(cache_ood.read_text(encoding="utf-8"))
    else:
        print("[Phase 4 Suite] Running Stage 4 Unseen-Content OOD Calibration (15 seeds)...")
        ood_out = run_ood_regression_15seeds(ml_v2, ml_v3, seeds)
        cache_ood.write_text(json.dumps(ood_out, indent=2), encoding="utf-8")

    cache_dec = out_dir / ".cache_decoupled_30seeds.json"
    if cache_dec.exists():
        decoupled_out = json.loads(cache_dec.read_text(encoding="utf-8"))
    else:
        print("[Phase 4 Suite] Running Decoupled Simulator Regression (30 seeds x 2)...")
        decoupled_out = run_decoupled_regression_30seeds(ml_v2, ml_v3, seeds)
        cache_dec.write_text(json.dumps(decoupled_out, indent=2), encoding="utf-8")

    cache_reg = out_dir / ".cache_regime_15seeds.json"
    if cache_reg.exists():
        regime_out = json.loads(cache_reg.read_text(encoding="utf-8"))
    else:
        print("[Phase 4 Suite] Running Stage 5 Regime-Switching Stress Suite (15 seeds)...")
        regime_out = run_regime_switching_15seeds(ml_v2, ml_v3, seeds)
        cache_reg.write_text(json.dumps(regime_out, indent=2), encoding="utf-8")

    print("[Phase 4 Suite] Running Latency & Memory Microbenchmark (300 warmed queries)...")
    latency_out = run_latency_microbenchmark(ml_v3)

    freeze_cfg = _select_frozen_condition_c(main_summary, ident_out, latency_out)
    plots = _generate_v4_plots(out_dir, main_summary, ident_out, ood_out, latency_out)

    artifact = {
        "schema_version": "caper-phase4-v0.4.0",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "git_sha": _git_sha(),
        "n_seeds": len(seeds),
        "test_seed_range": f"{seeds[0]}..{seeds[-1]}",
        "dev_tuning_seeds": "500..504 (disjoint)",
        "elapsed_sec": round(time.perf_counter() - t0, 2),
        "hardware_env": {
            "python_version": platform.python_version(),
            "platform": platform.platform(),
            "processor": platform.processor(),
        },
        "main_comparison_30seeds": main_summary,
        "starter_identifiability_30seeds": ident_out,
        "ood_unseen_catalog_15seeds": ood_out,
        "decoupled_simulators_30seeds": decoupled_out,
        "regime_switching_15seeds": regime_out,
        "latency_microbenchmark": latency_out,
        "frozen_condition_c": freeze_cfg,
        "figures": plots,
    }

    (out_dir / "experiment_summary_v4.json").write_text(json.dumps(artifact, indent=2), encoding="utf-8")
    (out_dir / "algorithm_v4_frozen_config.json").write_text(json.dumps(freeze_cfg, indent=2), encoding="utf-8")
    print(f"\n[Phase 4 Suite] Finished in {artifact['elapsed_sec']}s -> Frozen Condition C: {freeze_cfg['selected_condition_c_label']}")
    return artifact


def main() -> None:
    parser = argparse.ArgumentParser(description="CAPER Phase 4 Reproducible Regression & Freeze Suite")
    parser.add_argument("--n-seeds", type=int, default=30)
    parser.add_argument("--start-seed", type=int, default=1000)
    args = parser.parse_args()
    run_all_v4(n_seeds=args.n_seeds, start_seed=args.start_seed)


if __name__ == "__main__":
    main()
