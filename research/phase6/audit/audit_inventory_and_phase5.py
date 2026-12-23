"""Phase 6 Stage A & Stage D helper: cross-check caper.db, Phase 5 JSON metrics, and manuscript numbers."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def audit_db() -> dict[str, int]:
    db = ROOT / "caper.db"
    out: dict[str, int] = {}
    if not db.exists():
        return out
    con = sqlite3.connect(str(db))
    cur = con.cursor()
    tables = [r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    for t in sorted(tables):
        out[t] = int(cur.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0])
    # Also check study_sessions automated flag breakdown if present
    if "study_sessions" in out and out["study_sessions"] > 0:
        cols = [r[1] for r in cur.execute("PRAGMA table_info(study_sessions)").fetchall()]
        if "is_automated_test" in cols:
            rows = cur.execute("SELECT is_automated_test, COUNT(*) FROM study_sessions GROUP BY is_automated_test").fetchall()
            out["_study_sessions_by_is_automated_test"] = {str(k): int(v) for k, v in rows}  # type: ignore[assignment]
    if "study_runtime_config" in out and out["study_runtime_config"] > 0:
        rows = cur.execute("SELECT * FROM study_runtime_config").fetchall()
        cols = [r[1] for r in cur.execute("PRAGMA table_info(study_runtime_config)").fetchall()]
        out["_study_runtime_config"] = [dict(zip(cols, r)) for r in rows]  # type: ignore[assignment]
    con.close()
    return out


def audit_phase5_numbers() -> None:
    b = json.loads((ROOT / "experiments/results_v5/independent_50seed_benchmark.json").read_text(encoding="utf-8"))
    print("=== PHASE 5 BENCHMARK SUMMARY (N=50 seeds) ===")
    for m, info in b["summaries"].items():
        mm = info["metrics"]["diff_mismatch"]
        cm = info["metrics"]["cold_mismatch"]
        sm = info["metrics"]["steady_mismatch"]
        ov = info["metrics"]["overload_violation"]
        fh = info["metrics"]["flow_hit"]
        fb = info["metrics"]["fallback_rate"]
        h2 = info["metrics"]["h2_rate"]
        un = info["metrics"]["unique_per_player"]
        print(
            f"{m:28s} mm={mm['mean']:.5f}+/-{mm['std']:.5f} cold={cm['mean']:.5f} "
            f"stdy={sm['mean']:.5f} ov={ov['mean']:.5f} fh={fh['mean']:.5f} "
            f"fb={fb['mean']:.5f} h2={h2['mean']:.4f} uniq={un['mean']:.2f}"
        )

    print("\n=== PAIRED COMPARISONS VS ADAPTIVE FROZEN ===")
    for comp in [
        "brs_ec_cal_h1",
        "always_h2_bh_brs",
        "continuous_dda_em_irt",
        "continuous_dda_heuristic",
        "warm_fbca",
        "warm_d_linucb",
        "warm_thompson_sampling",
    ]:
        p = b["paired_comparisons_vs_adaptive_frozen"][comp]["diff_mismatch"]
        print(
            f"vs {comp:26s} dmm={p['mean_diff']:+.5f} CI={p['diff_ci95']} "
            f"wilcox_p={p['wilcoxon_p']} holm_p={p['holm_p']} g={p['hedges_g_paired']} d={p['cliffs_delta']}"
        )

    print("\n=== COLD-START & STEADY-STATE: ADAPTIVE VS H1 ===")
    for k in ["cold_mismatch", "steady_mismatch", "overload_violation", "flow_hit", "unique_per_player", "skill_mae"]:
        p = b["paired_comparisons_vs_adaptive_frozen"]["brs_ec_cal_h1"][k]
        print(
            f"  {k:22s} adapt={p['adaptive_mean']:.5f} h1={p['comparator_mean']:.5f} "
            f"diff={p['mean_diff']:+.5f} CI={p['diff_ci95']} wilcox_p={p['wilcoxon_p']} holm_p={p['holm_p']} g={p['hedges_g_paired']}"
        )

    print("\n=== CHECK PER-SEED CSV SHAPE & INTEGRITY ===")
    import pandas as pd

    df = pd.read_csv(ROOT / "experiments/results_v5/independent_50seed_per_seed.csv")
    print(f"CSV rows={len(df)}, unique_seeds={df['seed'].nunique()}, unique_methods={df['method'].nunique()}, nulls={int(df.isna().sum().sum())}")


if __name__ == "__main__":
    print("=== CAPER.DB AUDIT ===")
    print(json.dumps(audit_db(), indent=2))
    print()
    audit_phase5_numbers()
