"""Phase 5 Independent 50-Seed Evaluation Benchmark (Seeds 2000..2049).

Evaluates non-oracle baselines, contextual bandits, oracle historical baselines (tagged),
and the CAPER Bayesian family (BRS-EC-Cal H=1, Always H=2, Frozen Adaptive BH-BRS)
on 50 disjoint held-out test seeds never used in EM-IRT training or Stage 3-5 tuning.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.brs_ec import BrsecEngine
from algorithm.caper import CaperEngine
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from experiments.baselines.generators import (
    ContinuousDDABaseline,
    FeatureSharedLinUCB,
    FixedEncounterBaseline,
    UniformRandomBaseline,
)
from experiments.v3.baselines_v3 import (
    WarmDLinUCBBaseline,
    WarmFBCABaseline,
    load_observable_training_subset,
)
from experiments.v3.run_v3_suite import (
    _bootstrap_ci95,
    _cliffs_delta,
    _holm_bonferroni_list,
    _paired_wilcoxon_p,
)
from experiments.v5.v5_common import (
    V3MatchedContinuousDDABaseline,
    WarmThompsonSamplingBanditBaseline,
    bootstrap_diff_ci95,
    extended_seed_metrics,
    hedges_g_paired,
    simulate_cohort_with_extra,
)
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import build_extended_player_cohort
from simulation.simulator import EncounterSimulator


_WORKER_STATE: dict[str, object] = {}


def _init_worker() -> None:
    """Initialize heavy shared models once per worker process."""
    env = SimulationEnvironment()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    ml_v2 = MLDifficultyModel.load(ROOT / "models" / "difficulty_model" / "difficulty_regressor.pkl")
    obs_train = load_observable_training_subset(seed=123)
    ood_wrapper = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    _WORKER_STATE["env"] = env
    _WORKER_STATE["outcome"] = ProbabilisticOutcomeModel(env.library)
    _WORKER_STATE["ml_v3"] = ml_v3
    _WORKER_STATE["ml_v2"] = ml_v2
    _WORKER_STATE["obs_train"] = obs_train
    _WORKER_STATE["ood_wrapper"] = ood_wrapper
    _WORKER_STATE["constraint_engine"] = CompositionConstraintEngine(env.library)


METHOD_META: dict[str, dict[str, str]] = {
    "fixed": {"group": "non_oracle_naive", "label": "Fixed Encounter"},
    "random": {"group": "non_oracle_naive", "label": "Uniform Random"},
    "continuous_dda_heuristic": {"group": "non_oracle_dda", "label": "Continuous DDA (Heuristic)"},
    "continuous_dda_em_irt": {"group": "non_oracle_dda", "label": "Continuous DDA (EM-IRT Matched)"},
    "feature_shared_linucb": {"group": "non_oracle_bandit", "label": "Cold Feature-Shared LinUCB"},
    "warm_d_linucb": {"group": "non_oracle_bandit", "label": "Warm D-LinUCB"},
    "warm_fbca": {"group": "non_oracle_bandit", "label": "Warm FBCA (GP-UCB)"},
    "warm_thompson_sampling": {"group": "non_oracle_bandit", "label": "Warm Thompson Sampling"},
    "cc_mor_oracle": {"group": "oracle_historical", "label": "CC-MOR v0.1 (Oracle RF)"},
    "brs_ec_oracle": {"group": "oracle_historical", "label": "BRS-EC v0.2 (Oracle RF)"},
    "continuous_dda_oracle": {"group": "oracle_historical", "label": "Continuous DDA (Oracle RF)"},
    "brs_ec_cal_h1": {"group": "non_oracle_caper", "label": "BRS-EC-Cal H=1 (Control)"},
    "always_h2_bh_brs": {"group": "non_oracle_caper", "label": "Always H=2 BH-BRS"},
    "adaptive_bh_brs_frozen": {"group": "non_oracle_caper", "label": "Adaptive BH-BRS v0.4 (Frozen, Anchor=True)"},
    "adaptive_bh_brs_no_anchor": {"group": "non_oracle_sensitivity", "label": "Adaptive BH-BRS v0.4 (Anchor=False Sensitivity)"},
}


def _build_generators(method_names: list[str]) -> dict[str, object]:
    env: SimulationEnvironment = _WORKER_STATE["env"]  # type: ignore[assignment]
    ml_v3: CalibratedDifficultyModelV3 = _WORKER_STATE["ml_v3"]  # type: ignore[assignment]
    ml_v2: MLDifficultyModel = _WORKER_STATE["ml_v2"]  # type: ignore[assignment]
    obs_train = _WORKER_STATE["obs_train"]  # type: ignore[assignment]
    ood_wrapper: OodCalibrationWrapper = _WORKER_STATE["ood_wrapper"]  # type: ignore[assignment]

    gens: dict[str, object] = {}
    for m in method_names:
        if m == "fixed":
            gens[m] = FixedEncounterBaseline(library=env.library)
        elif m == "random":
            gens[m] = UniformRandomBaseline(library=env.library)
        elif m == "continuous_dda_heuristic":
            gens[m] = ContinuousDDABaseline(library=env.library, ml_model=None)
        elif m == "continuous_dda_em_irt":
            gens[m] = V3MatchedContinuousDDABaseline(library=env.library, ml_v3=ml_v3)
        elif m == "feature_shared_linucb":
            gens[m] = FeatureSharedLinUCB(library=env.library)
        elif m == "warm_d_linucb":
            gens[m] = WarmDLinUCBBaseline(library=env.library, offline_obs=obs_train)
        elif m == "warm_fbca":
            gens[m] = WarmFBCABaseline(library=env.library, offline_obs=obs_train)
        elif m == "warm_thompson_sampling":
            gens[m] = WarmThompsonSamplingBanditBaseline(library=env.library, offline_obs=obs_train)
        elif m == "cc_mor_oracle":
            gens[m] = CaperEngine(library=env.library, ml_difficulty_model=ml_v2)
        elif m == "brs_ec_oracle":
            gens[m] = BrsecEngine(library=env.library, ml_difficulty_model=ml_v2)
        elif m == "continuous_dda_oracle":
            gens[m] = ContinuousDDABaseline(library=env.library, ml_model=ml_v2)
        elif m == "brs_ec_cal_h1":
            gens[m] = AdaptiveBhBrsEngine(
                library=env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=ood_wrapper,
                belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
                selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h1"),
                algorithm_version="caper-brsec-cal-h1-v0.4.0",
            )
        elif m == "always_h2_bh_brs":
            gens[m] = AdaptiveBhBrsEngine(
                library=env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=ood_wrapper,
                belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
                selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h2"),
                algorithm_version="caper-always-h2-v0.4.0",
            )
        elif m == "adaptive_bh_brs_frozen":
            gens[m] = AdaptiveBhBrsEngine(
                library=env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=ood_wrapper,
                belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
                selector_config=AdaptiveBhBrsConfig.frozen_v4(),
                algorithm_version="caper-bhbrs-v0.4.0",
            )
        elif m == "adaptive_bh_brs_no_anchor":
            gens[m] = AdaptiveBhBrsEngine(
                library=env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=ood_wrapper,
                belief_config=BeliefConfigV4(preserve_anchor=False),
                selector_config=AdaptiveBhBrsConfig.frozen_v4(),
                algorithm_version="caper-bhbrs-noanchor",
            )
        else:
            raise ValueError(f"Unknown method: {m}")
    return gens


def _run_seed_task(task: tuple[int, list[str], int]) -> tuple[int, dict[str, dict[str, float]]]:
    seed, method_names, n_encounters = task
    env: SimulationEnvironment = _WORKER_STATE["env"]  # type: ignore[assignment]
    outcome_model: ProbabilisticOutcomeModel = _WORKER_STATE["outcome"]  # type: ignore[assignment]
    ce: CompositionConstraintEngine = _WORKER_STATE["constraint_engine"]  # type: ignore[assignment]
    archetype_order = env.library.list_ids()
    gens = _build_generators(method_names)

    out: dict[str, dict[str, float]] = {}
    for m, gen in gens.items():
        agents = build_extended_player_cohort()
        logs, horizons = simulate_cohort_with_extra(
            env=env,
            outcome_model=outcome_model,
            generator=gen,
            agents=agents,
            n_encounters_per_agent=n_encounters,
            base_seed=seed,
            dwell_steps=6,
        )
        df = EncounterSimulator.logs_to_dataframe(logs)
        out[m] = extended_seed_metrics(logs, df, horizons, archetype_order, ce, env)
    return seed, out


def _summarize_bucket(seed_rows: list[dict[str, float]]) -> dict[str, dict[str, float]]:
    keys = list(seed_rows[0].keys())
    summary: dict[str, dict[str, float]] = {}
    for k in keys:
        vals = [float(r[k]) for r in seed_rows]
        summary[k] = {
            "mean": round(float(np.mean(vals)), 5),
            "std": round(float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0, 5),
            "median": round(float(np.median(vals)), 5),
            "iqr": round(float(np.percentile(vals, 75) - np.percentile(vals, 25)), 5),
            "ci95": _bootstrap_ci95(vals, seed=42),
        }
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Phase 5 Independent 50-Seed Benchmark")
    parser.add_argument("--seed-start", type=int, default=2000)
    parser.add_argument("--n-seeds", type=int, default=50)
    parser.add_argument("--encounters", type=int, default=30)
    parser.add_argument("--workers", type=int, default=min(6, max(1, (os.cpu_count() or 4) // 2)))
    parser.add_argument("--out-dir", default=str(ROOT / "experiments" / "results_v5"))
    args = parser.parse_args()

    t0 = time.perf_counter()
    seeds = list(range(args.seed_start, args.seed_start + args.n_seeds))
    method_names = list(METHOD_META.keys())
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    per_seed_by_method: dict[str, list[dict[str, float]]] = {m: [] for m in method_names}
    seed_results_map: dict[int, dict[str, dict[str, float]]] = {}

    if args.workers <= 1:
        _init_worker()
        for s in seeds:
            _, res = _run_seed_task((s, method_names, args.encounters))
            seed_results_map[s] = res
    else:
        with ProcessPoolExecutor(max_workers=args.workers, initializer=_init_worker) as pool:
            futs = [pool.submit(_run_seed_task, (s, method_names, args.encounters)) for s in seeds]
            for fut in as_completed(futs):
                s, res = fut.result()
                seed_results_map[s] = res

    csv_rows = []
    for s in seeds:
        for m in method_names:
            row = seed_results_map[s][m]
            per_seed_by_method[m].append(row)
            csv_rows.append({"seed": s, "method": m, "group": METHOD_META[m]["group"], **row})

    pd.DataFrame(csv_rows).to_csv(out_dir / "independent_50seed_per_seed.csv", index=False)

    summaries = {
        m: {
            "meta": METHOD_META[m],
            "metrics": _summarize_bucket(per_seed_by_method[m]),
        }
        for m in method_names
    }

    # Paired statistical comparisons with Holm-Bonferroni correction across core metrics & comparators
    focus_method = "adaptive_bh_brs_frozen"
    comparators = [
        "brs_ec_cal_h1",
        "always_h2_bh_brs",
        "warm_d_linucb",
        "warm_fbca",
        "warm_thompson_sampling",
        "continuous_dda_em_irt",
        "continuous_dda_heuristic",
        "adaptive_bh_brs_no_anchor",
    ]
    eval_metrics = [
        "diff_mismatch",
        "cold_mismatch",
        "steady_mismatch",
        "overload_violation",
        "flow_hit",
        "catastrophic",
        "unique_per_player",
        "skill_mae",
        "sat_proxy",
    ]

    raw_p_list: list[tuple[str, str, float | None]] = []
    paired_stats: dict[str, dict[str, dict[str, object]]] = {}
    for comp in comparators:
        paired_stats[comp] = {}
        for k in eval_metrics:
            a = [r[k] for r in per_seed_by_method[focus_method]]
            b = [r[k] for r in per_seed_by_method[comp]]
            p = _paired_wilcoxon_p(a, b)
            raw_p_list.append((comp, k, p))
            paired_stats[comp][k] = {
                "adaptive_mean": round(float(np.mean(a)), 5),
                "comparator_mean": round(float(np.mean(b)), 5),
                "mean_diff": round(float(np.mean(np.asarray(a) - np.asarray(b))), 5),
                "diff_ci95": bootstrap_diff_ci95(a, b, seed=42),
                "wilcoxon_p": None if p is None else round(p, 6),
                "cliffs_delta": _cliffs_delta(a, b),
                "hedges_g_paired": hedges_g_paired(a, b),
            }

    holm_map = _holm_bonferroni_list(raw_p_list)
    for (comp, k), padj in holm_map.items():
        paired_stats[comp][k]["holm_p"] = None if padj is None else round(padj, 6)

    wall_s = time.perf_counter() - t0
    report = {
        "protocol": "phase5_independent_evaluation",
        "seed_range": [seeds[0], seeds[-1]],
        "n_seeds": len(seeds),
        "players_per_seed": 8,
        "encounters_per_player": args.encounters,
        "total_encounters_per_method": len(seeds) * 8 * args.encounters,
        "workers": args.workers,
        "wall_time_sec": round(wall_s, 2),
        "summaries": summaries,
        "paired_comparisons_vs_adaptive_frozen": paired_stats,
    }
    (out_dir / "independent_50seed_benchmark.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"Completed 50-seed evaluation in {wall_s:.1f}s")
    for m in method_names:
        sm = summaries[m]["metrics"]
        print(
            f"{m:26s} | mm={sm['diff_mismatch']['mean']:.4f} cold={sm['cold_mismatch']['mean']:.4f} "
            f"over={sm['overload_violation']['mean']:.4f} fb={sm['fallback_rate']['mean']:.4f} "
            f"uniq={sm['unique_per_player']['mean']:.2f} h2={sm['h2_rate']['mean']:.3f}"
        )


if __name__ == "__main__":
    main()
