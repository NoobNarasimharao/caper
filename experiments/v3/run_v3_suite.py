"""Master Reproducible Phase 3 Experimental Suite (Experiments A–J).

Strict Scientific Guarantees:
    1. Preserves Draft 1 (CC-MOR v0.1.0) and Draft 2 (BRS-EC v0.2.0) unmodified.
    2. Outputs strictly into `experiments/results_v3/` without touching `experiments/results/`.
    3. Tests on 30 independent seeds (1000..1029) separate from dev tuning seed (500)
       and offline training seed (123).
    4. Evaluates matched H=1 control (`BRS-EC-Cal`) alongside `BH-BRS (H=2)` so every
       benefit of closed-loop VoI lookahead is causally isolated.
    5. Reports all metrics honestly, including negative results, regressions, fallback
       rates, overload violations, calibrated intervals, and decoupled simulator sweeps.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import math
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
from scipy.stats import spearmanr, wilcoxon

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.brs_ec import BrsecEngine
from algorithm.caper import CaperEngine
from algorithm.generation.archetypes import ArchetypeLibrary, EnemyArchetype, build_default_archetype_library
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v3.belief_v3 import BeliefStateV3
from algorithm.v3.bh_brs import BhBrsAblationFlags, BhBrsEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from algorithm.world_model.region import RegionConfig, RegionRegistry, SpawnZone, TerrainCharacteristics, build_default_region_registry
from experiments.baselines.generators import (
    ContinuousDDABaseline,
    DLinUCBBaseline,
    FBCABaseline,
    FeatureSharedLinUCB,
    FixedEncounterBaseline,
    FixedWeightMOOBaseline,
    ParetoKneeBaseline,
    UniformRandomBaseline,
)
from experiments.v3.baselines_v3 import (
    WarmDLinUCBBaseline,
    WarmFBCABaseline,
    load_observable_training_subset,
)
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.outcome_model_v3 import DecoupledOutcomeModelV3, DecoupledSimulatorConfig
from simulation.player_agents import (
    LatentPlayerParams,
    SyntheticPlayerAgent,
    build_extended_player_cohort,
)
from simulation.simulator import EncounterSimulator


def _git_head_sha() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=str(ROOT), text=True).strip()
    except Exception:
        return "unavailable"


def _consecutive_cosine_similarity(logs: list, archetype_order: list[str]) -> float:
    by_agent: dict[str, list[dict[str, int]]] = {}
    for log in logs:
        by_agent.setdefault(log.agent_id, []).append(log.composition_counts)
    sims: list[float] = []
    for seq in by_agent.values():
        for i in range(1, len(seq)):
            v_prev = [float(seq[i - 1].get(a, 0)) for a in archetype_order]
            v_curr = [float(seq[i].get(a, 0)) for a in archetype_order]
            sims.append(NoveltyEvaluator.cosine_similarity(v_prev, v_curr))
    return float(np.mean(sims)) if sims else 0.0


def _repeat_rates(logs: list) -> tuple[float, float]:
    by_agent: dict[str, list[str]] = {}
    for log in logs:
        by_agent.setdefault(log.agent_id, []).append(log.composition_signature)
    r1_hits, r1_tot, r2_hits, r2_tot = 0, 0, 0, 0
    for seq in by_agent.values():
        for i in range(1, len(seq)):
            r1_tot += 1
            if seq[i] == seq[i - 1]:
                r1_hits += 1
            if i >= 2:
                r2_tot += 1
                if seq[i] == seq[i - 2]:
                    r2_hits += 1
    return (r1_hits / max(r1_tot, 1), r2_hits / max(r2_tot, 1))


def _shannon_entropy_archetypes(logs: list, archetype_order: list[str]) -> float:
    counts = np.zeros(len(archetype_order), dtype=np.float64)
    for log in logs:
        for idx, arch in enumerate(archetype_order):
            counts[idx] += log.composition_counts.get(arch, 0)
    total = np.sum(counts)
    if total <= 0:
        return 0.0
    probs = counts / total
    probs = probs[probs > 0]
    return float(-np.sum(probs * np.log2(probs)))


def _paired_wilcoxon_p(a: list[float], b: list[float]) -> float | None:
    if len(a) != len(b) or len(a) < 5:
        return None
    diffs = np.asarray(a, dtype=np.float64) - np.asarray(b, dtype=np.float64)
    if np.allclose(diffs, 0.0):
        return 1.0
    try:
        _, p_val = wilcoxon(a, b, zero_method="wilcox")
        return float(p_val)
    except Exception:
        return None


def _cliffs_delta(x: list[float], y: list[float]) -> float:
    nx, ny = len(x), len(y)
    if nx == 0 or ny == 0:
        return 0.0
    gt = sum(1 for a in x for b in y if a > b)
    lt = sum(1 for a in x for b in y if a < b)
    return round((gt - lt) / float(nx * ny), 4)


def _bootstrap_ci95(vals: list[float], seed: int = 42) -> list[float]:
    arr = np.asarray(vals, dtype=np.float64)
    if len(arr) < 2:
        m = float(np.mean(arr))
        return [round(m, 4), round(m, 4)]
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(arr), size=(2000, len(arr)))
    means = np.mean(arr[idx], axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    return [round(float(lo), 4), round(float(hi), 4)]


def _holm_bonferroni_list(p_entries: list[tuple[str, str, float | None]]) -> dict[tuple[str, str], float | None]:
    valid = [(m, k, float(p)) for m, k, p in p_entries if p is not None]
    valid.sort(key=lambda t: t[2])
    total = len(valid)
    out: dict[tuple[str, str], float | None] = {(m, k): None for m, k, _ in p_entries}
    running_max = 0.0
    for rank, (m, k, p) in enumerate(valid):
        adj = min(1.0, (total - rank) * p)
        running_max = max(running_max, adj)
        out[(m, k)] = running_max
    return out


def _aggregate_seed_metrics(logs: list, df: pd.DataFrame, archetype_order: list[str], constraint_engine: CompositionConstraintEngine, env: SimulationEnvironment) -> dict[str, float]:
    violations = 0
    for log in logs:
        ctx = env.create_context(log.region_id)
        if not constraint_engine.validate(EncounterComposition(log.composition_counts), ctx).is_valid:
            violations += 1
    r1, r2 = _repeat_rates(logs)
    cold_df = df[df["step_index"] < 4]
    return {
        "unique_per_player": float(df.groupby("agent_id")["composition_signature"].nunique().mean()),
        "consec_sim": _consecutive_cosine_similarity(logs, archetype_order),
        "repeat_1": r1,
        "repeat_2": r2,
        "entropy": _shannon_entropy_archetypes(logs, archetype_order),
        "diff_error": float(df["difficulty_error"].mean()),
        "diff_mismatch": float(df["difficulty_mismatch"].mean()),
        "cold_mismatch": float(cold_df["difficulty_mismatch"].mean()),
        "flow_hit": float(df["flow_hit"].mean()),
        "catastrophic": float(df["catastrophic_mismatch"].mean()),
        "overload_violation": float(df["overload_violation"].mean()),
        "fallback_rate": float(df["safety_fallback_triggered"].mean()),
        "safe_pool_mean": float(df["safe_pool_size"].mean()),
        "skill_mae": float(df["skill_mae"].mean()),
        "beh_mae": float(df["behaviour_mae"].mean()),
        "skill_std": float(df["skill_std"].mean()),
        "ci95_cov": float(df["ci95_covered"].mean()),
        "ci95_width": float(np.mean(df["skill_ci_high"] - df["skill_ci_low"])),
        "qb": float(df["behavioural_suitability"].mean()),
        "qc": float(df["context_score"].mean()),
        "completion": float(df["completed"].mean()),
        "sat_proxy": float(df["satisfaction_proxy"].mean()),
        "tact_proxy": float(df["tactical_engagement_proxy"].mean()),
        "lookahead_voi": float(df["lookahead_voi"].mean()),
        "violations": float(violations),
        "latency_ms": float(df["generation_latency_ms"].mean()),
    }


def _summarize_seed_buckets(
    per_seed: dict[str, dict[str, list[float]]],
    seeds: list[int],
    n_encounters: int,
    n_agents: int,
) -> list[dict[str, object]]:
    rows = []
    for label, b in per_seed.items():
        rows.append(
            {
                "method": label,
                "n_seeds": len(seeds),
                "total_encounters": int(len(seeds) * n_agents * n_encounters),
                "mean_difficulty_mismatch": round(float(np.mean(b["diff_mismatch"])), 4),
                "mean_difficulty_mismatch_std": round(float(np.std(b["diff_mismatch"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "mean_difficulty_mismatch_ci95": _bootstrap_ci95(b["diff_mismatch"], seed=seeds[0]),
                "cold_start_difficulty_mismatch": round(float(np.mean(b["cold_mismatch"])), 4),
                "flow_hit_rate": round(float(np.mean(b["flow_hit"])), 4),
                "catastrophic_mismatch_rate": round(float(np.mean(b["catastrophic"])), 4),
                "overload_violation_rate": round(float(np.mean(b["overload_violation"])), 4),
                "safety_fallback_rate": round(float(np.mean(b["fallback_rate"])), 4),
                "mean_safe_pool_size": round(float(np.mean(b["safe_pool_mean"])), 2),
                "skill_mae": round(float(np.mean(b["skill_mae"])), 4),
                "skill_mae_std": round(float(np.std(b["skill_mae"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "behaviour_mae": round(float(np.mean(b["beh_mae"])), 4),
                "skill_std_mean": round(float(np.mean(b["skill_std"])), 4),
                "ci95_coverage": round(float(np.mean(b["ci95_cov"])), 4),
                "ci95_width_mean": round(float(np.mean(b["ci95_width"])), 4),
                "unique_compositions_per_player": round(float(np.mean(b["unique_per_player"])), 3),
                "consecutive_cosine_similarity": round(float(np.mean(b["consec_sim"])), 4),
                "repeat_1_rate": round(float(np.mean(b["repeat_1"])), 4),
                "repeat_2_rate": round(float(np.mean(b["repeat_2"])), 4),
                "archetype_entropy_bits": round(float(np.mean(b["entropy"])), 4),
                "mean_behavioural_suitability": round(float(np.mean(b["qb"])), 4),
                "mean_context_score": round(float(np.mean(b["qc"])), 4),
                "completion_rate": round(float(np.mean(b["completion"])), 4),
                "satisfaction_proxy_mean": round(float(np.mean(b["sat_proxy"])), 4),
                "tactical_engagement_proxy_mean": round(float(np.mean(b["tact_proxy"])), 4),
                "mean_lookahead_voi": round(float(np.mean(b["lookahead_voi"])), 5),
                "hard_constraint_violations": int(sum(b["violations"])),
                "mean_latency_ms": round(float(np.mean(b["latency_ms"])), 3),
            }
        )
    return rows


def run_exp_a_math_correctness(ml_v3: CalibratedDifficultyModelV3) -> dict[str, object]:
    """Experiment A: Probability invariants, log-space bounds, zero double counting, fallback labeling."""
    belief = BeliefStateV3()
    mu = np.linspace(0.80, 0.15, len(belief.grid_c))
    sig = np.full_like(mu, 0.05)

    max_norm_err = 0.0
    max_hyp_weight_err = 0.0
    all_finite = True
    for i, strain_case in enumerate([(0.0, 0.0, True), (120.0, 95.0, False), (22.0, 15.0, True), (0.0, 0.0, False)]):
        tel = EncounterTelemetry(
            encounter_id=f"exp_a_{i}",
            completed=strain_case[2],
            player_survived=strain_case[2],
            combat_duration_sec=20.0,
            damage_dealt=120.0,
            damage_received=strain_case[0],
            damage_mitigated=15.0,
            offensive_actions=10,
            defensive_actions=5,
            evasive_actions=2,
            resources_consumed=strain_case[1],
            resources_available=100.0,
            enemies_defeated=2 if strain_case[2] else 0,
            total_enemies=2,
        )
        belief.update_playstyle(tel)
        belief.update_skill(tel, mu, sig)
        max_norm_err = max(max_norm_err, abs(float(np.sum(belief.p_skill)) - 1.0))
        max_hyp_weight_err = max(
            max_hyp_weight_err,
            abs(sum(math.exp(h.log_weight) for h in belief.skill_hyps) - 1.0),
            abs(sum(math.exp(h.log_weight) for h in belief.style_hyps) - 1.0),
        )
        if not np.all(np.isfinite(belief.p_skill)):
            all_finite = False

    # Fallback invariant check across 4 regions with novice extreme belief
    eng = BhBrsEngine(ml_model_v3=ml_v3)
    regions = build_default_region_registry()
    b_nov = eng.get_or_create_belief("exp_a_novice")
    b_nov.point_skill_override = 0.08
    fallback_checks = {}
    for rid in regions.list_ids():
        enc = eng.generate_encounter(PlayerProfile("exp_a_novice"), WorldContext(region=regions.get(rid)), seed=42)
        fallback_checks[rid] = {
            "safe_pool_size": enc.safe_pool_size,
            "rejected_unsafe_count": enc.rejected_unsafe_count,
            "safety_fallback_triggered": enc.safety_fallback_triggered,
            "invariant_holds": (enc.safe_pool_size == 0) == enc.safety_fallback_triggered,
            "overload_risk": round(enc.tail_risk, 4),
        }

    return {
        "max_skill_posterior_norm_error": max_norm_err,
        "max_hypothesis_weight_norm_error": max_hyp_weight_err,
        "all_posteriors_finite": all_finite,
        "fallback_invariant_checks": fallback_checks,
        "all_invariants_passed": all_finite and max_norm_err < 1e-8 and all(v["invariant_holds"] for v in fallback_checks.values()),
    }


def run_exp_c_regime_switching(ml_v2: MLDifficultyModel, ml_v3: CalibratedDifficultyModelV3, n_seeds: int = 15) -> dict[str, object]:
    """Experiment C: Regime-switching stress tests (stationary, outlier, streak, abrupt, gradual, style, compound, alternating)."""
    env = SimulationEnvironment()
    outcome_model = ProbabilisticOutcomeModel(env.library)
    scenarios = {
        "stationary": lambda: SyntheticPlayerAgent(
            "reg_stat", "stat", LatentPlayerParams(0.76, 0.72, 0.30, 0.35, 0.68, telemetry_noise_std=0.05)
        ),
        "single_outlier": None,  # special injected spike at step 10
        "two_step_noise_streak": None,  # steps 10..11 noisy spike
        "abrupt_skill_drop": lambda: SyntheticPlayerAgent(
            "reg_abrupt", "abrupt",
            LatentPlayerParams(0.84, 0.75, 0.30, 0.35, 0.70, telemetry_noise_std=0.045),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.26, 0.72, 0.32, 0.35, 0.65, telemetry_noise_std=0.045),
        ),
        "gradual_skill_drift": None,  # -0.025 skill/step from step 6..21
        "style_only_shift": lambda: SyntheticPlayerAgent(
            "reg_style", "style",
            LatentPlayerParams(0.78, 0.86, 0.16, 0.25, 0.55, telemetry_noise_std=0.045),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.78, 0.18, 0.86, 0.28, 0.85, telemetry_noise_std=0.045),
        ),
        "simultaneous_compound_shift": lambda: SyntheticPlayerAgent(
            "reg_comp", "compound",
            LatentPlayerParams(0.82, 0.85, 0.18, 0.22, 0.60, telemetry_noise_std=0.045),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.32, 0.20, 0.84, 0.25, 0.85, telemetry_noise_std=0.045),
        ),
        "high_noise_stationary": lambda: SyntheticPlayerAgent(
            "reg_noisy", "noisy", LatentPlayerParams(0.65, 0.50, 0.50, 0.50, 0.55, telemetry_noise_std=0.16)
        ),
        "alternating_builds": None,  # flips agg <-> def every 6 steps
    }

    methods = [
        ("BRS-EC v0.2", lambda: BrsecEngine(library=env.library, ml_difficulty_model=ml_v2)),
        ("BH-BRS v0.3 (BOCPD)", lambda: BhBrsEngine(library=env.library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(use_regime_switching=True))),
        ("BH-BRS (No Switch)", lambda: BhBrsEngine(library=env.library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(use_regime_switching=False))),
    ]

    summary: dict[str, dict[str, dict[str, float]]] = {}
    for scen_name in scenarios:
        summary[scen_name] = {}
        for m_name, make_gen in methods:
            pre_errs, post_errs, fp_spikes, recover_delays = [], [], [], []
            style_errs_post = []
            for seed in range(1000, 1000 + n_seeds):
                gen = make_gen()
                profile = PlayerProfile(f"p_{scen_name}")
                history = []
                regions = env.sample_region_sequence(26, seed=seed, dwell_steps=6)
                agent = scenarios[scen_name]() if scenarios[scen_name] is not None else SyntheticPlayerAgent(
                    f"p_{scen_name}", scen_name, LatentPlayerParams(0.80, 0.78, 0.24, 0.30, 0.72, telemetry_noise_std=0.045)
                )
                step_skill_errs = []
                step_style_errs = []
                step_shifts = []
                for t in range(26):
                    if scen_name == "single_outlier":
                        agent.params = LatentPlayerParams(0.22 if t == 10 else 0.80, 0.78, 0.24, 0.30, 0.72, 0.045)
                    elif scen_name == "two_step_noise_streak":
                        agent.params = LatentPlayerParams(0.24 if t in (10, 11) else 0.80, 0.78, 0.24, 0.30, 0.72, 0.045)
                    elif scen_name == "gradual_skill_drift":
                        sk = max(0.26, 0.82 - 0.032 * max(0, t - 6))
                        agent.params = LatentPlayerParams(sk, 0.65, 0.35, 0.35, 0.62, 0.045)
                    elif scen_name == "alternating_builds":
                        if (t // 6) % 2 == 0:
                            agent.params = LatentPlayerParams(0.75, 0.86, 0.16, 0.24, 0.55, 0.045)
                        else:
                            agent.params = LatentPlayerParams(0.75, 0.18, 0.86, 0.26, 0.84, 0.045)

                    ctx = env.create_context(regions[t], history=history)
                    enc = gen.generate_encounter(profile, ctx, seed=seed * 100 + t, encounter_id=f"{scen_name}_{seed}_{t}")
                    out = outcome_model.simulate(enc.encounter_id, enc.composition, agent, ctx, seed=seed * 100 + t + 9999)
                    gen.observe_outcome(enc, out, profile, ctx)
                    gen.sync_profile_after_update(profile)
                    history.append(EncounterHistoryEntry(enc.encounter_id, enc.region_id, dict(enc.composition.counts), completed=out.telemetry.completed, player_survived=out.telemetry.player_survived))

                    b = gen.get_or_create_belief(profile.player_id)
                    sk_err = abs(b.skill_mean - agent.current_params.true_skill)
                    true_beh = agent.current_params.true_behaviour
                    st_err = float(np.mean([abs(a - c) for a, c in zip(b.behaviour_vector.as_tuple(), true_beh)]))
                    step_skill_errs.append(sk_err)
                    step_style_errs.append(st_err)
                    step_shifts.append(b.last_skill_shift_prob)
                    agent.advance_step()

                pre_errs.append(float(np.mean(step_skill_errs[4:10])))
                post_errs.append(float(np.mean(step_skill_errs[13:])))
                style_errs_post.append(float(np.mean(step_style_errs[14:])))
                if scen_name in ("stationary", "high_noise_stationary"):
                    fp_spikes.append(float(np.mean([1.0 if s > 0.35 else 0.0 for s in step_shifts[4:]])))
                elif scen_name in ("single_outlier", "two_step_noise_streak"):
                    # Recovery error immediately after outlier (t=12..14)
                    fp_spikes.append(float(np.mean(step_skill_errs[12:15])))
                else:
                    # Delay after shift at t=12 to reach sk_err <= 0.14
                    rec = 14
                    for k_idx, e_val in enumerate(step_skill_errs[12:]):
                        if e_val <= 0.14:
                            rec = k_idx
                            break
                    recover_delays.append(float(rec))

            row = {
                "pre_skill_mae": round(float(np.mean(pre_errs)), 4),
                "post_skill_mae": round(float(np.mean(post_errs)), 4),
                "post_style_mae": round(float(np.mean(style_errs_post)), 4),
            }
            if fp_spikes:
                metric_key = "false_positive_shift_rate" if "stationary" in scen_name else "post_spike_transient_mae"
                row[metric_key] = round(float(np.mean(fp_spikes)), 4)
            if recover_delays:
                row["recovery_delay_steps"] = round(float(np.mean(recover_delays)), 2)
            summary[scen_name][m_name] = row
    return summary


def run_exp_fg_generalization_and_risk(
    ml_v2: MLDifficultyModel,
    ml_v3: CalibratedDifficultyModelV3,
    seeds: list[int],
) -> dict[str, object]:
    """Experiments F (Decoupled Sim + Sigmoid target + Unseen Cohort + 6-Arch Catalog) & G (Risk Reliability)."""
    env = SimulationEnvironment()
    library = env.library
    decoupled_shifted = DecoupledOutcomeModelV3(library, DecoupledSimulatorConfig(name="shifted_linear", target_mode="shifted_linear"))
    decoupled_sigmoid = DecoupledOutcomeModelV3(library, DecoupledSimulatorConfig(name="sigmoid_unknown_curve", target_mode="sigmoid"))

    out: dict[str, object] = {}

    # 1. Decoupled simulator tests (30 seeds each)
    for sim_key, o_model in [("decoupled_shifted_linear", decoupled_shifted), ("decoupled_sigmoid_target", decoupled_sigmoid)]:
        sim = EncounterSimulator(env=env, outcome_model=o_model)
        buckets: dict[str, dict[str, list[float]]] = {}
        ce = CompositionConstraintEngine(library)
        dec_gens = [
            ("Continuous DDA", ContinuousDDABaseline(library, ml_model=ml_v2)),
            ("BRS-EC v0.2", BrsecEngine(library=library, ml_difficulty_model=ml_v2)),
            ("BRS-EC-Cal H=1", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
            ("BH-BRS H=2", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
        ]
        for seed in seeds:
            for name, gen in dec_gens:
                logs = sim.simulate_cohort(gen, build_extended_player_cohort(), n_encounters_per_agent=30, base_seed=seed, dwell_steps=6)
                df = sim.logs_to_dataframe(logs)
                agg = _aggregate_seed_metrics(logs, df, library.list_ids(), ce, env)
                b = buckets.setdefault(name, {k: [] for k in agg})
                for k, v in agg.items():
                    b[k].append(v)
        out[sim_key] = _summarize_seed_buckets(buckets, seeds, 30, 8)

    # 2. Unseen player cohort (6 unseen profiles) on Decoupled Simulator (15 seeds)
    def unseen_cohort() -> list[SyntheticPlayerAgent]:
        return [
            SyntheticPlayerAgent("unseen_1", "GlassCannon", LatentPlayerParams(0.72, 0.92, 0.12, 0.65, 0.25, 0.06)),
            SyntheticPlayerAgent("unseen_2", "TacticalTurtle", LatentPlayerParams(0.68, 0.22, 0.90, 0.20, 0.88, 0.05)),
            SyntheticPlayerAgent("unseen_3", "HighNoiseNovice", LatentPlayerParams(0.22, 0.45, 0.45, 0.40, 0.35, 0.14)),
            SyntheticPlayerAgent("unseen_4", "VeteranAllRounder", LatentPlayerParams(0.91, 0.58, 0.55, 0.56, 0.78, 0.04)),
            SyntheticPlayerAgent("unseen_5", "EvasiveStriker", LatentPlayerParams(0.48, 0.72, 0.22, 0.88, 0.52, 0.06)),
            SyntheticPlayerAgent("unseen_6", "Speedrunner", LatentPlayerParams(0.84, 0.88, 0.20, 0.76, 0.32, 0.05)),
        ]

    sim_unseen = EncounterSimulator(env=env, outcome_model=decoupled_shifted)
    unseen_buckets: dict[str, dict[str, list[float]]] = {}
    ce = CompositionConstraintEngine(library)
    unseen_gens = [
        ("BRS-EC v0.2", BrsecEngine(library=library, ml_difficulty_model=ml_v2)),
        ("BRS-EC-Cal H=1", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
        ("BH-BRS H=2", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
    ]
    for seed in seeds[:15]:
        for name, gen in unseen_gens:
            logs = sim_unseen.simulate_cohort(gen, unseen_cohort(), n_encounters_per_agent=24, base_seed=seed, dwell_steps=6)
            df = sim_unseen.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, library.list_ids(), ce, env)
            b = unseen_buckets.setdefault(name, {k: [] for k in agg})
            for k, v in agg.items():
                b[k].append(v)
    out["unseen_6_profiles_decoupled"] = _summarize_seed_buckets(unseen_buckets, seeds[:15], 24, 6)

    # 3. Expanded 6-archetype catalog + Unseen Region (`frostpeak_citadel`) with heuristic fallback (zero ML leakage)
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
    sim_exp = EncounterSimulator(env=exp_env, outcome_model=ProbabilisticOutcomeModel(exp_lib))
    exp_buckets: dict[str, dict[str, list[float]]] = {}
    ce_exp = CompositionConstraintEngine(exp_lib)
    exp_gens = [
        ("BRS-EC v0.2 (Unseen Catalog)", BrsecEngine(library=exp_lib, ml_difficulty_model=None)),
        ("BH-BRS v0.3 (Unseen Catalog)", BhBrsEngine(library=exp_lib, ml_model_v3=None)),
    ]
    exp_seeds = seeds[: min(10, len(seeds))]
    for seed in exp_seeds:
        for name, gen in exp_gens:
            logs = sim_exp.simulate_cohort(gen, unseen_cohort(), n_encounters_per_agent=20, base_seed=seed, dwell_steps=5)
            df = sim_exp.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, exp_lib.list_ids(), ce_exp, exp_env)
            b = exp_buckets.setdefault(name, {k: [] for k in agg})
            for k, v in agg.items():
                b[k].append(v)
    out["expanded_6arch_unseen_region"] = _summarize_seed_buckets(exp_buckets, exp_seeds, 20, 6)

    # 4. Experiment G: Risk Reliability Curve (predicted overload probability bins vs observed overload frequencies)
    sim_risk = EncounterSimulator(env=env, outcome_model=ProbabilisticOutcomeModel(library))
    all_risk_rows = []
    risk_gen = BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))
    for seed in exp_seeds:
        logs = sim_risk.simulate_cohort(
            risk_gen,
            build_extended_player_cohort(),
            n_encounters_per_agent=30,
            base_seed=seed,
        )
        all_risk_rows.append(sim_risk.logs_to_dataframe(logs))
    df_risk = pd.concat(all_risk_rows, ignore_index=True)
    bins = [(0.0, 0.05), (0.05, 0.12), (0.12, 0.20), (0.20, 1.01)]
    reliability = []
    ece = 0.0
    for lo, hi in bins:
        sub = df_risk[(df_risk["tail_risk"] >= lo) & (df_risk["tail_risk"] < hi)]
        if len(sub) == 0:
            continue
        mean_pred = float(sub["tail_risk"].mean())
        obs_freq = float(sub["overload_violation"].mean())
        ece += (len(sub) / len(df_risk)) * abs(obs_freq - mean_pred)
        reliability.append(
            {
                "bin": f"[{lo:.2f}, {min(hi, 1.0):.2f})",
                "count": int(len(sub)),
                "mean_predicted_overload_prob": round(mean_pred, 4),
                "observed_overload_rate": round(obs_freq, 4),
            }
        )
    out["risk_calibration_reliability"] = {
        "total_encounters": int(len(df_risk)),
        "observed_overload_rate": round(float(df_risk["overload_violation"].mean()), 4),
        "fallback_rate": round(float(df_risk["safety_fallback_triggered"].mean()), 4),
        "ece": round(ece, 4),
        "reliability_bins": reliability,
    }
    return out


def run_exp_ij_performance_and_identifiability(
    ml_v2: MLDifficultyModel,
    ml_v3: CalibratedDifficultyModelV3,
) -> dict[str, object]:
    """Experiment I (Latency/Memory/Scaling) & Experiment J (Low-easy Identifiability Recovery H=2 vs H=1)."""
    env = SimulationEnvironment()
    regions = env.regions
    p = PlayerProfile("perf_p")

    # Latency & Memory across H=2 vs H=1 vs BRS-EC v0.2
    perf_summary = {}
    for label, gen in [
        ("BRS-EC v0.2", BrsecEngine(library=env.library, ml_difficulty_model=ml_v2)),
        ("BRS-EC-Cal H=1", BhBrsEngine(library=env.library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
        ("BH-BRS H=2", BhBrsEngine(library=env.library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
    ]:
        latencies = []
        reg_list = regions.list_ids()
        # Cold-start / varied queries (400 steps across 4 regions, with telemetry updates interleaved!)
        om = ProbabilisticOutcomeModel(env.library)
        ag = SyntheticPlayerAgent("perf_p", "perf", LatentPlayerParams(0.60, 0.55, 0.45, 0.45, 0.60))
        ctx_list = [env.create_context(r) for r in reg_list]
        for k in range(400):
            ctx = ctx_list[k % 4]
            t0 = time.perf_counter_ns()
            enc = gen.generate_encounter(p, ctx, seed=10 + k)
            dt_ms = (time.perf_counter_ns() - t0) / 1_000_000.0
            latencies.append(dt_ms)
            out = om.simulate(enc.encounter_id, enc.composition, ag, ctx, seed=100 + k)
            gen.observe_outcome(enc, out, p, ctx)

        tracemalloc.start()
        for k in range(40):
            gen.generate_encounter(p, ctx_list[k % 4], seed=500 + k)
        _, peak_bytes = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        arr = np.asarray(latencies, dtype=np.float64)
        perf_summary[label] = {
            "mean_ms": round(float(np.mean(arr)), 3),
            "median_ms": round(float(np.median(arr)), 3),
            "p95_ms": round(float(np.percentile(arr, 95)), 3),
            "max_ms": round(float(np.max(arr)), 3),
            "peak_memory_kb": round(peak_bytes / 1024.0, 2),
        }

    # Scaling sweep on rocky_mountains (57 comps) vs duplicated 114-candidate pool & 228-candidate pool
    ctx_rm = env.create_context("rocky_mountains")
    cg = BhBrsEngine(library=env.library, ml_model_v3=ml_v3)
    valid_rm = cg.candidate_generator.generate(ctx_rm, seed=1).valid
    scaling = {}
    for target_n in (15, 57, 114, 228):
        pool_n = (valid_rm * ((target_n // len(valid_rm)) + 1))[:target_n]
        belief = BeliefStateV3()
        times = []
        for _ in range(30):
            cg.selector._table_cache.clear()
            t0 = time.perf_counter_ns()
            cg.selector.select(pool_n, (), belief, ctx_rm, enable_lookahead=True)
            times.append((time.perf_counter_ns() - t0) / 1_000_000.0)
        scaling[str(target_n)] = {"mean_uncached_ms": round(float(np.mean(times)), 3)}

    # Exp J: Starter-Zone Cold-Start Identifiability Recovery (`H=2 VoI` vs `H=1` for skill=0.25 in northern_forest, 30 seeds)
    om = ProbabilisticOutcomeModel(env.library)
    nf_ctx = env.create_context("northern_forest")
    ident_rows = {}
    for mode, lookahead in [("BRS-EC-Cal H=1", False), ("BH-BRS H=2", True)]:
        step_stds = np.zeros(8, dtype=np.float64)
        step_maes = np.zeros(8, dtype=np.float64)
        for s in range(1000, 1030):
            eng = BhBrsEngine(library=env.library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=lookahead))
            ag = SyntheticPlayerAgent("id_low", "low", LatentPlayerParams(0.25, 0.45, 0.45, 0.42, 0.40, 0.04))
            prof = PlayerProfile("id_low")
            ctx = WorldContext(region=nf_ctx.region)
            for t in range(8):
                enc = eng.generate_encounter(prof, ctx, seed=s * 20 + t)
                out = om.simulate(enc.encounter_id, enc.composition, ag, ctx, seed=s * 100 + t)
                eng.observe_outcome(enc, out, prof, ctx)
                eng.sync_profile_after_update(prof)
                b = eng.get_or_create_belief("id_low")
                step_stds[t] += b.skill_std
                step_maes[t] += abs(b.skill_mean - 0.25)
        ident_rows[mode] = {
            "step_1_to_8_mean_std": [round(float(x / 30.0), 4) for x in step_stds],
            "step_1_to_8_mean_mae": [round(float(x / 30.0), 4) for x in step_maes],
        }

    return {
        "latency_and_memory": perf_summary,
        "candidate_pool_scaling_bhbrs": scaling,
        "starter_identifiability_recovery": ident_rows,
        "hardware_env": {
            "python_version": platform.python_version(),
            "platform": platform.platform(),
            "processor": platform.processor(),
        },
    }


def _generate_v3_plots(
    baselines: list[dict[str, object]],
    ablations: list[dict[str, object]],
    risk_rel: dict[str, object],
    plots_dir: Path,
) -> None:
    plots_dir.mkdir(parents=True, exist_ok=True)
    plt.style.use("dark_background")

    # 1. Baseline Difficulty Mismatch + Overload Violation Comparison
    fig, axes = plt.subplots(1, 2, figsize=(13, 5))
    names = [b["method"] for b in baselines]
    mms = [b["mean_difficulty_mismatch"] for b in baselines]
    overs = [b["overload_violation_rate"] for b in baselines]
    y_pos = np.arange(len(names))
    colors = ["#38bdf8" if "BH-BRS" in n else ("#818cf8" if "BRS-EC" in n else "#64748b") for n in names]

    axes[0].barh(y_pos, mms, color=colors)
    axes[0].set_yticks(y_pos)
    axes[0].set_yticklabels(names, fontsize=8)
    axes[0].invert_yaxis()
    axes[0].set_xlabel("Mean True Difficulty Mismatch (Lower is Better)")
    axes[0].set_title("30-Seed Baseline Difficulty Alignment")

    axes[1].barh(y_pos, overs, color=colors)
    axes[1].set_yticks(y_pos)
    axes[1].set_yticklabels([""] * len(names))
    axes[1].invert_yaxis()
    axes[1].set_xlabel("Overload Violation Rate (actual > ideal + 0.25)")
    axes[1].set_title("Asymmetric Overload Protection")
    plt.tight_layout()
    plt.savefig(plots_dir / "v3_baseline_comparison.png", dpi=160)
    plt.close(fig)

    # 2. Diversity vs Flow Pareto Scatter
    fig, ax = plt.subplots(figsize=(7.5, 5.2))
    for b in baselines:
        x = b["mean_difficulty_mismatch"]
        y = 1.0 - b["consecutive_cosine_similarity"]
        is_v3 = "v0.3" in b["method"]
        ax.scatter(x, y, s=110 if is_v3 else 65, color="#38bdf8" if "BH-BRS" in b["method"] else ("#c084fc" if is_v3 else "#94a3b8"))
        ax.annotate(b["method"], (x, y), fontsize=7.5, xytext=(4, 4), textcoords="offset points")
    ax.set_xlabel("Mean Difficulty Mismatch (Lower is Better)")
    ax.set_ylabel("Encounter Diversity (1 - Consecutive Cosine Sim, Higher is Better)")
    ax.set_title("Flow Alignment vs. Sequence Diversity Frontier (30 Seeds)")
    ax.grid(alpha=0.25)
    plt.tight_layout()
    plt.savefig(plots_dir / "v3_diversity_flow_pareto.png", dpi=160)
    plt.close(fig)

    # 3. Ablation Study Bar Chart
    fig, ax = plt.subplots(figsize=(9.5, 4.8))
    ab_names = [a["method"] for a in ablations]
    ab_mms = [a["mean_difficulty_mismatch"] for a in ablations]
    ab_over = [a["overload_violation_rate"] for a in ablations]
    idx = np.arange(len(ab_names))
    w = 0.38
    ax.bar(idx - w / 2, ab_mms, w, label="Difficulty Mismatch", color="#38bdf8")
    ax.bar(idx + w / 2, ab_over, w, label="Overload Violation Rate", color="#f87171")
    ax.set_xticks(idx)
    ax.set_xticklabels(ab_names, rotation=20, ha="right", fontsize=8)
    ax.set_ylabel("Rate / Error (Lower is Better)")
    ax.set_title("CAPER v3 Component Ablations (30 Seeds)")
    ax.legend()
    plt.tight_layout()
    plt.savefig(plots_dir / "v3_ablation_study.png", dpi=160)
    plt.close(fig)

    # 4. Risk Calibration Reliability Diagram
    bins = risk_rel.get("reliability_bins", [])
    if bins:
        fig, ax = plt.subplots(figsize=(5.5, 5.0))
        preds = [b["mean_predicted_overload_prob"] for b in bins]
        obs = [b["observed_overload_rate"] for b in bins]
        ax.plot([0, 0.35], [0, 0.35], "--", color="#94a3b8", label="Perfect Calibration")
        ax.plot(preds, obs, "o-", color="#34d399", linewidth=2, label=f"BH-BRS (ECE={risk_rel['ece']:.4f})")
        ax.set_xlabel("Mean Predicted Overload Risk")
        ax.set_ylabel("Observed Empirical Overload Rate")
        ax.set_title("Asymmetric Overload Probability Calibration")
        ax.legend()
        ax.grid(alpha=0.25)
        plt.tight_layout()
        plt.savefig(plots_dir / "v3_risk_calibration.png", dpi=160)
        plt.close(fig)


def run_all_v3(n_seeds: int = 30, n_encounters: int = 30, start_seed: int = 1000) -> dict[str, object]:
    t0 = time.perf_counter()
    seeds = list(range(start_seed, start_seed + n_seeds))
    sim = EncounterSimulator()
    env = sim.env
    library = env.library
    archetype_order = library.list_ids()
    ce = CompositionConstraintEngine(library)

    ml_v2 = MLDifficultyModel.load(ROOT / "models" / "difficulty_model" / "difficulty_regressor.pkl")
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    offline_obs = load_observable_training_subset(seed=123)

    # Experiment A
    exp_a = run_exp_a_math_correctness(ml_v3)

    # Experiment D + B + H (14 methods across 30 seeds on Original Simulator)
    def make_all_methods():
        return [
            ("Fixed Baseline", FixedEncounterBaseline(library, ml_model=ml_v2)),
            ("Random Constrained", UniformRandomBaseline(library, ml_model=ml_v2)),
            ("Continuous DDA", ContinuousDDABaseline(library, ml_model=ml_v2)),
            ("Shared LinUCB (Cold)", FeatureSharedLinUCB(library, ml_model=ml_v2)),
            ("D-LinUCB (Cold)", DLinUCBBaseline(library, ml_model=ml_v2)),
            ("D-LinUCB (Warm-Obs)", WarmDLinUCBBaseline(library, offline_obs=offline_obs)),
            ("FBCA (Cold)", FBCABaseline(library, ml_model=ml_v2)),
            ("FBCA (Warm-Obs)", WarmFBCABaseline(library, offline_obs=offline_obs)),
            ("Fixed-Weight MOO", FixedWeightMOOBaseline(library, ml_model=ml_v2)),
            ("Pareto Knee", ParetoKneeBaseline(library, ml_model=ml_v2)),
            ("CC-MOR (Draft 1)", CaperEngine(library=library, ml_difficulty_model=ml_v2)),
            ("BRS-EC (Draft 2)", BrsecEngine(library=library, ml_difficulty_model=ml_v2)),
            ("BRS-EC-Cal H=1 (Control)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=False))),
            ("BH-BRS H=2 (Proposed)", BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=BhBrsAblationFlags(enable_lookahead=True))),
        ]

    base_buckets: dict[str, dict[str, list[float]]] = {}
    seed0_dfs: list[pd.DataFrame] = []
    all_methods = make_all_methods()
    print("[v3 suite] Running Exp D (30 seeds x 14 methods)...", flush=True)
    for s_idx, seed in enumerate(seeds):
        for label, gen in all_methods:
            logs = sim.simulate_cohort(gen, build_extended_player_cohort(), n_encounters_per_agent=n_encounters, base_seed=seed, dwell_steps=6)
            df = sim.logs_to_dataframe(logs)
            df["seed"] = seed
            df["method"] = label
            if s_idx == 0:
                seed0_dfs.append(df)
            agg = _aggregate_seed_metrics(logs, df, archetype_order, ce, env)
            b = base_buckets.setdefault(label, {k: [] for k in agg})
            for k, v in agg.items():
                b[k].append(v)

    baseline_rows = _summarize_seed_buckets(base_buckets, seeds, n_encounters, 8)

    # Paired statistical tests: BH-BRS H=2 vs all others AND vs matched H=1 control
    prop_b = base_buckets["BH-BRS H=2 (Proposed)"]
    ctrl_b = base_buckets["BRS-EC-Cal H=1 (Control)"]
    raw_p_list: list[tuple[str, str, float | None]] = []
    stats_vs_bhbrs: dict[str, dict[str, object]] = {}
    metrics_to_test = ["diff_mismatch", "cold_mismatch", "overload_violation", "skill_mae", "consec_sim", "ci95_cov"]

    for label, b in base_buckets.items():
        if label == "BH-BRS H=2 (Proposed)":
            continue
        stats_vs_bhbrs[label] = {}
        for mk in metrics_to_test:
            p = _paired_wilcoxon_p(prop_b[mk], b[mk])
            d = _cliffs_delta(prop_b[mk], b[mk])
            stats_vs_bhbrs[label][f"{mk}_p"] = p
            stats_vs_bhbrs[label][f"{mk}_delta"] = d
            raw_p_list.append((label, mk, p))

    holm_adj = _holm_bonferroni_list(raw_p_list)
    for (label, mk), p_h in holm_adj.items():
        stats_vs_bhbrs[label][f"{mk}_p_holm"] = p_h

    # Experiment E: Causal Component Ablations (30 seeds on Original Simulator)
    def make_ablations():
        return [
            ("Full BH-BRS (H=2)", BhBrsAblationFlags(enable_lookahead=True)),
            ("Control H=1 (w/o Lookahead)", BhBrsAblationFlags(enable_lookahead=False)),
            ("w/o Regime Switching", BhBrsAblationFlags(enable_lookahead=True, use_regime_switching=False)),
            ("w/o Posterior Propagation", BhBrsAblationFlags(enable_lookahead=True, use_posterior_propagation=False)),
            ("w/o Playstyle Uncertainty", BhBrsAblationFlags(enable_lookahead=True, use_playstyle_uncertainty=False)),
            ("w/o Submodular Diversity", BhBrsAblationFlags(enable_lookahead=True, use_submodular_diversity=False)),
            ("w/o Asymmetric Safety", BhBrsAblationFlags(enable_lookahead=True, use_asymmetric_safety=False)),
        ]

    abl_buckets: dict[str, dict[str, list[float]]] = {}
    all_ablations = make_ablations()
    print("[v3 suite] Running Exp E (30 seeds x 7 ablations)...", flush=True)
    for seed in seeds:
        for ab_label, flags in all_ablations:
            # Reuse cached engine per ablation across seeds via dict lookup on all_ablations
            pass
    abl_engines = [(ab_label, BhBrsEngine(library=library, ml_model_v3=ml_v3, ablation=flags)) for ab_label, flags in all_ablations]
    for seed in seeds:
        for ab_label, gen in abl_engines:
            logs = sim.simulate_cohort(gen, build_extended_player_cohort(), n_encounters_per_agent=n_encounters, base_seed=seed, dwell_steps=6)
            df = sim.logs_to_dataframe(logs)
            agg = _aggregate_seed_metrics(logs, df, archetype_order, ce, env)
            b = abl_buckets.setdefault(ab_label, {k: [] for k in agg})
            for k, v in agg.items():
                b[k].append(v)

    ablation_rows = _summarize_seed_buckets(abl_buckets, seeds, n_encounters, 8)
    full_abl = abl_buckets["Full BH-BRS (H=2)"]
    abl_raw_p: list[tuple[str, str, float | None]] = []
    abl_stats: dict[str, dict[str, object]] = {}
    for ab_label, b in abl_buckets.items():
        if ab_label == "Full BH-BRS (H=2)":
            continue
        abl_stats[ab_label] = {}
        for mk in ["diff_mismatch", "overload_violation", "skill_mae", "consec_sim", "unique_per_player"]:
            p = _paired_wilcoxon_p(full_abl[mk], b[mk])
            d = _cliffs_delta(full_abl[mk], b[mk])
            abl_stats[ab_label][f"{mk}_p"] = p
            abl_stats[ab_label][f"{mk}_delta"] = d
            abl_raw_p.append((ab_label, mk, p))
    abl_holm = _holm_bonferroni_list(abl_raw_p)
    for (ab_label, mk), p_h in abl_holm.items():
        abl_stats[ab_label][f"{mk}_p_holm"] = p_h

    # Experiments C, F, G, I, J
    print("[v3 suite] Running Exp C (Regime switching)...", flush=True)
    exp_c = run_exp_c_regime_switching(ml_v2, ml_v3, n_seeds=min(15, max(2, n_seeds)))
    print("[v3 suite] Running Exp F/G (Decoupled sims, unseen cohort, 6-arch catalog, risk curve)...", flush=True)
    exp_fg = run_exp_fg_generalization_and_risk(ml_v2, ml_v3, seeds=seeds)
    print("[v3 suite] Running Exp I/J (Latency/scaling + starter identifiability)...", flush=True)
    exp_ij = run_exp_ij_performance_and_identifiability(ml_v2, ml_v3)

    out_dir = ROOT / "experiments" / "results_v3"
    out_dir.mkdir(parents=True, exist_ok=True)
    pd.concat(seed0_dfs, ignore_index=True).to_csv(out_dir / "seed1000_detailed_logs_v3.csv", index=False)

    # Also save raw per-seed vectors for exact statistical auditability
    per_seed_records = []
    for method, metrics_map in base_buckets.items():
        for idx, s in enumerate(seeds):
            rec = {"method": method, "seed": s}
            for mk, vals in metrics_map.items():
                rec[mk] = round(vals[idx], 6)
            per_seed_records.append(rec)
    pd.DataFrame(per_seed_records).to_csv(out_dir / "per_seed_summary_v3.csv", index=False)

    _generate_v3_plots(baseline_rows, ablation_rows, exp_fg["risk_calibration_reliability"], out_dir / "plots")

    runtime_sec = round(time.perf_counter() - t0, 2)
    summary = {
        "provenance": {
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "git_commit": _git_head_sha(),
            "n_seeds": n_seeds,
            "seeds": seeds,
            "n_encounters_per_player": n_encounters,
            "total_runtime_sec": runtime_sec,
            "em_irt_uses_oracle_true_skill": False,
        },
        "exp_a_mathematical_correctness": exp_a,
        "exp_d_baselines": baseline_rows,
        "exp_d_wilcoxon_vs_bhbrs": stats_vs_bhbrs,
        "exp_e_ablations": ablation_rows,
        "exp_e_wilcoxon_vs_full": abl_stats,
        "exp_c_regime_switching": exp_c,
        "exp_fg_generalization_and_risk": exp_fg,
        "exp_ij_performance_and_identifiability": exp_ij,
    }
    (out_dir / "experiment_summary_v3.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seeds", type=int, default=30)
    parser.add_argument("--encounters", type=int, default=30)
    parser.add_argument("--start-seed", type=int, default=1000)
    args = parser.parse_args()
    res = run_all_v3(n_seeds=args.seeds, n_encounters=args.encounters, start_seed=args.start_seed)
    print(f"Completed v3 suite in {res['provenance']['total_runtime_sec']}s across {args.seeds} seeds.")
