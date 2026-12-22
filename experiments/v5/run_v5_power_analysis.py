"""Phase 5 Statistical Power Analysis & T=6 vs T=12 vs T=24 Condition Length Verification."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.stats import norm, t as student_t, nct

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from experiments.v5.v5_common import (
    V3MatchedContinuousDDABaseline,
    extended_seed_metrics,
    hedges_g_paired,
    simulate_cohort_with_extra,
)
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import build_extended_player_cohort
from simulation.simulator import EncounterSimulator


def paired_t_power(n: int, d: float, alpha: float = 0.05) -> float:
    """Exact two-sided paired t-test power via non-central Student-t distribution (with NaN overflow guard)."""
    df = max(n - 1, 1)
    crit = float(student_t.ppf(1.0 - alpha / 2.0, df))
    nc = abs(d) * math.sqrt(n)
    p_upper = float(nct.sf(crit, df, nc))
    p_lower = float(nct.cdf(-crit, df, nc))
    if math.isnan(p_upper) or math.isnan(p_lower):
        # High-noncentrality exact asymptotic fallback
        z_crit = float(norm.ppf(1.0 - alpha / 2.0))
        return float(norm.sf(z_crit - nc) + norm.cdf(-z_crit - nc))
    return p_upper + p_lower


def mde_for_power(n: int, target_power: float = 0.80, alpha: float = 0.05) -> float:
    """Minimum detectable paired standardized effect size d_z via bisection."""
    lo, hi = 0.01, 1.5
    while paired_t_power(n, hi, alpha=alpha) < target_power and hi < 5.0:
        hi *= 1.5
    for _ in range(50):
        mid = 0.5 * (lo + hi)
        if paired_t_power(n, mid, alpha=alpha) >= target_power:
            hi = mid
        else:
            lo = mid
    return round(hi, 4)


def required_n_for_effect(d: float, target_power: float = 0.80, alpha: float = 0.05) -> int:
    for n in range(6, 500):
        if paired_t_power(n, d, alpha=alpha) >= target_power:
            return n
    return 500


def wilcoxon_adjusted_n(n_t: int) -> int:
    """Pitman Asymptotic Relative Efficiency (3/pi = 0.9549) adjustment for Wilcoxon signed-rank under normality."""
    return int(math.ceil(n_t / (3.0 / math.pi)))


def main() -> None:
    out_dir = ROOT / "experiments" / "results_v5"
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Exact paired-design power tables across alpha=0.05 and Holm-adjusted 3-arm comparison alpha=0.0167
    sample_sizes = [12, 18, 24, 30, 36, 48, 60]
    effect_grid = [0.30, 0.40, 0.50, 0.65, 0.80]
    power_table = []
    for n in sample_sizes:
        row = {
            "n_participants": n,
            "mde_alpha05_p80": mde_for_power(n, 0.80, 0.05),
            "mde_holm3_alpha0167_p80": mde_for_power(n, 0.80, 0.05 / 3.0),
            "power_by_dz_alpha05": {str(d): round(paired_t_power(n, d, 0.05), 4) for d in effect_grid},
            "power_by_dz_holm3": {str(d): round(paired_t_power(n, d, 0.05 / 3.0), 4) for d in effect_grid},
        }
        power_table.append(row)

    sample_size_req = []
    for d in [0.25, 0.35, 0.40, 0.50, 0.60, 0.65, 0.80]:
        n_05 = required_n_for_effect(d, 0.80, 0.05)
        n_h3 = required_n_for_effect(d, 0.80, 0.05 / 3.0)
        sample_size_req.append(
            {
                "effect_dz": d,
                "n_paired_t_alpha05": n_05,
                "n_wilcoxon_alpha05": wilcoxon_adjusted_n(n_05),
                "n_paired_t_holm3": n_h3,
                "n_wilcoxon_holm3": wilcoxon_adjusted_n(n_h3),
                "multiple_of_6_recommended": int(math.ceil(wilcoxon_adjusted_n(n_h3) / 6.0) * 6),
            }
        )

    # 2. Evaluate Human-Study Horizon Length Sufficiency: T in {6, 12, 24} across Study Conditions A, B, C (20 seeds)
    env = SimulationEnvironment()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    ood = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    outcome = ProbabilisticOutcomeModel(env.library)
    ce = CompositionConstraintEngine(env.library)
    arch = env.library.list_ids()

    cond_A = V3MatchedContinuousDDABaseline(env.library, ml_v3)
    cond_B = AdaptiveBhBrsEngine(
        library=env.library,
        ml_model_v3=ml_v3,
        ood_wrapper=ood,
        belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
        selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h1"),
    )
    cond_C = AdaptiveBhBrsEngine(
        library=env.library,
        ml_model_v3=ml_v3,
        ood_wrapper=ood,
        belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
        selector_config=AdaptiveBhBrsConfig.frozen_v4(),
    )
    engines = {"A_ContinuousDDA": cond_A, "B_BRS_EC_Cal_H1": cond_B, "C_Adaptive_BH_BRS": cond_C}

    t_analysis = {}
    for T in (6, 12, 24):
        per_cond = {k: [] for k in engines}
        for s in range(2200, 2220):
            for cname, eng in engines.items():
                agents = build_extended_player_cohort()
                logs, horizons = simulate_cohort_with_extra(env, outcome, eng, agents, n_encounters_per_agent=T, base_seed=s, dwell_steps=6)
                df = EncounterSimulator.logs_to_dataframe(logs)
                per_cond[cname].append(extended_seed_metrics(logs, df, horizons, arch, ce, env))

        c_mm = [r["diff_mismatch"] for r in per_cond["C_Adaptive_BH_BRS"]]
        b_mm = [r["diff_mismatch"] for r in per_cond["B_BRS_EC_Cal_H1"]]
        a_mm = [r["diff_mismatch"] for r in per_cond["A_ContinuousDDA"]]
        c_ov = [r["overload_violation"] for r in per_cond["C_Adaptive_BH_BRS"]]
        a_ov = [r["overload_violation"] for r in per_cond["A_ContinuousDDA"]]
        c_h2 = [r["h2_rate"] for r in per_cond["C_Adaptive_BH_BRS"]]

        t_analysis[f"T={T}"] = {
            "encounters_per_condition": T,
            "C_h2_activation_rate": round(float(np.mean(c_h2)), 4),
            "C_vs_B_mismatch_diff": round(float(np.mean(np.asarray(c_mm) - np.asarray(b_mm))), 5),
            "C_vs_B_mismatch_dz": round(float(np.mean(np.asarray(c_mm) - np.asarray(b_mm)) / max(float(np.std(np.asarray(c_mm) - np.asarray(b_mm), ddof=1)), 1e-9)), 4),
            "C_vs_A_mismatch_diff": round(float(np.mean(np.asarray(c_mm) - np.asarray(a_mm))), 5),
            "C_vs_A_overload_diff": round(float(np.mean(np.asarray(c_ov) - np.asarray(a_ov))), 5),
            "means": {
                cname: {
                    m: round(float(np.mean([r[m] for r in per_cond[cname]])), 5)
                    for m in ("diff_mismatch", "overload_violation", "flow_hit", "unique_per_player", "h2_rate")
                }
                for cname in engines
            },
        }

    report = {
        "power_by_sample_size": power_table,
        "required_n_by_effect_size": sample_size_req,
        "crossover_block_length_study_conditions": t_analysis,
    }
    (out_dir / "power_analysis_results.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("Power analysis & T in {6,12,24} condition check complete.")
    for k, v in t_analysis.items():
        print(f"{k}: H2_rate={v['C_h2_activation_rate']}, C-B mm={v['C_vs_B_mismatch_diff']}, C-A mm={v['C_vs_A_mismatch_diff']}, C-A ov={v['C_vs_A_overload_diff']}")


if __name__ == "__main__":
    main()
