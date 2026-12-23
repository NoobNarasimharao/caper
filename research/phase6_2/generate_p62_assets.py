"""Generate Phase 6.2 publication-grade vector figures (incl. architecture diagram) and IEEE tables.

Uses consistent simplified naming (CAPER, Matched H=1, Always-H=2, Heuristic DDA, EM-IRT DDA,
Warm D-LinUCB, Warm Thompson Sampling, Warm GP-UCB, Oracle BRS-EC), Okabe-Ito colorblind-safe
palette, grayscale-distinguishable hatching/markers, and exact authoritative JSON outputs.
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import numpy as np

ROOT = Path("E:/CAPER")
V5_RES = ROOT / "experiments" / "results_v5"
P6_SENS = ROOT / "research" / "phase6" / "robustness" / "sensitivity_10seed_results.json"

MAIN_FIG = ROOT / "research" / "phase6_2" / "manuscript" / "figures"
MAIN_TAB = ROOT / "research" / "phase6_2" / "manuscript" / "tables"
SUPP_FIG = ROOT / "research" / "phase6_2" / "supplement" / "figures"

OI_BLUE = "#0072B2"
OI_ORANGE = "#E69F00"
OI_VERMIL = "#D55E00"
OI_GREEN = "#009E73"
OI_SKY = "#56B4E9"
OI_GRAY = "#6C757D"
OI_DARK = "#222222"
OI_LIGHT_BLUE = "#EBF4FA"
OI_LIGHT_GREEN = "#EAF6F1"
OI_LIGHT_ORANGE = "#FDF4E6"
OI_LIGHT_GRAY = "#F3F4F6"

plt.rcParams.update({
    "font.family": "serif",
    "font.size": 8.0,
    "axes.titlesize": 8.8,
    "axes.labelsize": 8.0,
    "xtick.labelsize": 7.3,
    "ytick.labelsize": 7.3,
    "legend.fontsize": 6.9,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "pdf.fonttype": 42,
    "ps.fonttype": 42,
    "figure.dpi": 300,
})


def _save(fig: plt.Figure, out_dir: Path, name: str) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_dir / f"{name}.pdf", bbox_inches="tight", pad_inches=0.04)
    plt.close(fig)


def make_fig1_architecture() -> None:
    """Compact vector closed-loop architecture diagram matching AdaptiveBhBrsEngine exactly."""
    fig, ax = plt.subplots(figsize=(7.15, 2.52))
    ax.set_xlim(0, 100)
    ax.set_ylim(-0.6, 34)
    ax.axis("off")

    def box(x, y, w, h, title, sub, fc, ec, lw=0.95):
        p = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.35,rounding_size=1.1",
                           facecolor=fc, edgecolor=ec, linewidth=lw)
        ax.add_patch(p)
        ax.text(x + w / 2, y + h * 0.64, title, ha="center", va="center",
                fontsize=6.9, fontweight="bold", color=OI_DARK)
        if sub:
            ax.text(x + w / 2, y + h * 0.28, sub, ha="center", va="center",
                    fontsize=5.8, color="#333333")

    def arrow(x1, y1, x2, y2, color=OI_DARK, ls="-", rad=0.0, lbl=None, lx=0, ly=0):
        arr = FancyArrowPatch((x1, y1), (x2, y2),
                              arrowstyle="-|>,head_length=3.2,head_width=2.1",
                              color=color, linestyle=ls, linewidth=0.95,
                              connectionstyle=f"arc3,rad={rad}")
        ax.add_patch(arr)
        if lbl:
            ax.text(lx, ly, lbl, ha="center", va="center", fontsize=5.7, color=color,
                    bbox=dict(boxstyle="round,pad=0.14", fc="white", ec="none"))

    # Top row: Decision pipeline (left -> right)
    box(1.2, 20.5, 16.0, 9.8, "Context & History", "Region, terrain, recent\nencounter counts", OI_LIGHT_GRAY, OI_GRAY)
    box(20.5, 20.5, 16.5, 9.8, "Candidate Pool", "Constraint-valid\nenemy squads $\\mathcal{C}_r$", OI_LIGHT_GRAY, OI_GRAY)
    box(40.3, 20.5, 18.0, 9.8, "OOD-Adjusted\nEM-Inspired Model", "$(\\hat{\\mu}_{a,g},\\sigma_{\\mathrm{tot},a,g})$\non skill grid", OI_LIGHT_BLUE, OI_BLUE)
    box(61.6, 20.5, 17.5, 9.8, "Constrained Scoring", "$R_{\\mathrm{over}}\\leq\\alpha$, diversity,\nfallback if $\\mathcal{S}=\\emptyset$", OI_LIGHT_BLUE, OI_BLUE)
    box(82.4, 20.5, 16.4, 9.8, "Adaptive Gate", "$t{<}4$ or $p_{\\mathrm{shift}}\\geq 0.20$?\nselect $H_t \\in \\{1,2\\}$", OI_LIGHT_ORANGE, OI_VERMIL)

    # Bottom row: Optional lookahead, selection, telemetry, Bayesian update
    box(61.6, 4.2, 17.5, 9.8, "Two-Step EVSI Proxy", "Top-$M{=}8$, 3-pt GH\nquadrature ($H_t{=}2$)", OI_LIGHT_ORANGE, OI_VERMIL)
    box(82.4, 4.2, 16.4, 9.8, "Selected Encounter", "$a_t^* = \\arg\\max J_{\\mathrm{total}}$\n(played by agent)", OI_LIGHT_GREEN, OI_GREEN)
    box(40.3, 4.2, 18.0, 9.8, "Observed Telemetry", "Strain $y_t$, actions,\nresource use", OI_LIGHT_GRAY, OI_GRAY)
    box(15.2, 4.2, 21.8, 9.8, "Bayesian Belief Update", "Student-$t$ $K$-BOCPD skill +\nDirichlet-Mult. playstyle", OI_LIGHT_BLUE, OI_BLUE)

    # Arrows top row
    arrow(17.55, 25.4, 20.15, 25.4)
    arrow(37.35, 25.4, 39.95, 25.4)
    arrow(58.65, 25.4, 61.25, 25.4)
    arrow(79.45, 25.4, 82.05, 25.4)

    # Adaptive Gate -> Two-Step EVSI Proxy (if H=2) or straight down to Selected (if H=1)
    arrow(86.2, 20.15, 75.5, 14.35, color=OI_VERMIL, lbl="$H_t=2$", lx=79.5, ly=17.4)
    arrow(90.6, 20.15, 90.6, 14.35, color=OI_GREEN, lbl="$H_t=1$", lx=94.4, ly=17.3)
    arrow(79.45, 9.1, 82.05, 9.1, color=OI_VERMIL)

    # Execution -> Telemetry -> Belief -> back to Scoring/Surrogate
    ax.plot([90.6, 90.6, 49.3, 49.3], [3.85, 1.35, 1.35, 3.3],
            color=OI_DARK, linestyle="--", linewidth=0.95)
    arrow(49.3, 2.5, 49.3, 3.95, color=OI_DARK)
    ax.text(70.0, 1.35, "Play encounter", ha="center", va="center", fontsize=5.7, color=OI_DARK,
            bbox=dict(boxstyle="round,pad=0.14", fc="white", ec="none"))
    arrow(39.95, 9.1, 37.35, 9.1, color=OI_DARK)
    # Belief feeds into Scoring (prior p_t, b_t) and Gate (t, p_shift)
    arrow(26.1, 14.35, 62.6, 20.15, color=OI_BLUE, ls="-.", lbl="Belief $(\\mathbf{p}_t, \\hat{\\mathbf{b}}_t)$", lx=45.0, ly=17.4)
    # History feedback from Telemetry along bottom-left outer route to Context
    ax.plot([46.0, 46.0, 7.2, 7.2], [3.85, 0.45, 0.45, 19.3],
            color=OI_GRAY, linestyle=":", linewidth=0.9)
    arrow(7.2, 18.6, 7.2, 20.15, color=OI_GRAY)
    ax.text(26.5, 0.45, "History update", ha="center", va="center", fontsize=5.4, color=OI_GRAY,
            bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none"))

    ax.text(50.0, 32.3, "CAPER Closed-Loop Adaptive Encounter Generation Cycle",
            ha="center", va="center", fontsize=8.4, fontweight="bold", color=OI_DARK)
    fig.tight_layout(pad=0.2)
    _save(fig, MAIN_FIG, "fig1_architecture")


def make_fig2_benchmark(bench: dict) -> None:
    order = [
        ("random", "Random"),
        ("continuous_dda_heuristic", "Heuristic DDA"),
        ("continuous_dda_em_irt", "EM-IRT DDA"),
        ("feature_shared_linucb", "Cold LinUCB"),
        ("warm_d_linucb", "Warm D-LinUCB"),
        ("warm_thompson_sampling", "Warm TS"),
        ("warm_fbca", "Warm GP-UCB"),
        ("brs_ec_cal_h1", "Matched H=1"),
        ("always_h2_bh_brs", "Always-H=2"),
        ("adaptive_bh_brs_frozen", "CAPER"),
    ]
    sums = bench["summaries"]
    labels = [l for _, l in order]
    mm = [sums[k]["metrics"]["diff_mismatch"]["mean"] for k, _ in order]
    mm_lo = [mm[i] - sums[k]["metrics"]["diff_mismatch"]["ci95"][0] for i, (k, _) in enumerate(order)]
    mm_hi = [sums[k]["metrics"]["diff_mismatch"]["ci95"][1] - mm[i] for i, (k, _) in enumerate(order)]
    cold = [sums[k]["metrics"]["cold_mismatch"]["mean"] for k, _ in order]
    ov = [sums[k]["metrics"]["overload_violation"]["mean"] for k, _ in order]
    ov_lo = [ov[i] - sums[k]["metrics"]["overload_violation"]["ci95"][0] for i, (k, _) in enumerate(order)]
    ov_hi = [sums[k]["metrics"]["overload_violation"]["ci95"][1] - ov[i] for i, (k, _) in enumerate(order)]

    x = np.arange(len(order))
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.15, 2.75))

    w = 0.39
    ax1.bar(x - w / 2, mm, width=w, color=OI_BLUE, edgecolor=OI_DARK, linewidth=0.35,
            yerr=[mm_lo, mm_hi], capsize=1.8, error_kw={"lw": 0.7}, label="Overall (t=0..29)")
    ax1.bar(x + w / 2, cold, width=w, color=OI_ORANGE, edgecolor=OI_DARK, linewidth=0.35,
            hatch="///", label="Cold-Start (t<4)")
    oracle_mm = sums["brs_ec_oracle"]["metrics"]["diff_mismatch"]["mean"]
    ax1.axhline(oracle_mm, color=OI_GREEN, linestyle="--", linewidth=1.1, label=f"Oracle BRS-EC ({oracle_mm:.3f})")
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels, rotation=32, ha="right")
    ax1.set_ylabel("Difficulty Mismatch")
    ax1.set_ylim(0.0, 0.395)
    ax1.set_title("(a) Tracking Error (50 Seeds, 95% CI)")
    ax1.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax1.legend(loc="upper center", bbox_to_anchor=(0.5, 1.02), ncol=2, frameon=False, fontsize=6.6)

    bar_cols = [OI_GRAY] * 7 + [OI_SKY, OI_GREEN, OI_VERMIL]
    bar_hatches = [""] * 7 + ["..", "\\\\", "xx"]
    for i in range(len(order)):
        ax2.bar(x[i], ov[i], width=0.62, color=bar_cols[i], edgecolor=OI_DARK,
                linewidth=0.35, hatch=bar_hatches[i], yerr=[[ov_lo[i]], [ov_hi[i]]],
                capsize=1.8, error_kw={"lw": 0.7})
    ax2.axhline(0.20, color=OI_VERMIL, linestyle="--", linewidth=1.1, label="Constraint Threshold ($\\alpha = 0.20$)")
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels, rotation=32, ha="right")
    ax2.set_ylabel("Empirical Overload Rate")
    ax2.set_ylim(0.0, 0.235)
    ax2.set_title("(b) Empirical Overload Rate")
    ax2.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax2.legend(loc="upper center", bbox_to_anchor=(0.5, 1.02), frameon=False, fontsize=6.7)

    fig.tight_layout(w_pad=1.8)
    _save(fig, MAIN_FIG, "fig2_benchmark50")


def make_fig3_calibration(em_data: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 1.95))

    for idx, run in enumerate(em_data["multi_seed_44_players"]):
        tr = run["em_trace"]
        lbl = "5-seed cohorts (rank init)" if idx == 0 else None
        ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr],
                 color=OI_BLUE, alpha=0.6, linewidth=1.2, label=lbl)
    for run in em_data["init_sensitivity_seed123"]:
        tr = run["em_trace"]
        if run["init_mode"] == "random_uniform":
            ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr],
                     "--", color=OI_ORANGE, linewidth=1.4, label="Random init")
        elif run["init_mode"] == "constant":
            ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr],
                     ":", color=OI_VERMIL, linewidth=1.6, label="Constant init (sign-flip)")
    ax1.axhline(0.0, color=OI_GRAY, linewidth=0.7)
    ax1.set_xlabel("Iteration")
    ax1.set_ylabel("Latent Skill Recovery (Pearson r)")
    ax1.set_title("(a) Identifiability & Convergence")
    ax1.set_ylim(-1.08, 1.08)
    ax1.grid(True, alpha=0.28, linewidth=0.5)
    ax1.legend(loc="center right", frameon=True, framealpha=0.92, fontsize=6.4)

    lc = em_data["large_cohort_120_players"]["test_uncertainty"]
    for key, label, col, marker, ls in [
        ("raw_rf_uncalibrated", f"Raw RF (ECE={lc['raw_rf_uncalibrated']['overload_ece']:.3f})", OI_GRAY, "s", "--"),
        ("heuristic_calibrated_post_refit", f"Scaled Model (ECE={lc['heuristic_calibrated_post_refit']['overload_ece']:.3f})", OI_BLUE, "o", "-"),
        ("exact_split_conformal_pre_refit", f"Split-Conformal (ECE={lc['exact_split_conformal_pre_refit']['overload_ece']:.3f})", OI_GREEN, "^", "-."),
    ]:
        bins = [b for b in lc[key]["reliability_bins"] if b["count"] >= 3]
        ax2.plot([b["mean_pred_prob"] for b in bins], [b["empirical_freq"] for b in bins],
                 marker=marker, linestyle=ls, markersize=4.3, linewidth=1.25, color=col, label=label)
    ax2.plot([0, 1], [0, 1], "k:", linewidth=0.9, label="Ideal calibration")
    ax2.set_xlabel("Predicted Overload Probability")
    ax2.set_ylabel("Empirical Overload Frequency")
    ax2.set_title("(b) Overload Reliability (120-Player Test)")
    ax2.set_xlim(0.0, 1.0)
    ax2.set_ylim(0.0, 1.0)
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    ax2.legend(loc="upper left", frameon=True, framealpha=0.92, fontsize=6.3)

    fig.tight_layout(w_pad=1.8)
    _save(fig, MAIN_FIG, "fig3_calibration")


def make_fig4_latency(scal_data: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.25))

    lat = scal_data["controlled_interleaved_latency"]
    keys = [("brs_ec_cal_h1", "Matched H=1"), ("adaptive_bh_brs", "CAPER"), ("always_h2_bh_brs", "Always-H=2")]
    x = np.arange(len(keys))
    w = 0.25
    ax1.bar(x - w, [lat[k]["median_p50_ms"] for k, _ in keys], width=w, color=OI_BLUE,
            edgecolor=OI_DARK, linewidth=0.35, label="Median (p50)")
    ax1.bar(x, [lat[k]["mean_ms"] for k, _ in keys], width=w, color=OI_GREEN,
            edgecolor=OI_DARK, linewidth=0.35, hatch="//", label="Mean")
    ax1.bar(x + w, [lat[k]["p95_ms"] for k, _ in keys], width=w, color=OI_VERMIL,
            edgecolor=OI_DARK, linewidth=0.35, hatch="xx", label="95th Pct. (p95)")
    ax1.set_xticks(x)
    ax1.set_xticklabels([l for _, l in keys])
    ax1.set_ylabel("Algorithm-Only Latency (ms)")
    ax1.set_ylim(0.0, 18.8)
    ax1.set_title("(a) Interleaved Decision Latency")
    ax1.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax1.legend(loc="upper left", frameon=False, fontsize=6.7)

    cs = scal_data["candidate_pool_scaling"]
    sizes = [r["candidate_pool_size"] for r in cs]
    ax2.plot(sizes, [r["h1_mean_ms"] for r in cs], "o-", color=OI_BLUE, markersize=4.1, linewidth=1.25, label="H=1 Mean (ms)")
    ax2.plot(sizes, [r["h2_mean_ms"] for r in cs], "s--", color=OI_VERMIL, markersize=3.9, linewidth=1.25, label="H=2 Mean (ms)")
    ax2.set_xlabel("Candidate Pool Size $|\\mathcal{C}_r|$")
    ax2.set_ylabel("Mean Decision Latency (ms)")
    ax2.set_title("(b) Uncached Pool Scaling")
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    ax2.legend(loc="upper left", frameon=False, fontsize=6.7)

    fig.tight_layout(w_pad=1.8)
    _save(fig, MAIN_FIG, "fig4_latency_scaling")


def make_supp_figures(abl_data: dict, gen_data: dict, sens_data: dict) -> None:
    # Fig. S1: Paired Ablations
    order = [
        ("ablate_em_irt_heuristic", "- EM-IRT (Heuristic)"),
        ("ablate_chance_constraint", "- Chance Constraint"),
        ("ablate_regime_switching", "- Changepoint Hazard"),
        ("ablate_h2_lookahead_h1", "- Lookahead (Matched H=1)"),
        ("ablate_adaptive_gating_always_h2", "- Adaptive Gate (Always-H=2)"),
        ("ablate_diversity_w0", "- Diversity Term"),
        ("ablate_ood_wrapper", "- OOD Uncertainty Slope"),
        ("ablate_anchor_preservation", "- Anchor Preservation"),
    ]
    ab = abl_data["ablations"]
    labels = [l for _, l in order]
    d_mm = [ab[k]["diff_mismatch"]["delta_vs_full"] for k, _ in order]
    d_mm_err = [
        [d_mm[i] - ab[k]["diff_mismatch"]["delta_ci95"][0] for i, (k, _) in enumerate(order)],
        [ab[k]["diff_mismatch"]["delta_ci95"][1] - d_mm[i] for i, (k, _) in enumerate(order)],
    ]
    d_ov = [ab[k]["overload_violation"]["delta_vs_full"] for k, _ in order]
    d_ov_err = [
        [d_ov[i] - ab[k]["overload_violation"]["delta_ci95"][0] for i, (k, _) in enumerate(order)],
        [ab[k]["overload_violation"]["delta_ci95"][1] - d_ov[i] for i, (k, _) in enumerate(order)],
    ]
    y = np.arange(len(order))
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.05, 2.75), sharey=True)
    ax1.errorbar(d_mm, y, xerr=d_mm_err, fmt="o", color=OI_BLUE, ecolor=OI_BLUE, capsize=2.8, markersize=5.0, linewidth=1.2, label="Paired $\\Delta$ (95% CI)")
    ax1.axvline(0.0, color=OI_VERMIL, linestyle="--", linewidth=1.0, label="No change (0)")
    ax1.set_yticks(y); ax1.set_yticklabels(labels); ax1.invert_yaxis()
    ax1.set_xlabel("$\\Delta$ Mismatch vs. CAPER")
    ax1.set_title("(a) Difficulty Mismatch Impact")
    ax1.grid(True, alpha=0.28, linewidth=0.5); ax1.legend(loc="lower right", frameon=True, framealpha=0.9, fontsize=6.6)
    ax2.errorbar(d_ov, y, xerr=d_ov_err, fmt="s", color=OI_ORANGE, ecolor=OI_ORANGE, capsize=2.8, markersize=4.8, linewidth=1.2, label="Paired $\\Delta$ (95% CI)")
    ax2.axvline(0.0, color=OI_VERMIL, linestyle="--", linewidth=1.0, label="No change (0)")
    ax2.set_xlabel("$\\Delta$ Overload Rate vs. CAPER")
    ax2.set_title("(b) Overload Rate Impact")
    ax2.grid(True, alpha=0.28, linewidth=0.5); ax2.legend(loc="lower right", frameon=True, framealpha=0.9, fontsize=6.6)
    fig.tight_layout(w_pad=1.6)
    _save(fig, SUPP_FIG, "figS1_ablations")

    # Fig. S2: Generalization Stress Tests
    scens = [
        ("decoupled_shifted_linear", "Decoup. Linear"), ("decoupled_sigmoid", "Decoup. Sigmoid"),
        ("heavy_tailed_noise", "Heavy-Tail"), ("high_noise_018", "High Noise"),
        ("gradual_skill_drift", "Gradual Drift"), ("sudden_bidirectional_jumps", "Bidir. Jumps*"),
        ("temporary_fluctuations", "Temp. Slumps"), ("missing_obs_25pct", "25% Missing"),
        ("session_T6_short", "Short (T=6)"), ("session_T45_long", "Long (T=45)"),
        ("unseen_6arch_frostpeak", "Frostpeak+2*"),
    ]
    methods = [
        ("continuous_dda_em_irt", "EM-IRT DDA", OI_GRAY, ""),
        ("warm_d_linucb", "Warm D-LinUCB", OI_ORANGE, "//"),
        ("brs_ec_cal_h1", "Matched H=1", OI_BLUE, ".."),
        ("adaptive_bh_brs", "CAPER", OI_VERMIL, "xx"),
    ]
    fig, ax = plt.subplots(figsize=(7.1, 2.85))
    x = np.arange(len(scens)); w = 0.20
    for j, (mk, mlbl, col, ht) in enumerate(methods):
        vals = [gen_data["scenarios"][sk][mk]["diff_mismatch"]["mean"] for sk, _ in scens]
        ax.bar(x + (j - 1.5) * w, vals, width=w, color=col, edgecolor=OI_DARK, linewidth=0.3, hatch=ht, label=mlbl)
    ax.set_xticks(x); ax.set_xticklabels([sl for _, sl in scens], rotation=26, ha="right")
    ax.set_ylabel("Mean Difficulty Mismatch"); ax.set_ylim(0.15, 0.32)
    ax.set_title("20-Seed Generalization Stress Tests (* EM-IRT DDA lower mismatch)")
    ax.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.01), ncol=4, frameon=False, fontsize=7.0)
    fig.tight_layout()
    _save(fig, SUPP_FIG, "figS2_generalization")

    # Fig. S3: Hyperparameter Sensitivity
    d = sens_data["sweeps"]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.48))
    hn, hj = d["skill_hazard_nominal"], d["skill_hazard_jumps"]
    xs = [r["value"] for r in hn]
    ax1.errorbar(xs, [r["diff_mismatch_mean"] for r in hn], yerr=[r["diff_mismatch_sd"] for r in hn],
                 fmt="o-", color=OI_BLUE, capsize=2.0, markersize=4.2, linewidth=1.25, label="Nominal (Stationary)")
    ax1.errorbar(xs, [r["diff_mismatch_mean"] for r in hj], yerr=[r["diff_mismatch_sd"] for r in hj],
                 fmt="s--", color=OI_VERMIL, capsize=2.0, markersize=4.0, linewidth=1.25, label="Abrupt Jumps ($\\pm$0.30)")
    ax1.axvline(0.025, color=OI_GREEN, linestyle=":", linewidth=1.3, label="Default (h=0.025)")
    ax1.set_xlabel("Skill Changepoint Hazard h"); ax1.set_ylabel("Mean Difficulty Mismatch"); ax1.set_ylim(0.185, 0.305)
    ax1.set_title("(a) Hazard Tradeoff: Nominal vs. Jumps")
    ax1.grid(True, alpha=0.28, linewidth=0.5)
    ax1.legend(loc="upper center", bbox_to_anchor=(0.5, 1.00), ncol=2, frameon=False, fontsize=6.4)
    ao = d["alpha_overload"]
    ax2_t = ax2.twinx(); ax2_t.spines["top"].set_visible(False)
    ax2_xs = [r["value"] for r in ao]
    l1 = ax2.plot(ax2_xs, [r["overload_violation_mean"] for r in ao], "o-", color=OI_VERMIL, markersize=4.2, linewidth=1.25, label="Overload Rate")
    l2 = ax2_t.plot(ax2_xs, [r["diff_mismatch_mean"] for r in ao], "^--", color=OI_BLUE, markersize=4.2, linewidth=1.25, label="Mismatch")
    l3 = ax2.axvline(0.20, color=OI_GREEN, linestyle=":", linewidth=1.3, label="Default ($\\alpha$=0.20)")
    ax2.set_xlabel("Overload Threshold $\\alpha$"); ax2.set_ylabel("Empirical Overload Rate", color=OI_VERMIL)
    ax2_t.set_ylabel("Difficulty Mismatch", color=OI_BLUE); ax2.set_title("(b) Overload Threshold Sensitivity")
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    lines = l1 + l2 + [l3]; ax2.legend(lines, [l.get_label() for l in lines], loc="center right", frameon=True, framealpha=0.9, fontsize=6.4)
    fig.tight_layout(w_pad=2.0)
    _save(fig, SUPP_FIG, "figS3_sensitivity")


def write_tables(bench: dict, abl_data: dict, gen_data: dict, scal_data: dict) -> None:
    MAIN_TAB.mkdir(parents=True, exist_ok=True)
    sums = bench["summaries"]

    non_oracle = [
        ("fixed", "Fixed Encounter"),
        ("random", "Uniform Random"),
        ("continuous_dda_heuristic", "Heuristic DDA"),
        ("continuous_dda_em_irt", "EM-IRT DDA"),
        ("feature_shared_linucb", "Cold LinUCB"),
        ("warm_d_linucb", "Warm D-LinUCB"),
        ("warm_thompson_sampling", "Warm Thompson Sampling"),
        ("warm_fbca", "Warm GP-UCB"),
        ("brs_ec_cal_h1", "Matched $H{=}1$"),
        ("always_h2_bh_brs", "Always-$H{=}2$$^\\dagger$"),
        ("adaptive_bh_brs_no_anchor", "CAPER (no anchor)$^\\ddagger$"),
        ("adaptive_bh_brs_frozen", "CAPER"),
    ]
    oracles = [
        ("cc_mor_oracle", "CC-MOR (Oracle$^*$)"),
        ("continuous_dda_oracle", "Heuristic-RF DDA (Oracle$^*$)"),
        ("brs_ec_oracle", "Oracle BRS-EC$^*$"),
    ]
    best_mm = min(round(sums[k]["metrics"]["diff_mismatch"]["mean"], 4) for k, _ in non_oracle)
    best_cold = min(round(sums[k]["metrics"]["cold_mismatch"]["mean"], 4) for k, _ in non_oracle)
    best_ov = min(round(sums[k]["metrics"]["overload_violation"]["mean"], 4) for k, _ in non_oracle)
    best_flow = max(round(sums[k]["metrics"]["flow_hit"]["mean"], 4) for k, _ in non_oracle)
    best_uniq = max(round(sums[k]["metrics"]["unique_per_player"]["mean"], 2) for k, _ in non_oracle)
    best_mae = min(round(sums[k]["metrics"]["skill_mae"]["mean"], 4) for k, _ in non_oracle)

    def _fmt(v: float, dec: int, best: float) -> str:
        s = f"{v:.{dec}f}"
        return f"\\textbf{{{s}}}" if round(v, dec) == best else s

    t1 = [
        "\\begin{table*}[!t]",
        "\\centering",
        "\\caption{Independent 50-Seed Benchmark (All 15 Evaluated Algorithms, 12{,}000 Encounters/Method). Best Non-Oracle Values in \\textbf{Bold} (Ties Shared).}",
        "\\label{tab:benchmark50}",
        "\\setlength{\\tabcolsep}{4.8pt}",
        "\\begin{tabular}{lccccccc}",
        "\\toprule",
        "Method & Mismatch $\\downarrow$ & Cold ($t{<}4$) $\\downarrow$ & Overload $\\downarrow$ & Flow Proxy $\\uparrow$ & Unique $\\uparrow$ & Skill MAE $\\downarrow$ & $H{=}2$ Rate$^{\\S}$ \\\\",
        "\\midrule",
    ]
    for k, name in non_oracle:
        m = sums[k]["metrics"]
        mm_v, sd_v = m["diff_mismatch"]["mean"], m["diff_mismatch"]["std"]
        mm_s = f"\\textbf{{{mm_v:.4f}}}$\\pm${sd_v:.4f}" if round(mm_v, 4) == best_mm else f"{mm_v:.4f}$\\pm${sd_v:.4f}"
        t1.append(
            f"{name} & {mm_s} & {_fmt(m['cold_mismatch']['mean'],4,best_cold)} & "
            f"{_fmt(m['overload_violation']['mean'],4,best_ov)} & {_fmt(m['flow_hit']['mean'],4,best_flow)} & "
            f"{_fmt(m['unique_per_player']['mean'],2,best_uniq)} & {_fmt(m['skill_mae']['mean'],4,best_mae)} & "
            f"{m['h2_rate']['mean']:.4f} \\\\"
        )
    t1.append("\\midrule")
    for k, name in oracles:
        m = sums[k]["metrics"]
        t1.append(
            f"{name} & {m['diff_mismatch']['mean']:.4f}$\\pm${m['diff_mismatch']['std']:.4f} & "
            f"{m['cold_mismatch']['mean']:.4f} & {m['overload_violation']['mean']:.4f} & "
            f"{m['flow_hit']['mean']:.4f} & {m['unique_per_player']['mean']:.2f} & "
            f"{m['skill_mae']['mean']:.4f} & {m['h2_rate']['mean']:.4f} \\\\"
        )
    t1 += [
        "\\bottomrule",
        "\\multicolumn{8}{l}{\\footnotesize $^*$Oracle references train on simulator ground-truth skill. $^\\dagger$1/12{,}000 steps had one safe candidate, skipping lookahead.} \\\\",
        "\\multicolumn{8}{l}{\\footnotesize $^\\ddagger$Anchor preservation disabled; matches CAPER to 4 decimal places. $^{\\S}$Descriptive compute rate (not optimized).}",
        "\\end{tabular}",
        "\\end{table*}",
    ]
    (MAIN_TAB / "table1_benchmark50.tex").write_text("\n".join(t1), encoding="utf-8")

    # Table II: Ablations
    abl_rows = [
        ("full_adaptive_v04", "Full CAPER"),
        ("ablate_h2_lookahead_h1", "$-$ Lookahead (Matched $H{=}1$)"),
        ("ablate_adaptive_gating_always_h2", "$-$ Adaptive Gate (Always-$H{=}2$)"),
        ("ablate_em_irt_heuristic", "$-$ Surrogate Model (Heuristic)"),
        ("ablate_regime_switching", "$-$ Changepoint Hazard"),
        ("ablate_chance_constraint", "$-$ Overload Bound ($\\alpha{=}1.0$)"),
        ("ablate_diversity_w0", "$-$ Diversity Term"),
        ("ablate_ood_wrapper", "$-$ OOD Uncertainty Slope"),
        ("ablate_anchor_preservation", "$-$ Anchor Preservation"),
    ]
    ab = abl_data["ablations"]
    t2 = [
        "\\begin{table}[!t]",
        "\\centering",
        "\\caption{Single-Component 50-Seed Ablations. Paired $\\Delta = \\text{Variant} - \\text{Full CAPER}$.}",
        "\\label{tab:ablations}",
        "\\footnotesize",
        "\\setlength{\\tabcolsep}{1.8pt}",
        "\\begin{tabular}{lcccc}",
        "\\toprule",
        "Variant & $\\Delta$ Mismatch & $g$ & $\\Delta$ Overload & Unique \\\\",
        "\\midrule",
    ]
    for k, lbl in abl_rows:
        r = ab[k]
        dmm, dov, gmm, unq = r["diff_mismatch"]["delta_vs_full"], r["overload_violation"]["delta_vs_full"], r["diff_mismatch"]["hedges_g_vs_full"], r["unique_per_player"]["mean"]
        p_s = "$^{*}$" if (r["diff_mismatch"]["wilcoxon_p_vs_full"] is not None and r["diff_mismatch"]["wilcoxon_p_vs_full"] < 0.001) else ""
        t2.append(f"{lbl} & {dmm:+.4f}{p_s} & {gmm:+.2f} & {dov:+.4f} & {unq:.2f} \\\\")
    t2 += [
        "\\bottomrule",
        "\\multicolumn{5}{l}{\\footnotesize $^*$Wilcoxon $p<0.001$. Positive $\\Delta$: worse when ablated.}",
        "\\end{tabular}",
        "\\end{table}",
    ]
    (MAIN_TAB / "table2_ablations.tex").write_text("\n".join(t2), encoding="utf-8")

    # Table III: All 11 Generalization Stress Tests
    scen_list = [
        ("decoupled_shifted_linear", "Decoupled Shifted Linear"),
        ("decoupled_sigmoid", "Decoupled Sigmoid"),
        ("heavy_tailed_noise", "Heavy-Tail Noise (Student-$t$)"),
        ("high_noise_018", "High Observation Noise ($\\sigma{=}0.18$)"),
        ("gradual_skill_drift", "Gradual Skill Drift"),
        ("sudden_bidirectional_jumps", "Bidirectional Jumps ($\\pm 0.30$)$^\\dagger$"),
        ("temporary_fluctuations", "Transient 1--2 Step Slumps"),
        ("missing_obs_25pct", "25\\% Missing Observations"),
        ("session_T6_short", "Short Session ($T{=}6$)"),
        ("session_T45_long", "Long Session ($T{=}45$)"),
        ("unseen_6arch_frostpeak", "Unseen Frostpeak + 2 Arch.$^\\dagger$"),
    ]
    t3 = [
        "\\begin{table*}[!t]",
        "\\centering",
        "\\caption{20-Seed Generalization Stress Tests (All 11 Scenarios). Cell Format: Mean Mismatch / Overload Rate.}",
        "\\label{tab:generalization}",
        "\\footnotesize",
        "\\renewcommand{\\arraystretch}{0.90}",
        "\\setlength{\\tabcolsep}{5.2pt}",
        "\\begin{tabular}{lcccc}",
        "\\toprule",
        "Scenario & EM-IRT DDA & Warm D-LinUCB & Matched $H{=}1$ & CAPER \\\\",
        "\\midrule",
    ]
    for sk, sl in scen_list:
        sc = gen_data["scenarios"][sk]
        mms = [sc[mk]["diff_mismatch"]["mean"] for mk in ("continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs")]
        best_m = min(round(x, 4) for x in mms)
        cells = []
        for mk in ("continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs"):
            mv, ov = sc[mk]["diff_mismatch"]["mean"], sc[mk]["overload_violation"]["mean"]
            cells.append((f"\\textbf{{{mv:.4f}}}" if round(mv, 4) == best_m else f"{mv:.4f}") + f" / {ov:.4f}")
        t3.append(f"{sl} & " + " & ".join(cells) + " \\\\")
    t3 += [
        "\\bottomrule",
        "\\multicolumn{5}{l}{\\footnotesize \\textbf{Bold}: lowest mismatch per scenario. $^\\dagger$Failure regimes where EM-IRT DDA achieves lower mismatch than CAPER.}",
        "\\end{tabular}",
        "\\end{table*}",
    ]
    (MAIN_TAB / "table3_generalization.tex").write_text("\n".join(t3), encoding="utf-8")

    # Table IV: Controlled Algorithm-Only vs Prototype Service Latency
    lat = scal_data["controlled_interleaved_latency"]
    api = scal_data["fastapi_end_to_end_latency"]
    t4 = [
        "\\begin{table}[!t]",
        "\\centering",
        "\\caption{Controlled Algorithm-Only Latency (ms) and Prototype Service Timing (ms).}",
        "\\label{tab:latency}",
        "\\footnotesize",
        "\\setlength{\\tabcolsep}{2.4pt}",
        "\\begin{tabular}{lcccccc}",
        "\\toprule",
        "Policy / Service & Mean & Med. & p95 & p99 & Evals & $H{=}2$ \\\\",
        "\\midrule",
        f"Matched $H{{=}}1$ & {lat['brs_ec_cal_h1']['mean_ms']:.2f} & {lat['brs_ec_cal_h1']['median_p50_ms']:.2f} & {lat['brs_ec_cal_h1']['p95_ms']:.2f} & {lat['brs_ec_cal_h1']['p99_ms']:.2f} & {lat['brs_ec_cal_h1']['mean_candidate_evals_per_step']:.0f} & 0.0\\% \\\\",
        f"CAPER & {lat['adaptive_bh_brs']['mean_ms']:.2f} & {lat['adaptive_bh_brs']['median_p50_ms']:.2f} & {lat['adaptive_bh_brs']['p95_ms']:.2f} & {lat['adaptive_bh_brs']['p99_ms']:.2f} & {lat['adaptive_bh_brs']['mean_candidate_evals_per_step']:.0f} & {100*lat['adaptive_bh_brs']['h2_activation_rate']:.1f}\\% \\\\",
        f"Always-$H{{=}}2$ & {lat['always_h2_bh_brs']['mean_ms']:.2f} & {lat['always_h2_bh_brs']['median_p50_ms']:.2f} & {lat['always_h2_bh_brs']['p95_ms']:.2f} & {lat['always_h2_bh_brs']['p99_ms']:.2f} & {lat['always_h2_bh_brs']['mean_candidate_evals_per_step']:.0f} & 100.0\\% \\\\",
        "\\midrule",
        f"Request svc. & {api['generate_mean_ms']:.2f} & {api['generate_median_ms']:.2f} & {api['generate_p95_ms']:.2f} & --- & --- & --- \\\\",
        f"Update svc. & {api['outcome_mean_ms']:.2f} & {api['outcome_median_ms']:.2f} & {api['outcome_p95_ms']:.2f} & --- & --- & --- \\\\",
        "\\bottomrule",
        "\\multicolumn{7}{l}{\\footnotesize Service rows measured separately over HTTP; ``---'': not logged.}",
        "\\end{tabular}",
        "\\end{table}",
    ]
    (MAIN_TAB / "table4_latency.tex").write_text("\n".join(t4), encoding="utf-8")


def main() -> None:
    em_data = json.loads((V5_RES / "em_irt_calibration_audit.json").read_text(encoding="utf-8"))
    bench = json.loads((V5_RES / "independent_50seed_benchmark.json").read_text(encoding="utf-8"))
    abl = json.loads((V5_RES / "ablation_50seed_results.json").read_text(encoding="utf-8"))
    gen = json.loads((V5_RES / "generalization_20seed_results.json").read_text(encoding="utf-8"))
    scal = json.loads((V5_RES / "scalability_and_quadrature.json").read_text(encoding="utf-8"))
    sens = json.loads(P6_SENS.read_text(encoding="utf-8"))

    make_fig1_architecture()
    make_fig2_benchmark(bench)
    make_fig3_calibration(em_data)
    make_fig4_latency(scal)
    make_supp_figures(abl, gen, sens)
    write_tables(bench, abl, gen, scal)
    print("Generated 4 main figures (incl. architecture), 3 supplementary figures, and 4 IEEE tables.")


if __name__ == "__main__":
    main()
