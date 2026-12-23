"""Generate Phase 6 vector sensitivity figure from sensitivity_10seed_results.json."""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
SENS = ROOT / "research/phase6/robustness/sensitivity_10seed_results.json"
OUT_DIR = ROOT / "research/phase6/figures"

plt.rcParams.update({
    "font.family": "serif",
    "font.size": 8.0,
    "axes.titlesize": 9.0,
    "axes.labelsize": 8.0,
    "xtick.labelsize": 7.5,
    "ytick.labelsize": 7.5,
    "legend.fontsize": 7.0,
    "pdf.fonttype": 42,
})


def main() -> None:
    d = json.loads(SENS.read_text(encoding="utf-8"))["sweeps"]
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.55))

    # Panel (a): skill_hazard Pareto frontier (nominal vs abrupt jumps)
    hn = d["skill_hazard_nominal"]
    hj = d["skill_hazard_jumps"]
    xs = [r["value"] for r in hn]
    ax1.errorbar(xs, [r["diff_mismatch_mean"] for r in hn], yerr=[r["diff_mismatch_sd"] for r in hn], fmt="o-", color="#1f77b4", capsize=2, markersize=4, label="Nominal (Stationary)")
    ax1.errorbar(xs, [r["diff_mismatch_mean"] for r in hj], yerr=[r["diff_mismatch_sd"] for r in hj], fmt="s-", color="#d62728", capsize=2, markersize=4, label="Abrupt Jumps ($\\pm 0.30$)")
    ax1.axvline(0.045, color="#2ca02c", linestyle="--", linewidth=1.0, label="Frozen v0.4 ($h=0.045$)")
    ax1.set_xlabel("$K$-BOCPD Skill Hazard $h$")
    ax1.set_ylabel("Mean Difficulty Mismatch")
    ax1.set_title("(a) Hazard Tradeoff: Nominal vs. Jumps")
    ax1.grid(True, alpha=0.25, linewidth=0.5)
    ax1.legend(loc="best", frameon=True, framealpha=0.9)

    # Panel (b): alpha_overload safety vs mismatch curve
    ao = d["alpha_overload"]
    ax2_t = ax2.twinx()
    ax2_xs = [r["value"] for r in ao]
    l1 = ax2.plot(ax2_xs, [r["overload_violation_mean"] for r in ao], "o-", color="#d62728", markersize=4, label="Empirical Overload Rate")
    l2 = ax2_t.plot(ax2_xs, [r["diff_mismatch_mean"] for r in ao], "^--", color="#1f77b4", markersize=4, label="Difficulty Mismatch")
    ax2.axvline(0.20, color="#2ca02c", linestyle="--", linewidth=1.0, label="Frozen v0.4 ($\\alpha=0.20$)")
    ax2.set_xlabel("Chance Constraint Threshold $\\alpha$")
    ax2.set_ylabel("Empirical Overload Rate", color="#d62728")
    ax2_t.set_ylabel("Difficulty Mismatch", color="#1f77b4")
    ax2.set_title("(b) Overload Threshold $\\alpha$ Sensitivity")
    ax2.grid(True, alpha=0.25, linewidth=0.5)
    lines = l1 + l2
    ax2.legend(lines, [l.get_label() for l in lines], loc="center right", frameon=True, framealpha=0.9)

    fig.tight_layout(w_pad=2.0)
    fig.savefig(OUT_DIR / "fig6_sensitivity.pdf", bbox_inches="tight")
    fig.savefig(OUT_DIR / "fig6_sensitivity.png", dpi=300, bbox_inches="tight")
    plt.close(fig)
    print("Generated fig6_sensitivity.pdf/png")


if __name__ == "__main__":
    main()
