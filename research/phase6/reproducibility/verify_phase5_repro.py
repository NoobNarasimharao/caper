"""Phase 6 Stage C: Independent determinism & Phase 5 reproducibility verification script."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from experiments.v5.run_v5_independent_eval import METHOD_META, _init_worker, _run_seed_task


def main() -> None:
    t0 = time.perf_counter()
    df_ref = pd.read_csv(ROOT / "experiments/results_v5/independent_50seed_per_seed.csv")
    _init_worker()
    test_seeds = [2000, 2001, 2002]
    methods = list(METHOD_META.keys())
    max_abs_diff = 0.0
    mismatches = []
    comparisons = 0
    for s in test_seeds:
        _, res = _run_seed_task((s, methods, 30))
        for m in methods:
            ref_row = df_ref[(df_ref["seed"] == s) & (df_ref["method"] == m)].iloc[0]
            for metric in [
                "diff_mismatch",
                "cold_mismatch",
                "steady_mismatch",
                "overload_violation",
                "fallback_rate",
                "flow_hit",
                "unique_per_player",
                "skill_mae",
                "h2_rate",
            ]:
                v_new = float(res[m][metric])
                v_ref = float(ref_row[metric])
                diff = abs(v_new - v_ref)
                comparisons += 1
                if diff > max_abs_diff:
                    max_abs_diff = diff
                if diff > 1e-12:
                    mismatches.append({"seed": s, "method": m, "metric": metric, "ref": v_ref, "reproduced": v_new, "abs_diff": diff})

    out = {
        "check": "phase5_exact_reproducibility_subset",
        "seeds_checked": test_seeds,
        "methods_checked": len(methods),
        "metric_comparisons": comparisons,
        "max_abs_diff": max_abs_diff,
        "n_mismatches_gt_1e-12": len(mismatches),
        "mismatches": mismatches[:20],
        "elapsed_sec": round(time.perf_counter() - t0, 2),
    }
    out_path = ROOT / "research/phase6/reproducibility/phase5_repro_check.json"
    out_path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
