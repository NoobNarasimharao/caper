"""Phase 6 Stage D: Independent unrounded statistical re-analysis of Phase 5 raw per-seed CSV."""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import wilcoxon

ROOT = Path(__file__).resolve().parents[3]


def _bootstrap_ci(d: np.ndarray, seed: int = 2026, n_boot: int = 5000) -> list[float]:
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(d), size=(n_boot, len(d)))
    means = d[idx].mean(axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    return [float(lo), float(hi)]


def _hedges_g_paired(d: np.ndarray) -> float:
    n = len(d)
    sd = float(np.std(d, ddof=1))
    if sd < 1e-12:
        return 0.0
    j = 1.0 - 3.0 / max(4 * n - 9, 1)
    return float((np.mean(d) / sd) * j)


def _cliffs_delta(x: np.ndarray, y: np.ndarray) -> float:
    gt = int(np.sum(x[:, None] > y[None, :]))
    lt = int(np.sum(x[:, None] < y[None, :]))
    return float((gt - lt) / (len(x) * len(y)))


def _holm(pvals: list[tuple[str, float]]) -> dict[str, float]:
    ordered = sorted(pvals, key=lambda t: t[1])
    m = len(ordered)
    out: dict[str, float] = {}
    rmax = 0.0
    for r, (k, p) in enumerate(ordered):
        adj = min(1.0, (m - r) * p)
        rmax = max(rmax, adj)
        out[k] = rmax
    return out


def main() -> None:
    df = pd.read_csv(ROOT / "experiments/results_v5/independent_50seed_per_seed.csv")
    assert len(df) == 750 and df["seed"].nunique() == 50 and df["method"].nunique() == 15

    # Exact distributional summaries per method
    dist_summary: dict[str, dict[str, dict[str, float]]] = {}
    for m, grp in df.groupby("method"):
        dist_summary[str(m)] = {}
        for col in ["diff_mismatch", "cold_mismatch", "steady_mismatch", "overload_violation", "flow_hit", "unique_per_player", "fallback_rate", "skill_mae", "h2_rate"]:
            arr = grp[col].to_numpy(dtype=np.float64)
            dist_summary[str(m)][col] = {
                "mean": float(np.mean(arr)),
                "median": float(np.median(arr)),
                "sd": float(np.std(arr, ddof=1)),
                "iqr": float(np.percentile(arr, 75) - np.percentile(arr, 25)),
                "min": float(np.min(arr)),
                "max": float(np.max(arr)),
            }

    # Exact paired unrounded Wilcoxon tests (adaptive_bh_brs_frozen vs comparators)
    focus = "adaptive_bh_brs_frozen"
    comparators = [
        "brs_ec_cal_h1",
        "always_h2_bh_brs",
        "continuous_dda_em_irt",
        "continuous_dda_heuristic",
        "warm_fbca",
        "warm_d_linucb",
        "warm_thompson_sampling",
        "feature_shared_linucb",
    ]
    metrics = ["diff_mismatch", "cold_mismatch", "steady_mismatch", "overload_violation", "flow_hit", "unique_per_player", "skill_mae"]

    df_f = df[df["method"] == focus].sort_values("seed")
    raw_p: list[tuple[str, float]] = []
    comparisons: dict[str, dict[str, dict[str, object]]] = {}

    for comp in comparators:
        df_c = df[df["method"] == comp].sort_values("seed")
        assert np.array_equal(df_f["seed"].to_numpy(), df_c["seed"].to_numpy())
        comparisons[comp] = {}
        for col in metrics:
            x = df_f[col].to_numpy(dtype=np.float64)
            y = df_c[col].to_numpy(dtype=np.float64)
            d = x - y
            if np.allclose(d, 0.0):
                p_val = 1.0
                stat = 0.0
            else:
                res = wilcoxon(d, zero_method="wilcox", alternative="two-sided")
                stat = float(res.statistic)
                p_val = float(res.pvalue)
            key = f"{comp}::{col}"
            raw_p.append((key, p_val))
            comparisons[comp][col] = {
                "mean_adaptive": float(np.mean(x)),
                "mean_comparator": float(np.mean(y)),
                "mean_diff": float(np.mean(d)),
                "median_diff": float(np.median(d)),
                "sd_diff": float(np.std(d, ddof=1)),
                "boot_ci95_diff": _bootstrap_ci(d),
                "wilcoxon_stat": stat,
                "wilcoxon_p_exact": p_val,
                "hedges_g_paired": _hedges_g_paired(d),
                "cliffs_delta": _cliffs_delta(x, y),
                "n_seeds_adaptive_lower": int(np.sum(d < 0)),
                "n_seeds_ties": int(np.sum(np.isclose(d, 0.0))),
                "n_seeds_adaptive_higher": int(np.sum(d > 0)),
            }

    holm_adj = _holm(raw_p)
    for k, padj in holm_adj.items():
        comp, col = k.split("::")
        comparisons[comp][col]["holm_p_exact"] = padj

    # Check exact Shapiro-like skewness & normality check not required for Wilcoxon;
    # Check minimum achievable two-sided p for N=50: 2 / 2^50
    min_exact_p = 2.0 / (2.0 ** 50)
    out = {
        "n_seeds": 50,
        "min_achievable_exact_two_sided_p": min_exact_p,
        "n_family_tests": len(raw_p),
        "dist_summary": dist_summary,
        "paired_comparisons": comparisons,
    }
    out_path = ROOT / "research/phase6/statistics/phase5_independent_reanalysis.json"
    out_path.write_text(json.dumps(out, indent=2), encoding="utf-8")

    print("Independent reanalysis complete. Key exact comparisons vs adaptive_bh_brs_frozen:")
    for comp in ["brs_ec_cal_h1", "always_h2_bh_brs", "continuous_dda_em_irt", "continuous_dda_heuristic", "warm_fbca"]:
        r = comparisons[comp]["diff_mismatch"]
        print(f"  vs {comp:24s} diff={r['mean_diff']:+.5f} p_exact={r['wilcoxon_p_exact']:.3e} holm={r['holm_p_exact']:.3e} g={r['hedges_g_paired']:+.3f} wins={r['n_seeds_adaptive_lower']}/50")
    rc = comparisons["brs_ec_cal_h1"]["cold_mismatch"]
    print(f"  COLD vs brs_ec_cal_h1     diff={rc['mean_diff']:+.5f} p_exact={rc['wilcoxon_p_exact']:.3e} holm={rc['holm_p_exact']:.3e} g={rc['hedges_g_paired']:+.3f} wins={rc['n_seeds_adaptive_lower']}/50")
    rs = comparisons["brs_ec_cal_h1"]["steady_mismatch"]
    print(f"  STDY vs brs_ec_cal_h1     diff={rs['mean_diff']:+.5f} p_exact={rs['wilcoxon_p_exact']:.3e} holm={rs['holm_p_exact']:.3e} g={rs['hedges_g_paired']:+.3f} wins={rs['n_seeds_adaptive_lower']}/50")


if __name__ == "__main__":
    main()
