"""Master reproducible 30-seed experimental suite (Experiments 1–9) & publication figures."""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import sys
import time
import tracemalloc

import matplotlib
matplotlib.use("Agg")
import matplotlib.patches as patches
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import spearmanr, wilcoxon

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.brs_ec import BrsecAblationFlags, BrsecEngine
from algorithm.caper import CaperEngine
from algorithm.generation.archetypes import ArchetypeLibrary, EnemyArchetype, build_default_archetype_library
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.player_model.profile import PlayerProfile
from algorithm.world_model.region import RegionConfig, RegionRegistry, TerrainCharacteristics, build_default_region_registry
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
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import (
    LatentPlayerParams,
    SyntheticPlayerAgent,
    build_extended_player_cohort,
)
from simulation.simulator import EncounterSimulator


def _load_ml_model() -> MLDifficultyModel | None:
    model_path = ROOT / "models" / "difficulty_model" / "difficulty_regressor.pkl"
    if model_path.exists():
        return MLDifficultyModel.load(model_path)
    return None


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
    """Non-parametric Cliff's delta effect size in [-1, 1] (x vs y)."""
    nx, ny = len(x), len(y)
    if nx == 0 or ny == 0:
        return 0.0
    gt = sum(1 for a in x for b in y if a > b)
    lt = sum(1 for a in x for b in y if a < b)
    return round((gt - lt) / float(nx * ny), 4)


def _holm_bonferroni(p_map: dict[str, dict[str, float | None]]) -> dict[str, dict[str, float | None]]:
    """Apply Holm-Bonferroni step-down adjustment across all non-None p-values in a table."""
    flat: list[tuple[str, str, float]] = []
    for method, metrics in p_map.items():
        for metric, p in metrics.items():
            if p is not None and not metric.endswith("_holm"):
                flat.append((method, metric, float(p)))
    flat.sort(key=lambda t: t[2])
    m = len(flat)
    adj_map: dict[str, dict[str, float | None]] = {k: dict(v) for k, v in p_map.items()}
    running_max = 0.0
    for rank, (method, metric, p) in enumerate(flat):
        adj = min(1.0, (m - rank) * p)
        running_max = max(running_max, adj)
        adj_map[method][f"{metric}_holm"] = running_max
    return adj_map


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


def run_multiseed_baselines(
    sim: EncounterSimulator,
    ml_model: MLDifficultyModel | None,
    seeds: list[int],
    n_encounters: int = 30,
) -> tuple[list[dict[str, object]], pd.DataFrame, dict[str, dict[str, float | None]]]:
    """Experiments 1, 2, 3, 5 across all 9 benchmark methods + BRS-EC."""
    archetype_order = sim.env.library.list_ids()
    constraint_engine = CompositionConstraintEngine(sim.env.library)

    def make_generators() -> list[tuple[str, object]]:
        return [
            ("Fixed Baseline", FixedEncounterBaseline(sim.env.library, ml_model=ml_model)),
            ("Random Constrained", UniformRandomBaseline(sim.env.library, ml_model=ml_model)),
            ("Continuous DDA", ContinuousDDABaseline(sim.env.library, ml_model=ml_model)),
            ("Shared LinUCB", FeatureSharedLinUCB(sim.env.library, ml_model=ml_model)),
            ("D-LinUCB (Non-Stat.)", DLinUCBBaseline(sim.env.library, ml_model=ml_model)),
            ("Fixed-Weight MOO", FixedWeightMOOBaseline(sim.env.library, ml_model=ml_model)),
            ("FBCA (GP-Bayesian)", FBCABaseline(sim.env.library, ml_model=ml_model)),
            ("Pareto Knee", ParetoKneeBaseline(sim.env.library, ml_model=ml_model)),
            ("CC-MOR (Draft 1)", CaperEngine(library=sim.env.library, ml_difficulty_model=ml_model)),
            ("BRS-EC (Proposed)", BrsecEngine(library=sim.env.library, ml_difficulty_model=ml_model)),
        ]

    per_seed: dict[str, dict[str, list[float]]] = {}
    sample_dfs: list[pd.DataFrame] = []

    for seed_idx, seed in enumerate(seeds):
        for label, gen in make_generators():
            agents = build_extended_player_cohort()
            logs = sim.simulate_cohort(
                generator=gen,
                agents=agents,
                n_encounters_per_agent=n_encounters,
                base_seed=seed,
                dwell_steps=6,
            )
            df = sim.logs_to_dataframe(logs)
            df["seed"] = seed
            df["method"] = label
            if seed_idx == 0:
                sample_dfs.append(df)

            violations = 0
            for log in logs:
                ctx = sim.env.create_context(log.region_id)
                if not constraint_engine.validate(EncounterComposition(log.composition_counts), ctx).is_valid:
                    violations += 1

            r1, r2 = _repeat_rates(logs)
            cold_df = df[df["step_index"] < 4]
            b = per_seed.setdefault(
                label,
                {
                    "unique_per_player": [],
                    "consec_sim": [],
                    "repeat_1": [],
                    "repeat_2": [],
                    "entropy": [],
                    "novelty": [],
                    "diff_error": [],
                    "diff_mismatch": [],
                    "cold_mismatch": [],
                    "flow_hit": [],
                    "catastrophic": [],
                    "skill_mae": [],
                    "beh_mae": [],
                    "ci95_cov": [],
                    "qb": [],
                    "qc": [],
                    "completion": [],
                    "sat_proxy": [],
                    "tact_proxy": [],
                    "violations": [],
                    "latency_ms": [],
                },
            )
            b["unique_per_player"].append(float(df.groupby("agent_id")["composition_signature"].nunique().mean()))
            b["consec_sim"].append(_consecutive_cosine_similarity(logs, archetype_order))
            b["repeat_1"].append(r1)
            b["repeat_2"].append(r2)
            b["entropy"].append(_shannon_entropy_archetypes(logs, archetype_order))
            b["novelty"].append(float(df["novelty_score"].mean()))
            b["diff_error"].append(float(df["difficulty_error"].mean()))
            b["diff_mismatch"].append(float(df["difficulty_mismatch"].mean()))
            b["cold_mismatch"].append(float(cold_df["difficulty_mismatch"].mean()))
            b["flow_hit"].append(float(df["flow_hit"].mean()))
            b["catastrophic"].append(float(df["catastrophic_mismatch"].mean()))
            b["skill_mae"].append(float(df["skill_mae"].mean()))
            b["beh_mae"].append(float(df["behaviour_mae"].mean()))
            b["ci95_cov"].append(float(df["ci95_covered"].mean()))
            b["qb"].append(float(df["behavioural_suitability"].mean()))
            b["qc"].append(float(df["context_score"].mean()))
            b["completion"].append(float(df["completed"].mean()))
            b["sat_proxy"].append(float(df["satisfaction_proxy"].mean()))
            b["tact_proxy"].append(float(df["tactical_engagement_proxy"].mean()))
            b["violations"].append(float(violations))
            b["latency_ms"].append(float(df["generation_latency_ms"].mean()))

    brs_b = per_seed["BRS-EC (Proposed)"]
    raw_p: dict[str, dict[str, float | None]] = {}
    summary_rows: list[dict[str, object]] = []

    for label, b in per_seed.items():
        if label != "BRS-EC (Proposed)":
            raw_p[label] = {
                "diff_mismatch_p": _paired_wilcoxon_p(brs_b["diff_mismatch"], b["diff_mismatch"]),
                "diff_mismatch_delta": _cliffs_delta(brs_b["diff_mismatch"], b["diff_mismatch"]),
                "cold_mismatch_p": _paired_wilcoxon_p(brs_b["cold_mismatch"], b["cold_mismatch"]),
                "catastrophic_p": _paired_wilcoxon_p(brs_b["catastrophic"], b["catastrophic"]),
                "skill_mae_p": _paired_wilcoxon_p(brs_b["skill_mae"], b["skill_mae"]),
                "consec_sim_p": _paired_wilcoxon_p(brs_b["consec_sim"], b["consec_sim"]),
                "sat_proxy_p": _paired_wilcoxon_p(brs_b["sat_proxy"], b["sat_proxy"]),
            }

        summary_rows.append(
            {
                "method": label,
                "n_seeds": len(seeds),
                "total_encounters": int(len(seeds) * 8 * n_encounters),
                "unique_compositions_per_player": round(float(np.mean(b["unique_per_player"])), 3),
                "unique_compositions_per_player_std": round(float(np.std(b["unique_per_player"], ddof=1)) if len(seeds) > 1 else 0.0, 3),
                "consecutive_cosine_similarity": round(float(np.mean(b["consec_sim"])), 4),
                "consecutive_cosine_similarity_std": round(float(np.std(b["consec_sim"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "repeat_1_rate": round(float(np.mean(b["repeat_1"])), 4),
                "repeat_2_rate": round(float(np.mean(b["repeat_2"])), 4),
                "archetype_entropy_bits": round(float(np.mean(b["entropy"])), 4),
                "mean_novelty_score": round(float(np.mean(b["novelty"])), 4),
                "mean_difficulty_error": round(float(np.mean(b["diff_error"])), 4),
                "mean_difficulty_mismatch": round(float(np.mean(b["diff_mismatch"])), 4),
                "mean_difficulty_mismatch_std": round(float(np.std(b["diff_mismatch"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "mean_difficulty_mismatch_ci95": _bootstrap_ci95(b["diff_mismatch"], seed=seeds[0]),
                "cold_start_difficulty_mismatch": round(float(np.mean(b["cold_mismatch"])), 4),
                "flow_hit_rate": round(float(np.mean(b["flow_hit"])), 4),
                "catastrophic_mismatch_rate": round(float(np.mean(b["catastrophic"])), 4),
                "skill_mae": round(float(np.mean(b["skill_mae"])), 4),
                "behaviour_mae": round(float(np.mean(b["beh_mae"])), 4),
                "ci95_coverage": round(float(np.mean(b["ci95_cov"])), 4),
                "mean_behavioural_suitability": round(float(np.mean(b["qb"])), 4),
                "mean_context_score": round(float(np.mean(b["qc"])), 4),
                "completion_rate": round(float(np.mean(b["completion"])), 4),
                "satisfaction_proxy_mean": round(float(np.mean(b["sat_proxy"])), 4),
                "tactical_engagement_proxy_mean": round(float(np.mean(b["tact_proxy"])), 4),
                "hard_constraint_violations": int(sum(b["violations"])),
                "violation_rate": round(float(sum(b["violations"])) / max(1, len(seeds) * 8 * n_encounters), 4),
                "mean_latency_ms": round(float(np.mean(b["latency_ms"])), 3),
            }
        )

    # Apply Holm-Bonferroni correction strictly to the p-value fields (exclude Cliff's delta).
    p_only = {
        m: {k: v for k, v in d.items() if k.endswith("_p")}
        for m, d in raw_p.items()
    }
    holm_p = _holm_bonferroni(p_only)
    for m in raw_p:
        raw_p[m].update(holm_p[m])

    return summary_rows, pd.concat(sample_dfs, ignore_index=True), raw_p


def run_experiment_4_calibration_and_shift(
    sim: EncounterSimulator,
    ml_model: MLDifficultyModel | None,
    seeds: list[int],
) -> dict[str, object]:
    """Experiment 4: Uncertainty calibration, abrupt playstyle shift, and abrupt skill shift."""
    brs = BrsecEngine(library=sim.env.library, ml_difficulty_model=ml_model)
    brs_stat = BrsecEngine(
        library=sim.env.library,
        ml_difficulty_model=ml_model,
        ablation=BrsecAblationFlags(use_regime_switching=False),
    )
    ccmor = CaperEngine(library=sim.env.library, ml_difficulty_model=ml_model)

    clean_dfs = []
    noisy_dfs = []
    shift_brs_traces: list[pd.DataFrame] = []
    shift_cc_traces: list[pd.DataFrame] = []
    skill_shift_brs_traces: list[pd.DataFrame] = []
    skill_shift_stat_traces: list[pd.DataFrame] = []

    for seed in seeds:
        clean_agents = build_extended_player_cohort()
        noisy_agents = [
            SyntheticPlayerAgent(
                agent_id=f"{a.agent_id}_noisy",
                archetype_label=a.archetype_label,
                params=LatentPlayerParams(
                    true_skill=a.params.true_skill,
                    aggression=a.params.aggression,
                    defensive=a.params.defensive,
                    evasive=a.params.evasive,
                    resource_discipline=a.params.resource_discipline,
                    telemetry_noise_std=0.16,
                ),
            )
            for a in clean_agents
        ]
        clean_dfs.append(sim.logs_to_dataframe(sim.simulate_cohort(brs, clean_agents, 30, base_seed=seed)))
        noisy_dfs.append(sim.logs_to_dataframe(sim.simulate_cohort(brs, noisy_agents, 30, base_seed=seed + 5000)))

        # Abrupt playstyle-only shift at step 12 (skill remains ~0.80).
        shift_brs = SyntheticPlayerAgent(
            agent_id="shift_player",
            archetype_label="shift_agg_to_def",
            params=LatentPlayerParams(0.80, 0.88, 0.18, 0.25, 0.65),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.78, 0.20, 0.86, 0.45, 0.85),
        )
        shift_cc = SyntheticPlayerAgent(
            agent_id="shift_player",
            archetype_label="shift_agg_to_def",
            params=LatentPlayerParams(0.80, 0.88, 0.18, 0.25, 0.65),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.78, 0.20, 0.86, 0.45, 0.85),
        )
        shift_brs_traces.append(sim.logs_to_dataframe(sim.simulate_cohort(brs, [shift_brs], 26, base_seed=seed + 9000)))
        shift_cc_traces.append(sim.logs_to_dataframe(sim.simulate_cohort(ccmor, [shift_cc], 26, base_seed=seed + 9000)))

        # Abrupt skill shift at step 12 (0.84 -> 0.26) testing regime-switching vs stationary Bayes.
        sk_brs = SyntheticPlayerAgent(
            agent_id="skill_shift_player",
            archetype_label="skill_drop",
            params=LatentPlayerParams(0.84, 0.55, 0.50, 0.45, 0.65),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.26, 0.52, 0.48, 0.44, 0.40),
        )
        sk_stat = SyntheticPlayerAgent(
            agent_id="skill_shift_player",
            archetype_label="skill_drop",
            params=LatentPlayerParams(0.84, 0.55, 0.50, 0.45, 0.65),
            shift_at_step=12,
            shifted_params=LatentPlayerParams(0.26, 0.52, 0.48, 0.44, 0.40),
        )
        skill_shift_brs_traces.append(sim.logs_to_dataframe(sim.simulate_cohort(brs, [sk_brs], 26, base_seed=seed + 12000)))
        skill_shift_stat_traces.append(sim.logs_to_dataframe(sim.simulate_cohort(brs_stat, [sk_stat], 26, base_seed=seed + 12000)))

    clean_all = pd.concat(clean_dfs, ignore_index=True)
    noisy_all = pd.concat(noisy_dfs, ignore_index=True)
    shift_brs_all = pd.concat(shift_brs_traces, ignore_index=True)
    shift_cc_all = pd.concat(shift_cc_traces, ignore_index=True)
    sk_brs_all = pd.concat(skill_shift_brs_traces, ignore_index=True)
    sk_stat_all = pd.concat(skill_shift_stat_traces, ignore_index=True)

    rho_clean, _ = spearmanr(clean_all["skill_std"], clean_all["skill_mae"])
    shift_summary = []
    for step, grp in shift_brs_all.groupby("step_index"):
        cc_grp = shift_cc_all[shift_cc_all["step_index"] == step]
        shift_summary.append(
            {
                "step": int(step),
                "brs_behaviour_mae": round(float(grp["behaviour_mae"].mean()), 4),
                "brs_behaviour_mae_std": round(float(grp["behaviour_mae"].std(ddof=1)) if len(grp) > 1 else 0.0, 4),
                "brs_skill_mae": round(float(grp["skill_mae"].mean()), 4),
                "brs_style_confidence": round(float(grp["behaviour_confidence"].mean()), 4),
                "brs_style_confidence_std": round(float(grp["behaviour_confidence"].std(ddof=1)) if len(grp) > 1 else 0.0, 4),
                "cc_behaviour_mae": round(float(cc_grp["behaviour_mae"].mean()), 4),
                "cc_skill_mae": round(float(cc_grp["skill_mae"].mean()), 4),
                "difficulty_mismatch": round(float(grp["difficulty_mismatch"].mean()), 4),
            }
        )

    sk_post_brs = sk_brs_all[sk_brs_all["step_index"] >= 12]
    sk_post_stat = sk_stat_all[sk_stat_all["step_index"] >= 12]
    skill_shift_summary = {
        "post_shift_brs_skill_mae": round(float(sk_post_brs["skill_mae"].mean()), 4),
        "post_shift_stationary_skill_mae": round(float(sk_post_stat["skill_mae"].mean()), 4),
        "post_shift_brs_mismatch": round(float(sk_post_brs["difficulty_mismatch"].mean()), 4),
        "post_shift_stationary_mismatch": round(float(sk_post_stat["difficulty_mismatch"].mean()), 4),
        "step_18_brs_skill_mae": round(float(sk_brs_all[sk_brs_all["step_index"] == 18]["skill_mae"].mean()), 4),
        "step_18_stationary_skill_mae": round(float(sk_stat_all[sk_stat_all["step_index"] == 18]["skill_mae"].mean()), 4),
    }

    return {
        "n_seeds": len(seeds),
        "clean_skill_mae_by_step": {
            str(s): round(float(clean_all[clean_all["step_index"] == s - 1]["skill_mae"].mean()), 4)
            for s in (1, 3, 6, 12, 24, 30)
        },
        "clean_beh_mae_by_step": {
            str(s): round(float(clean_all[clean_all["step_index"] == s - 1]["behaviour_mae"].mean()), 4)
            for s in (1, 3, 6, 12, 24, 30)
        },
        "clean_ci95_coverage": round(float(clean_all["ci95_covered"].mean()), 4),
        "noisy_ci95_coverage": round(float(noisy_all["ci95_covered"].mean()), 4),
        "uncertainty_error_spearman_rho": round(float(rho_clean), 4),
        "noisy_final_skill_mae": round(float(noisy_all[noisy_all["step_index"] == 29]["skill_mae"].mean()), 4),
        "noisy_final_behaviour_mae": round(float(noisy_all[noisy_all["step_index"] == 29]["behaviour_mae"].mean()), 4),
        "shift_trace": shift_summary,
        "skill_shift_comparison": skill_shift_summary,
    }


def run_experiment_6_and_7_ablations(
    sim: EncounterSimulator,
    ml_model: MLDifficultyModel | None,
    seeds: list[int],
    n_encounters: int = 30,
) -> tuple[list[dict[str, object]], dict[str, dict[str, float | None]]]:
    """Experiments 6 & 7: Component ablations + Safe-IDER comparison under IDENTICAL protocol."""
    archetype_order = sim.env.library.list_ids()
    buckets: dict[str, dict[str, list[float]]] = {}

    def make_variants() -> list[tuple[str, BrsecEngine]]:
        return [
            ("Full BRS-EC", BrsecEngine(library=sim.env.library, ml_difficulty_model=ml_model)),
            (
                "BRS-EC + InfoRatio (Safe-IDER)",
                BrsecEngine(
                    library=sim.env.library,
                    ml_difficulty_model=ml_model,
                    ablation=BrsecAblationFlags(use_information_ratio=True),
                ),
            ),
            (
                "w/o Forward-Inverse (EWMA)",
                BrsecEngine(
                    library=sim.env.library,
                    ml_difficulty_model=ml_model,
                    ablation=BrsecAblationFlags(use_forward_inverse=False),
                ),
            ),
            (
                "w/o Regime Switching",
                BrsecEngine(
                    library=sim.env.library,
                    ml_difficulty_model=ml_model,
                    ablation=BrsecAblationFlags(use_regime_switching=False),
                ),
            ),
            (
                "w/o Posterior Propagation",
                BrsecEngine(
                    library=sim.env.library,
                    ml_difficulty_model=ml_model,
                    ablation=BrsecAblationFlags(use_posterior_propagation=False),
                ),
            ),
            (
                "w/o Style Uncertainty",
                BrsecEngine(
                    library=sim.env.library,
                    ml_difficulty_model=ml_model,
                    ablation=BrsecAblationFlags(use_playstyle_uncertainty=False),
                ),
            ),
            (
                "w/o History Novelty",
                BrsecEngine(
                    library=sim.env.library,
                    ml_difficulty_model=ml_model,
                    ablation=BrsecAblationFlags(use_history_novelty=False),
                ),
            ),
        ]

    for seed in seeds:
        for label, engine in make_variants():
            agents = build_extended_player_cohort()
            logs = sim.simulate_cohort(engine, agents, n_encounters_per_agent=n_encounters, base_seed=seed, dwell_steps=6)
            df = sim.logs_to_dataframe(logs)
            cold_df = df[df["step_index"] < 4]
            b = buckets.setdefault(
                label,
                {
                    "cold_mismatch": [],
                    "full_mismatch": [],
                    "catastrophic": [],
                    "skill_mae": [],
                    "qb": [],
                    "consec_sim": [],
                    "unique_per_player": [],
                    "completion": [],
                },
            )
            b["cold_mismatch"].append(float(cold_df["difficulty_mismatch"].mean()))
            b["full_mismatch"].append(float(df["difficulty_mismatch"].mean()))
            b["catastrophic"].append(float(df["catastrophic_mismatch"].mean()))
            b["skill_mae"].append(float(df["skill_mae"].mean()))
            b["qb"].append(float(df["behavioural_suitability"].mean()))
            b["consec_sim"].append(_consecutive_cosine_similarity(logs, archetype_order))
            b["unique_per_player"].append(float(df.groupby("agent_id")["composition_signature"].nunique().mean()))
            b["completion"].append(float(df["completed"].mean()))

    full_b = buckets["Full BRS-EC"]
    raw_p: dict[str, dict[str, float | None]] = {}
    rows: list[dict[str, object]] = []
    for label, b in buckets.items():
        if label != "Full BRS-EC":
            raw_p[label] = {
                "cold_mismatch_p": _paired_wilcoxon_p(full_b["cold_mismatch"], b["cold_mismatch"]),
                "full_mismatch_p": _paired_wilcoxon_p(full_b["full_mismatch"], b["full_mismatch"]),
                "skill_mae_p": _paired_wilcoxon_p(full_b["skill_mae"], b["skill_mae"]),
                "consec_sim_p": _paired_wilcoxon_p(full_b["consec_sim"], b["consec_sim"]),
                "unique_per_player_p": _paired_wilcoxon_p(full_b["unique_per_player"], b["unique_per_player"]),
            }
        rows.append(
            {
                "variant": label,
                "n_seeds": len(seeds),
                "total_encounters": int(len(seeds) * 8 * n_encounters),
                "cold_start_difficulty_mismatch": round(float(np.mean(b["cold_mismatch"])), 4),
                "cold_start_difficulty_mismatch_std": round(float(np.std(b["cold_mismatch"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "full_difficulty_mismatch": round(float(np.mean(b["full_mismatch"])), 4),
                "full_difficulty_mismatch_std": round(float(np.std(b["full_mismatch"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "catastrophic_mismatch_rate": round(float(np.mean(b["catastrophic"])), 4),
                "skill_mae": round(float(np.mean(b["skill_mae"])), 4),
                "mean_behavioural_suitability": round(float(np.mean(b["qb"])), 4),
                "consecutive_cosine_similarity": round(float(np.mean(b["consec_sim"])), 4),
                "consecutive_cosine_similarity_std": round(float(np.std(b["consec_sim"], ddof=1)) if len(seeds) > 1 else 0.0, 4),
                "unique_compositions_per_player": round(float(np.mean(b["unique_per_player"])), 3),
                "completion_rate": round(float(np.mean(b["completion"])), 4),
            }
        )

    return rows, _holm_bonferroni(raw_p)


def run_experiment_8_performance(
    sim: EncounterSimulator,
    ml_model: MLDifficultyModel | None,
    seed: int = 42,
) -> dict[str, object]:
    """Experiment 8: Uninstrumented & memory-traced runtime + scaling benchmark."""
    engine = BrsecEngine(library=sim.env.library, ml_difficulty_model=ml_model)
    profile = PlayerProfile("perf_probe")
    region_ids = sim.env.regions.list_ids()

    # Uninstrumented latency over 400 calls (matching real CPU speed).
    uninst_times: list[float] = []
    for i in range(400):
        rid = region_ids[i % len(region_ids)]
        ctx = sim.env.create_context(rid)
        enc = engine.generate_encounter(profile, ctx, seed=seed + i)
        uninst_times.append(enc.generation_latency_ms)

    # Traced memory run over 120 calls.
    cand_times: list[float] = []
    traced_times: list[float] = []
    tracemalloc.start()
    for i in range(120):
        rid = region_ids[i % len(region_ids)]
        ctx = sim.env.create_context(rid)
        t0 = time.perf_counter_ns()
        _ = engine.candidate_generator.generate(ctx, seed=seed + i)
        cand_times.append((time.perf_counter_ns() - t0) / 1_000_000.0)
        enc = engine.generate_encounter(profile, ctx, seed=seed + i)
        traced_times.append(enc.generation_latency_ms)
    current_mem, peak_mem = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    return {
        "n_generations": len(uninst_times),
        "candidate_generation_mean_ms": round(float(np.mean(cand_times)), 3),
        "total_latency_mean_ms": round(float(np.mean(uninst_times)), 3),
        "total_latency_median_ms": round(float(np.median(uninst_times)), 3),
        "total_latency_p95_ms": round(float(np.percentile(uninst_times, 95)), 3),
        "total_latency_max_ms": round(float(np.max(uninst_times)), 3),
        "traced_latency_mean_ms": round(float(np.mean(traced_times)), 3),
        "peak_memory_kb": round(peak_mem / 1024.0, 2),
        "current_memory_kb": round(current_mem / 1024.0, 2),
    }


def run_experiment_9_sensitivity(
    ml_model: MLDifficultyModel | None,
    seeds: list[int],
) -> dict[str, object]:
    """Experiment 9: Sensitivity across noise levels and simulator physics assumptions."""
    use_seeds = seeds[: min(8, len(seeds))]
    noise_results: list[dict[str, object]] = []
    for noise_std in (0.04, 0.08, 0.16, 0.24):
        sim = EncounterSimulator()
        brs = BrsecEngine(library=sim.env.library, ml_difficulty_model=ml_model)
        dda = ContinuousDDABaseline(sim.env.library, ml_model=ml_model)
        brs_mm, dda_mm, brs_smae = [], [], []
        for s in use_seeds:
            agents_b = [
                SyntheticPlayerAgent(
                    a.agent_id,
                    a.archetype_label,
                    LatentPlayerParams(
                        a.params.true_skill,
                        a.params.aggression,
                        a.params.defensive,
                        a.params.evasive,
                        a.params.resource_discipline,
                        telemetry_noise_std=noise_std,
                    ),
                )
                for a in build_extended_player_cohort()
            ]
            agents_d = [
                SyntheticPlayerAgent(
                    a.agent_id,
                    a.archetype_label,
                    LatentPlayerParams(
                        a.params.true_skill,
                        a.params.aggression,
                        a.params.defensive,
                        a.params.evasive,
                        a.params.resource_discipline,
                        telemetry_noise_std=noise_std,
                    ),
                )
                for a in build_extended_player_cohort()
            ]
            dfb = sim.logs_to_dataframe(sim.simulate_cohort(brs, agents_b, 24, base_seed=s))
            dfd = sim.logs_to_dataframe(sim.simulate_cohort(dda, agents_d, 24, base_seed=s))
            brs_mm.append(float(dfb["difficulty_mismatch"].mean()))
            dda_mm.append(float(dfd["difficulty_mismatch"].mean()))
            brs_smae.append(float(dfb["skill_mae"].mean()))
        noise_results.append(
            {
                "noise_std": noise_std,
                "brs_mismatch": round(float(np.mean(brs_mm)), 4),
                "dda_mismatch": round(float(np.mean(dda_mm)), 4),
                "brs_skill_mae": round(float(np.mean(brs_smae)), 4),
            }
        )

    # Simulator assumption sensitivity (varying count_pressure_slope & failure_bump).
    sim_sens: list[dict[str, object]] = []
    for slope, fbump in ((0.10, 0.20), (0.16, 0.25), (0.22, 0.30)):
        env = SimulationEnvironment()
        om = ProbabilisticOutcomeModel(env.library, count_pressure_slope=slope, failure_bump=fbump)
        sim = EncounterSimulator(env=env, outcome_model=om)
        brs = BrsecEngine(library=env.library, ml_difficulty_model=ml_model)
        cc = CaperEngine(library=env.library, ml_difficulty_model=ml_model)
        brs_mm, cc_mm = [], []
        for s in use_seeds:
            dfb = sim.logs_to_dataframe(sim.simulate_cohort(brs, build_extended_player_cohort(), 24, base_seed=s))
            dfc = sim.logs_to_dataframe(sim.simulate_cohort(cc, build_extended_player_cohort(), 24, base_seed=s))
            brs_mm.append(float(dfb["difficulty_mismatch"].mean()))
            cc_mm.append(float(dfc["difficulty_mismatch"].mean()))
        sim_sens.append(
            {
                "count_pressure_slope": slope,
                "failure_bump": fbump,
                "brs_mismatch": round(float(np.mean(brs_mm)), 4),
                "ccmor_mismatch": round(float(np.mean(cc_mm)), 4),
            }
        )

    # Expanded 6-archetype library scaling test (adds ranged_archer & arcane_caster).
    lib = build_default_archetype_library()
    lib.register(
        EnemyArchetype(
            archetype_id="archer",
            display_name="Forest Archer",
            difficulty_weight=0.24,
            combat_role="skirmisher_flanker",
            max_health=65.0,
            attack_damage=16.0,
            movement_speed=4.6,
            attack_range=10.0,
            allowed_regions=("northern_forest", "rocky_mountains", "village_outskirts"),
            factions=("forest_raiders", "mountain_watch"),
            preferred_terrain="temperate_forest",
            mobility=0.75,
        )
    )
    lib.register(
        EnemyArchetype(
            archetype_id="caster",
            display_name="Ruin Hexer",
            difficulty_weight=0.36,
            combat_role="tactical_commander",
            max_health=95.0,
            attack_damage=22.0,
            movement_speed=3.4,
            attack_range=9.0,
            allowed_regions=("ancient_ruins", "rocky_mountains"),
            factions=("ruin_sentinels", "oathbound_order", "iron_clans"),
            preferred_terrain="monolithic_ruins",
            mobility=0.40,
        )
    )
    base_regs = build_default_region_registry()
    exp_regs = RegionRegistry()
    for reg in base_regs.all():
        extra = []
        if reg.region_id in ("northern_forest", "rocky_mountains", "village_outskirts"):
            extra.append("archer")
        if reg.region_id in ("ancient_ruins", "rocky_mountains"):
            extra.append("caster")
        exp_regs.register(
            RegionConfig(
                region_id=reg.region_id,
                display_name=reg.display_name,
                environment_type=reg.environment_type,
                terrain=reg.terrain,
                available_factions=reg.available_factions,
                allowed_archetypes=tuple(list(reg.allowed_archetypes) + extra),
                min_enemies=reg.min_enemies,
                max_enemies=reg.max_enemies,
                min_difficulty=reg.min_difficulty,
                max_difficulty=reg.max_difficulty,
                spawn_zones=reg.spawn_zones,
                archetype_caps={**reg.archetype_caps, "archer": 2, "caster": 1},
                preferred_archetypes=reg.preferred_archetypes,
                allow_mixed_factions=reg.allow_mixed_factions,
                compatible_faction_pairs=reg.compatible_faction_pairs,
                default_prior_difficulty=reg.default_prior_difficulty,
            )
        )
    exp_env = SimulationEnvironment(region_registry=exp_regs, archetype_library=lib)
    exp_engine = BrsecEngine(library=lib, ml_difficulty_model=None)
    exp_latencies = []
    for rid in exp_regs.list_ids():
        ctx = exp_env.create_context(rid)
        enc = exp_engine.generate_encounter(PlayerProfile("exp_test"), ctx, seed=42)
        exp_latencies.append(enc.generation_latency_ms)

    return {
        "noise_sweep": noise_results,
        "simulator_assumption_sweep": sim_sens,
        "expanded_6arch_mean_latency_ms": round(float(np.mean(exp_latencies)), 3),
    }


def _draw_box(ax, x, y, w, h, title, subtitle, fc="#EFF6FF", ec="#1D4ED8", title_color="#0F172A"):
    box = patches.FancyBboxPatch(
        (x, y), w, h, boxstyle="round,pad=0.015,rounding_size=0.02",
        facecolor=fc, edgecolor=ec, linewidth=1.6,
    )
    ax.add_patch(box)
    ax.text(x + w / 2, y + h * 0.62, title, ha="center", va="center", fontsize=9.5, fontweight="bold", color=title_color)
    if subtitle:
        ax.text(x + w / 2, y + h * 0.30, subtitle, ha="center", va="center", fontsize=7.8, color="#334155")


def _draw_arrow(ax, x1, y1, x2, y2, label="", color="#334155", dy=0.0):
    ax.annotate(
        "", xy=(x2, y2), xytext=(x1, y1),
        arrowprops=dict(arrowstyle="-|>,head_width=0.35,head_length=0.55", color=color, lw=1.6),
    )
    if label:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2 + dy
        ax.text(
            mx, my, label, ha="center", va="center", fontsize=7.6, color=color, fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.18", facecolor="white", edgecolor="none", alpha=0.92),
        )


def generate_all_figures(
    baselines: list[dict[str, object]],
    ablations: list[dict[str, object]],
    exp4: dict[str, object],
    ml_metrics_path: Path,
    plots_dir: Path,
) -> list[str]:
    plots_dir.mkdir(parents=True, exist_ok=True)
    files: list[str] = []

    # Figure 1: System Architecture Diagram
    fig, ax = plt.subplots(figsize=(11, 5.4))
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    ax.set_title("CAPER BRS-EC Closed-Loop System Architecture", fontsize=13, fontweight="bold", pad=10)

    _draw_box(ax, 0.02, 0.62, 0.21, 0.26, "Unity 3D Prototype", "PlayerController, NavMesh\n4 Regions, Telemetry", "#ECFDF5", "#047857")
    _draw_box(ax, 0.02, 0.12, 0.21, 0.26, "Simulation & Dashboard", "Synthetic Agents (A-H)\nReact + Vite Analytics", "#FEF3C7", "#B45309")
    _draw_box(ax, 0.34, 0.37, 0.18, 0.26, "FastAPI + SQLite", "REST Contracts (/generate,\n/complete, /profile)", "#EFF6FF", "#1D4ED8")
    _draw_box(ax, 0.62, 0.68, 0.35, 0.22, "BRS-EC Belief Filters", "Inverse Skill Grid p_t(theta_c)\nDirichlet-Multinomial Style Filter", "#F5F3FF", "#6D28D9")
    _draw_box(ax, 0.62, 0.38, 0.35, 0.22, "Modules C & D: Context & Gen", "World W(t)=[G,T,F,H], Hard Filter\nConstrained Candidate Pool", "#FFF1F2", "#BE123C")
    _draw_box(ax, 0.62, 0.08, 0.35, 0.22, "Posterior-Safe Selector", "E[Qd], Tail-Risk Gate R_tail <= alpha\n(1-u_b)Qb, Smooth Qn, Qc", "#ECFEFF", "#0E7490")

    _draw_arrow(ax, 0.23, 0.78, 0.34, 0.56, "HTTP Telemetry", dy=0.03)
    _draw_arrow(ax, 0.34, 0.46, 0.23, 0.67, "Composition E*", dy=-0.03)
    _draw_arrow(ax, 0.23, 0.25, 0.34, 0.42, "REST / Eval")
    _draw_arrow(ax, 0.52, 0.55, 0.62, 0.79, "Bayes Update")
    _draw_arrow(ax, 0.52, 0.49, 0.62, 0.49, "Query")
    _draw_arrow(ax, 0.795, 0.68, 0.795, 0.60, "")
    _draw_arrow(ax, 0.795, 0.38, 0.795, 0.30, "")
    _draw_arrow(ax, 0.62, 0.19, 0.52, 0.41, "Selected E* + Trace")

    fig.tight_layout()
    f1 = plots_dir / "fig1_architecture.png"
    fig.savefig(f1, dpi=220)
    plt.close(fig)
    files.append(f1.name)

    # Figure 2: BRS-EC Pipeline
    fig, ax = plt.subplots(figsize=(11.4, 4.2))
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    ax.set_title("Bayesian Regime-Switching Forward-Inverse Encounter Control (BRS-EC)", fontsize=12, fontweight="bold", pad=8)

    _draw_box(ax, 0.02, 0.36, 0.17, 0.32, "1. Decoupled Beliefs", "p_t(theta_c) Grid\nDirichlet alpha_b, u_b", "#F1F5F9", "#475569")
    _draw_box(ax, 0.22, 0.36, 0.16, 0.32, "2. Hard Filter", "Region, Faction,\nSize & Cap Rules", "#FEE2E2", "#B91C1C")
    _draw_box(ax, 0.41, 0.36, 0.19, 0.32, "3. Forward Batch RF", "Evaluate E_valid x S\nMean & Tree Spread", "#EDE9FE", "#6D28D9")
    _draw_box(ax, 0.63, 0.36, 0.18, 0.32, "4. Safe Gate & Score", "R_tail <= alpha_safe\nE[Qd], (1-u_b)Qb, Qn, Qc", "#E0F2FE", "#0369A1")
    _draw_box(ax, 0.84, 0.36, 0.14, 0.32, "5. Inverse Update", "Student-t Lik + BF\nRegime Switch h_c, h_b", "#DCFCE7", "#15803D")

    _draw_arrow(ax, 0.19, 0.52, 0.22, 0.52)
    _draw_arrow(ax, 0.38, 0.52, 0.41, 0.52)
    _draw_arrow(ax, 0.60, 0.52, 0.63, 0.52)
    _draw_arrow(ax, 0.81, 0.52, 0.84, 0.52)

    fig.tight_layout()
    f2 = plots_dir / "fig2_caper_pipeline.png"
    fig.savefig(f2, dpi=220)
    plt.close(fig)
    files.append(f2.name)

    # Figure 3: Multi-Seed Baseline Comparison
    methods = [r["method"] for r in baselines]
    x = np.arange(len(methods))
    colors = ["#64748B"] * (len(methods) - 2) + ["#D97706", "#0284C7"]
    fig, axes = plt.subplots(1, 3, figsize=(15.0, 4.6))

    axes[0].bar(x, [r["mean_difficulty_mismatch"] for r in baselines], yerr=[r["mean_difficulty_mismatch_std"] for r in baselines], capsize=3, color=colors)
    axes[0].set_title("True Difficulty Mismatch (Lower Better)")
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(methods, rotation=28, ha="right", fontsize=7.5)
    axes[0].grid(axis="y", alpha=0.3)

    axes[1].bar(x, [r["skill_mae"] for r in baselines], color=colors)
    axes[1].set_title("Skill Estimation MAE (Lower Better)")
    axes[1].set_xticks(x)
    axes[1].set_xticklabels(methods, rotation=28, ha="right", fontsize=7.5)
    axes[1].grid(axis="y", alpha=0.3)

    axes[2].bar(x, [r["consecutive_cosine_similarity"] for r in baselines], yerr=[r["consecutive_cosine_similarity_std"] for r in baselines], capsize=3, color=colors)
    axes[2].set_title("Consecutive Similarity (Lower Better)")
    axes[2].set_xticks(x)
    axes[2].set_xticklabels(methods, rotation=28, ha="right", fontsize=7.5)
    axes[2].grid(axis="y", alpha=0.3)

    fig.suptitle(f"Multi-Seed Baseline Comparison ({baselines[0]['n_seeds']} Seeds, Ground-Truth Metrics)", fontsize=12, fontweight="bold")
    fig.tight_layout()
    f3 = plots_dir / "fig3_baseline_comparison.png"
    fig.savefig(f3, dpi=220)
    plt.close(fig)
    files.append(f3.name)

    # Figure 4: Playstyle Shift Isolation (BRS-EC vs CC-MOR)
    trace = exp4["shift_trace"]
    steps = np.array([t["step"] for t in trace])
    brs_beh = np.array([t["brs_behaviour_mae"] for t in trace])
    brs_beh_sd = np.array([t["brs_behaviour_mae_std"] for t in trace])
    brs_sk = np.array([t["brs_skill_mae"] for t in trace])
    cc_sk = np.array([t["cc_skill_mae"] for t in trace])

    fig, ax = plt.subplots(figsize=(8.8, 4.2))
    ax.plot(steps, brs_beh, marker="o", linewidth=2, color="#0284C7", label="BRS-EC Playstyle MAE")
    ax.fill_between(steps, np.clip(brs_beh - brs_beh_sd, 0, 1), np.clip(brs_beh + brs_beh_sd, 0, 1), color="#0284C7", alpha=0.14)
    ax.plot(steps, brs_sk, marker="^", linewidth=2, color="#16A34A", label="BRS-EC Skill MAE (Isolated)")
    ax.plot(steps, cc_sk, marker="s", linestyle="--", linewidth=1.8, color="#D97706", label="CC-MOR Skill MAE (Coupled)")
    ax.axvline(x=12, color="#DC2626", linestyle="--", linewidth=1.8, label="Abrupt Playstyle Shift (Step 12)")
    ax.set_xlabel("Encounter Step")
    ax.set_ylabel("Mean Absolute Error [0, 1]")
    ax.set_title(f"Decoupled Playstyle-Shift Adaptation ({exp4['n_seeds']} Seeds)")
    ax.legend(fontsize=8.5)
    ax.grid(alpha=0.3)
    fig.tight_layout()
    f4 = plots_dir / "fig4_playstyle_shift.png"
    fig.savefig(f4, dpi=220)
    plt.close(fig)
    files.append(f4.name)

    # Figure 5: Ablation Study
    variants = [r["variant"] for r in ablations]
    ax_x = np.arange(len(variants))
    fig, axes = plt.subplots(1, 2, figsize=(12.2, 4.4))
    axes[0].bar(ax_x, [r["full_difficulty_mismatch"] for r in ablations], yerr=[r["full_difficulty_mismatch_std"] for r in ablations], capsize=3, color="#6D28D9")
    axes[0].set_title("True Difficulty Mismatch (Lower Better)")
    axes[0].set_xticks(ax_x)
    axes[0].set_xticklabels(variants, rotation=22, ha="right", fontsize=7.8)
    axes[0].grid(axis="y", alpha=0.3)

    axes[1].bar(ax_x, [r["consecutive_cosine_similarity"] for r in ablations], yerr=[r["consecutive_cosine_similarity_std"] for r in ablations], capsize=3, color="#0D9488")
    axes[1].set_title("Consecutive Cosine Similarity (Lower Better)")
    axes[1].set_xticks(ax_x)
    axes[1].set_xticklabels(variants, rotation=22, ha="right", fontsize=7.8)
    axes[1].grid(axis="y", alpha=0.3)

    fig.suptitle(f"BRS-EC Component Ablation ({ablations[0]['n_seeds']} Seeds, Equal Horizon)", fontsize=12, fontweight="bold")
    fig.tight_layout()
    f5 = plots_dir / "fig5_ablation_study.png"
    fig.savefig(f5, dpi=220)
    plt.close(fig)
    files.append(f5.name)

    # Figure 6: Unseen-Player ML Difficulty Estimation Comparison
    if ml_metrics_path.exists():
        ml = json.loads(ml_metrics_path.read_text(encoding="utf-8"))["metrics"]
        m_names = ["Static Weight Sum", "Ridge Linear", "Random Forest", "Gradient Boosting"]
        m_keys = ["baseline_weight_sum", "linear", "random_forest", "gradient_boosting"]
        rmses = [ml[k]["test_rmse"] for k in m_keys]
        r2s = [ml[k]["test_r2"] for k in m_keys]

        fig, axes = plt.subplots(1, 2, figsize=(10.5, 3.8))
        mx = np.arange(len(m_names))
        axes[0].bar(mx, rmses, color=["#64748B", "#0284C7", "#16A34A", "#0D9488"])
        axes[0].set_title("Held-Out Test RMSE (Lower Better)")
        axes[0].set_xticks(mx)
        axes[0].set_xticklabels(m_names, rotation=15, ha="right", fontsize=8.5)
        axes[0].grid(axis="y", alpha=0.3)

        axes[1].bar(mx, r2s, color=["#DC2626", "#0284C7", "#16A34A", "#0D9488"])
        axes[1].axhline(0.0, color="#0F172A", linewidth=0.9)
        axes[1].set_title("Held-Out Test R^2 (Higher Better)")
        axes[1].set_xticks(mx)
        axes[1].set_xticklabels(m_names, rotation=15, ha="right", fontsize=8.5)
        axes[1].grid(axis="y", alpha=0.3)

        fig.suptitle("Player-Grouped Difficulty Estimation on 9 Unseen Test Players", fontsize=11.5, fontweight="bold")
        fig.tight_layout()
        f6 = plots_dir / "fig6_ml_difficulty_comparison.png"
        fig.savefig(f6, dpi=220)
        plt.close(fig)
        files.append(f6.name)

    return files


def run_all(n_seeds: int = 30, base_seed: int = 1000, n_encounters: int = 30) -> dict[str, object]:
    results_dir = ROOT / "experiments" / "results"
    results_dir.mkdir(parents=True, exist_ok=True)
    plots_dir = results_dir / "plots"

    seeds = [base_seed + 137 * i for i in range(n_seeds)]
    sim = EncounterSimulator()
    ml_model = _load_ml_model()

    t_start = time.perf_counter()
    baselines, sample_df, baseline_pvals = run_multiseed_baselines(
        sim, ml_model, seeds=seeds, n_encounters=n_encounters
    )
    sample_df.to_csv(results_dir / "baseline_simulation_logs.csv", index=False)

    exp4 = run_experiment_4_calibration_and_shift(sim, ml_model, seeds=seeds)
    ablations, ablation_pvals = run_experiment_6_and_7_ablations(
        sim, ml_model, seeds=seeds, n_encounters=n_encounters
    )
    exp8 = run_experiment_8_performance(sim, ml_model, seed=base_seed)
    exp9 = run_experiment_9_sensitivity(ml_model, seeds=seeds)

    plots = generate_all_figures(
        baselines=baselines,
        ablations=ablations,
        exp4=exp4,
        ml_metrics_path=ROOT / "models" / "difficulty_model" / "difficulty_metrics.json",
        plots_dir=plots_dir,
    )

    summary = {
        "seed": base_seed,
        "seeds": seeds,
        "n_seeds": n_seeds,
        "n_encounters_per_player": n_encounters,
        "n_archetypes": 8,
        "algorithm_version": BrsecEngine.algorithm_version,
        "ml_difficulty_model_used": ml_model is not None,
        "total_runtime_sec": round(time.perf_counter() - t_start, 2),
        "baselines": baselines,
        "baseline_wilcoxon_p_vs_brsec": baseline_pvals,
        "ablations": ablations,
        "ablation_wilcoxon_p_vs_full": ablation_pvals,
        "experiments": {
            "adaptation": exp4,
            "performance": exp8,
            "sensitivity": exp9,
            "plots": plots,
        },
    }
    (results_dir / "experiment_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seeds", type=int, default=30)
    parser.add_argument("--encounters", type=int, default=30)
    args = parser.parse_args()
    out = run_all(n_seeds=args.seeds, n_encounters=args.encounters)
    print(json.dumps({
        "n_seeds": out["n_seeds"],
        "total_runtime_sec": out["total_runtime_sec"],
        "baselines": out["baselines"],
        "ablations": out["ablations"],
        "performance": out["experiments"]["performance"],
    }, indent=2))
