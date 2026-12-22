"""Single-command reproduction driver for all CAPER Phase 5 audits, experiments, figures, and tables."""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _run(cmd: list[str]) -> None:
    print(f"[reproduce_all_v5] Running: {' '.join(cmd)}", flush=True)
    res = subprocess.run(cmd, cwd=str(ROOT), check=False)
    if res.returncode != 0:
        raise SystemExit(f"Step failed with exit code {res.returncode}: {' '.join(cmd)}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Reproduce all CAPER Phase 5 experiments, figures, tables, and tests.")
    parser.add_argument("--workers", type=int, default=min(6, max(1, (os.cpu_count() or 4) // 2)))
    parser.add_argument("--skip-tests", action="store_true")
    args = parser.parse_args()

    py = sys.executable
    if not args.skip_tests:
        _run([py, "-m", "pytest", "-q"])

    _run([py, "experiments/v5/audit_em_irt_and_calibration.py"])
    _run([py, "experiments/v5/run_v5_independent_eval.py", "--workers", str(args.workers)])
    _run([py, "experiments/v5/run_v5_ablations_and_generalization.py", "--workers", str(args.workers)])
    _run([py, "experiments/v5/run_v5_scalability_and_quadrature.py"])
    _run([py, "experiments/v5/run_v5_power_analysis.py"])
    _run([py, "experiments/v5/generate_v5_figures_and_tables.py"])
    print("[reproduce_all_v5] Phase 5 reproduction complete.")


if __name__ == "__main__":
    main()
