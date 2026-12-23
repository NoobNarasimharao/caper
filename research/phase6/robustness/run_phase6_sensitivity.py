"""Phase 6 Stage G: One-at-a-time hyperparameter sensitivity sweep (disjoint seeds 3100..3109)."""
from __future__ import annotations

import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from experiments.v5.run_v5_ablations_and_generalization import MultiJumpPlayerAgent
from experiments.v5.v5_common import extended_seed_metrics, simulate_cohort_with_extra
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import build_extended_player_cohort
from simulation.simulator import EncounterSimulator

_S: dict[str, object] = {}


def _init() -> None:
    env = SimulationEnvironment()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models/difficulty_model_v3/difficulty_em_irt_v3.pkl")
    ood = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    _S["env"] = env
    _S["ml_v3"] = ml_v3
    _S["ood"] = ood
    _S["outcome"] = ProbabilisticOutcomeModel(env.library)
    _S["ce"] = CompositionConstraintEngine(env.library)


def _eval_cfg(seed: int, bcfg: BeliefConfigV4, scfg: AdaptiveBhBrsConfig, jumps: bool = False) -> dict[str, float]:
    env: SimulationEnvironment = _S["env"]  # type: ignore[assignment]
    eng = AdaptiveBhBrsEngine(
        library=env.library,
        ml_model_v3=_S["ml_v3"],  # type: ignore[arg-type]
        ood_wrapper=_S["ood"],  # type: ignore[arg-type]
        belief_config=bcfg,
        selector_config=scfg,
    )
    base = build_extended_player_cohort()
    agents = [MultiJumpPlayerAgent(a.agent_id, a.archetype_label, a.params) for a in base] if jumps else base
    logs, hs = simulate_cohort_with_extra(env, _S["outcome"], eng, agents, n_encounters_per_agent=30, base_seed=seed, dwell_steps=6)  # type: ignore[arg-type]
    df = EncounterSimulator.logs_to_dataframe(logs)
    return extended_seed_metrics(logs, df, hs, env.library.list_ids(), _S["ce"], env)  # type: ignore[arg-type]


def _run_seed(seed: int) -> tuple[int, dict[str, list[dict[str, object]]]]:
    out: dict[str, list[dict[str, object]]] = {}

    def _base_b():
        return BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5)

    # 1. skill_hazard under nominal AND jumps
    for tag, is_j in [("skill_hazard_nominal", False), ("skill_hazard_jumps", True)]:
        rows = []
        for h in [0.0, 0.01, 0.045, 0.10, 0.20, 0.35]:
            b = BeliefConfigV4(skill_hazard=h, preserve_anchor=True, anchor_min_log_weight=-7.5)
            rows.append({"value": h, **_eval_cfg(seed, b, AdaptiveBhBrsConfig.frozen_v4(), jumps=is_j)})
        out[tag] = rows

    # 2. alpha_overload
    out["alpha_overload"] = [
        {"value": a, **_eval_cfg(seed, _base_b(), AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4, shift_prob_threshold=0.20, alpha_overload=a))}
        for a in [0.05, 0.10, 0.20, 0.35, 0.50, 1.00]
    ]
    # 3. lookahead_gamma
    out["lookahead_gamma"] = [
        {"value": g, **_eval_cfg(seed, _base_b(), AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4, shift_prob_threshold=0.20, lookahead_gamma=g))}
        for g in [0.0, 0.10, 0.25, 0.50, 1.00]
    ]
    # 4. shift_prob_threshold
    out["shift_prob_threshold"] = [
        {"value": t, **_eval_cfg(seed, _base_b(), AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4, shift_prob_threshold=t))}
        for t in [0.05, 0.10, 0.20, 0.35, 0.50]
    ]
    # 5. diversity weight w_n
    out["w_n"] = [
        {"value": w, **_eval_cfg(seed, _base_b(), AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4, shift_prob_threshold=0.20, w_n=w))}
        for w in [0.0, 0.07, 0.14, 0.25, 0.40]
    ]
    # 6. cold_steps_limit
    out["cold_steps_limit"] = [
        {"value": c, **_eval_cfg(seed, _base_b(), AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=c, shift_prob_threshold=0.20))}
        for c in [0, 2, 4, 6, 8]
    ]
    return seed, out


def main() -> None:
    t0 = time.perf_counter()
    seeds = list(range(3100, 3110))
    workers = min(6, max(1, (os.cpu_count() or 4) // 2))
    by_seed: dict[int, dict[str, list[dict[str, object]]]] = {}
    with ProcessPoolExecutor(max_workers=workers, initializer=_init) as pool:
        futs = [pool.submit(_run_seed, s) for s in seeds]
        for fut in as_completed(futs):
            s, r = fut.result()
            by_seed[s] = r

    agg: dict[str, list[dict[str, object]]] = {}
    sweep_keys = list(by_seed[seeds[0]].keys())
    for sk in sweep_keys:
        n_vals = len(by_seed[seeds[0]][sk])
        rows = []
        for idx in range(n_vals):
            val = by_seed[seeds[0]][sk][idx]["value"]
            entry: dict[str, object] = {"value": val}
            for m in ["diff_mismatch", "cold_mismatch", "overload_violation", "unique_per_player", "h2_rate", "fallback_rate"]:
                arr = np.array([float(by_seed[s][sk][idx][m]) for s in seeds])
                entry[f"{m}_mean"] = float(np.mean(arr))
                entry[f"{m}_sd"] = float(np.std(arr, ddof=1))
            rows.append(entry)
        agg[sk] = rows

    out_dir = ROOT / "research/phase6/robustness"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = {"seeds": [seeds[0], seeds[-1]], "n_seeds": len(seeds), "elapsed_sec": round(time.perf_counter() - t0, 2), "sweeps": agg}
    (out_dir / "sensitivity_10seed_results.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"Sensitivity sweep completed in {time.perf_counter() - t0:.1f}s")
    for sk, rows in agg.items():
        print(f"  [{sk}]", [(r["value"], round(r["diff_mismatch_mean"], 4), round(r["overload_violation_mean"], 4), round(r["h2_rate_mean"], 3)) for r in rows])


if __name__ == "__main__":
    main()
