"""Generate Phase 6.1 publication-grade IEEE ToG vector figures and tables.

Uses Okabe-Ito colorblind-safe palette, grayscale-distinguishable hatching/markers,
non-overlapping external legends, and exact authoritative JSON outputs.
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path("E:/CAPER")
V5_RES = ROOT / "experiments" / "results_v5"
P6_SENS = ROOT / "research" / "phase6" / "robustness" / "sensitivity_10seed_results.json"
OUT_FIG = ROOT / "research" / "phase6_1" / "manuscript" / "figures"
OUT_TAB = ROOT / "research" / "phase6_1" / "manuscript" / "tables"

# Okabe-Ito colorblind-accessible palette
OI_BLUE = "#0072B2"
OI_ORANGE = "#E69F00"
OI_VERMIL = "#D55E00"
OI_GREEN = "#009E73"
OI_SKY = "#56B4E9"
OI_PURPLE = "#CC79A7"
OI_GRAY = "#6C757D"
OI_DARK = "#222222"

plt.rcParams.update({
    "font.family": "serif",
    "font.size": 8.2,
    "axes.titlesize": 9.0,
    "axes.labelsize": 8.2,
    "xtick.labelsize": 7.4,
    "ytick.labelsize": 7.4,
    "legend.fontsize": 7.1,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "pdf.fonttype": 42,
    "ps.fonttype": 42,
    "figure.dpi": 300,
})


def _save(fig: plt.Figure, name: str) -> None:
    OUT_FIG.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT_FIG / f"{name}.pdf", bbox_inches="tight", pad_inches=0.04)
    plt.close(fig)


def make_fig1_benchmark(bench: dict) -> None:
    order = [
        ("random", "Random"),
        ("continuous_dda_heuristic", "DDA-Heur"),
        ("continuous_dda_em_irt", "DDA-IRT"),
        ("feature_shared_linucb", "Cold LinUCB"),
        ("warm_d_linucb", "Warm D-LinUCB"),
        ("warm_thompson_sampling", "Warm TS"),
        ("warm_fbca", "Warm FBCA"),
        ("brs_ec_cal_h1", "H=1 Ctrl"),
        ("always_h2_bh_brs", "Always H=2"),
        ("adaptive_bh_brs_frozen", "Adaptive v0.4"),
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
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.15, 2.95))

    w = 0.39
    ax1.bar(x - w / 2, mm, width=w, color=OI_BLUE, edgecolor=OI_DARK, linewidth=0.35,
            yerr=[mm_lo, mm_hi], capsize=1.8, error_kw={"lw": 0.7}, label="Overall (t=0..29)")
    ax1.bar(x + w / 2, cold, width=w, color=OI_ORANGE, edgecolor=OI_DARK, linewidth=0.35,
            hatch="///", label="Cold-Start (t<4)")
    oracle_mm = sums["brs_ec_oracle"]["metrics"]["diff_mismatch"]["mean"]
    ax1.axhline(oracle_mm, color=OI_GREEN, linestyle="--", linewidth=1.1, label=f"Oracle BRS-EC ({oracle_mm:.3f})")
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels, rotation=32, ha="right")
    ax1.set_ylabel("Difficulty Mismatch |D - D*|")
    ax1.set_ylim(0.0, 0.39)
    ax1.set_title("(a) Tracking Error (50 Seeds, 95% CI)")
    ax1.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax1.legend(loc="upper center", bbox_to_anchor=(0.5, 1.02), ncol=2, frameon=False, fontsize=6.8)

    bar_cols = [OI_GRAY] * 7 + [OI_SKY, OI_GREEN, OI_VERMIL]
    bar_hatches = [""] * 7 + ["..", "\\\\", "xx"]
    for i in range(len(order)):
        ax2.bar(x[i], ov[i], width=0.62, color=bar_cols[i], edgecolor=OI_DARK,
                linewidth=0.35, hatch=bar_hatches[i], yerr=[[ov_lo[i]], [ov_hi[i]]],
                capsize=1.8, error_kw={"lw": 0.7})
    ax2.axhline(0.20, color=OI_VERMIL, linestyle="--", linewidth=1.1, label="Chance Bound ($\\alpha = 0.20$)")
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels, rotation=32, ha="right")
    ax2.set_ylabel("Overload Rate P(D > D* + 0.25)")
    ax2.set_ylim(0.0, 0.235)
    ax2.set_title("(b) Empirical Overload Violation Rate")
    ax2.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax2.legend(loc="upper center", bbox_to_anchor=(0.5, 1.02), frameon=False, fontsize=6.9)

    fig.tight_layout(w_pad=1.8)
    _save(fig, "fig1_benchmark50")


def make_fig2_ablations(abl_data: dict) -> None:
    order = [
        ("ablate_em_irt_heuristic", "- EM-IRT (Heuristic)"),
        ("ablate_chance_constraint", "- Chance Constraint"),
        ("ablate_regime_switching", "- K-BOCPD Hazard"),
        ("ablate_h2_lookahead_h1", "- H=2 Lookahead (H=1)"),
        ("ablate_adaptive_gating_always_h2", "- Adaptive Gate (Always H=2)"),
        ("ablate_diversity_w0", "- Diversity Term (w_n=0)"),
        ("ablate_ood_wrapper", "- OOD Calibration Slope"),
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

    ax1.errorbar(d_mm, y, xerr=d_mm_err, fmt="o", color=OI_BLUE, ecolor=OI_BLUE,
                 capsize=2.8, markersize=5.0, linewidth=1.2, label="Paired $\\Delta$ (95% CI)")
    ax1.axvline(0.0, color=OI_VERMIL, linestyle="--", linewidth=1.0, label="No change (0)")
    ax1.set_yticks(y)
    ax1.set_yticklabels(labels, fontsize=7.6)
    ax1.invert_yaxis()
    ax1.set_xlabel("$\\Delta$ Mismatch vs. Full v0.4")
    ax1.set_title("(a) Difficulty Mismatch Impact")
    ax1.grid(True, alpha=0.28, linewidth=0.5)
    ax1.legend(loc="lower right", frameon=True, framealpha=0.9, fontsize=6.7)

    ax2.errorbar(d_ov, y, xerr=d_ov_err, fmt="s", color=OI_ORANGE, ecolor=OI_ORANGE,
                 capsize=2.8, markersize=4.8, linewidth=1.2, label="Paired $\\Delta$ (95% CI)")
    ax2.axvline(0.0, color=OI_VERMIL, linestyle="--", linewidth=1.0, label="No change (0)")
    ax2.set_xlabel("$\\Delta$ Overload Rate vs. Full v0.4")
    ax2.set_title("(b) Overload Safety Impact")
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    ax2.legend(loc="lower right", frameon=True, framealpha=0.9, fontsize=6.7)

    fig.tight_layout(w_pad=1.6)
    _save(fig, "fig2_ablations")


def make_fig3_generalization(gen_data: dict) -> None:
    scens = [
        ("decoupled_shifted_linear", "Decoup. Linear"),
        ("decoupled_sigmoid", "Decoup. Sigmoid"),
        ("heavy_tailed_noise", "Heavy-Tail"),
        ("high_noise_018", "High Noise"),
        ("gradual_skill_drift", "Gradual Drift"),
        ("sudden_bidirectional_jumps", "Bidir. Jumps*"),
        ("temporary_fluctuations", "Temp. Slumps"),
        ("missing_obs_25pct", "25% Missing"),
        ("session_T6_short", "Short (T=6)"),
        ("session_T45_long", "Long (T=45)"),
        ("unseen_6arch_frostpeak", "Frostpeak+2*"),
    ]
    methods = [
        ("continuous_dda_em_irt", "DDA (EM-IRT)", OI_GRAY, ""),
        ("warm_d_linucb", "Warm D-LinUCB", OI_ORANGE, "//"),
        ("brs_ec_cal_h1", "H=1 Ctrl", OI_BLUE, ".."),
        ("adaptive_bh_brs", "Adaptive v0.4", OI_VERMIL, "xx"),
    ]
    fig, ax = plt.subplots(figsize=(7.15, 2.85))
    x = np.arange(len(scens))
    w = 0.20
    for j, (mk, mlbl, col, ht) in enumerate(methods):
        vals = [gen_data["scenarios"][sk][mk]["diff_mismatch"]["mean"] for sk, _ in scens]
        ax.bar(x + (j - 1.5) * w, vals, width=w, color=col, edgecolor=OI_DARK,
               linewidth=0.3, hatch=ht, label=mlbl)
    ax.set_xticks(x)
    ax.set_xticklabels([sl for _, sl in scens], rotation=26, ha="right")
    ax.set_ylabel("Mean Difficulty Mismatch |D - D*|")
    ax.set_ylim(0.15, 0.32)
    ax.set_title("20-Seed Generalization Stress Tests (* denotes failure regime where DDA-IRT achieves lower mismatch)")
    ax.grid(True, axis="y", alpha=0.28, linewidth=0.5)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.01), ncol=4, frameon=False, fontsize=7.2)
    fig.tight_layout()
    _save(fig, "fig3_generalization")


def make_fig4_sensitivity(sens_data: dict) -> None:
    d = sens_data["sweeps"]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.45))

    hn = d["skill_hazard_nominal"]
    hj = d["skill_hazard_jumps"]
    xs = [r["value"] for r in hn]
    ax1.errorbar(xs, [r["diff_mismatch_mean"] for r in hn], yerr=[r["diff_mismatch_sd"] for r in hn],
                 fmt="o-", color=OI_BLUE, capsize=2.0, markersize=4.2, linewidth=1.25, label="Nominal (Stationary)")
    ax1.errorbar(xs, [r["diff_mismatch_mean"] for r in hj], yerr=[r["diff_mismatch_sd"] for r in hj],
                 fmt="s--", color=OI_VERMIL, capsize=2.0, markersize=4.0, linewidth=1.25, label="Abrupt Jumps ($\\pm$0.30)")
    ax1.axvline(0.045, color=OI_GREEN, linestyle=":", linewidth=1.3, label="Frozen v0.4 (h=0.045)")
    ax1.set_xlabel("K-BOCPD Skill Hazard h")
    ax1.set_ylabel("Mean Difficulty Mismatch")
    ax1.set_ylim(0.185, 0.305)
    ax1.set_title("(a) Hazard Tradeoff: Nominal vs. Jumps")
    ax1.grid(True, alpha=0.28, linewidth=0.5)
    ax1.legend(loc="upper center", bbox_to_anchor=(0.5, 1.00), ncol=2, frameon=False, fontsize=6.4)

    ao = d["alpha_overload"]
    ax2_t = ax2.twinx()
    ax2_t.spines["top"].set_visible(False)
    ax2_xs = [r["value"] for r in ao]
    l1 = ax2.plot(ax2_xs, [r["overload_violation_mean"] for r in ao], "o-", color=OI_VERMIL,
                  markersize=4.2, linewidth=1.25, label="Overload Rate")
    l2 = ax2_t.plot(ax2_xs, [r["diff_mismatch_mean"] for r in ao], "^--", color=OI_BLUE,
                    markersize=4.2, linewidth=1.25, label="Mismatch")
    l3 = ax2.axvline(0.20, color=OI_GREEN, linestyle=":", linewidth=1.3, label="Frozen ($\\alpha$=0.20)")
    ax2.set_xlabel("Chance Constraint Threshold $\\alpha$")
    ax2.set_ylabel("Empirical Overload Rate", color=OI_VERMIL)
    ax2_t.set_ylabel("Difficulty Mismatch", color=OI_BLUE)
    ax2.set_title("(b) Overload Threshold $\\alpha$ Sensitivity")
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    lines = l1 + l2 + [l3]
    ax2.legend(lines, [l.get_label() for l in lines], loc="center right", frameon=True, framealpha=0.9, fontsize=6.5)

    fig.tight_layout(w_pad=2.0)
    _save(fig, "fig4_sensitivity")


def make_fig5_em_cal(em_data: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.55))

    for idx, run in enumerate(em_data["multi_seed_44_players"]):
        tr = run["em_trace"]
        lbl = "5-seed cohorts (strain-rank init)" if idx == 0 else None
        ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr],
                 color=OI_BLUE, alpha=0.6, linewidth=1.2, label=lbl)
    for run in em_data["init_sensitivity_seed123"]:
        tr = run["em_trace"]
        if run["init_mode"] == "random_uniform":
            ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr],
                     "--", color=OI_ORANGE, linewidth=1.4, label="Random init (seed 123)")
        elif run["init_mode"] == "constant":
            ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr],
                     ":", color=OI_VERMIL, linewidth=1.6, label="Constant init (sign-flip)")
    ax1.axhline(0.0, color=OI_GRAY, linewidth=0.7)
    ax1.set_xlabel("EM-IRT Iteration")
    ax1.set_ylabel("Latent Skill Recovery (Pearson r)")
    ax1.set_title("(a) EM-IRT Identifiability & Convergence")
    ax1.set_ylim(-1.08, 1.08)
    ax1.grid(True, alpha=0.28, linewidth=0.5)
    ax1.legend(loc="center right", frameon=True, framealpha=0.92, fontsize=6.5)

    lc = em_data["large_cohort_120_players"]["test_uncertainty"]
    for key, label, col, marker, ls in [
        ("raw_rf_uncalibrated", f"Raw RF (ECE={lc['raw_rf_uncalibrated']['overload_ece']:.3f})", OI_GRAY, "s", "--"),
        ("heuristic_calibrated_post_refit", f"EM-IRT Scaled (ECE={lc['heuristic_calibrated_post_refit']['overload_ece']:.3f})", OI_BLUE, "o", "-"),
        ("exact_split_conformal_pre_refit", f"Split-Conformal (ECE={lc['exact_split_conformal_pre_refit']['overload_ece']:.3f})", OI_GREEN, "^", "-."),
    ]:
        bins = [b for b in lc[key]["reliability_bins"] if b["count"] >= 3]
        ax2.plot([b["mean_pred_prob"] for b in bins], [b["empirical_freq"] for b in bins],
                 marker=marker, linestyle=ls, markersize=4.4, linewidth=1.25, color=col, label=label)
    ax2.plot([0, 1], [0, 1], "k:", linewidth=0.9, label="Ideal calibration")
    ax2.set_xlabel("Predicted Overload Probability")
    ax2.set_ylabel("Empirical Overload Frequency")
    ax2.set_title("(b) Overload Risk Calibration (120-Player Test)")
    ax2.set_xlim(0.0, 1.0)
    ax2.set_ylim(0.0, 1.0)
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    ax2.legend(loc="upper left", frameon=True, framealpha=0.92, fontsize=6.4)

    fig.tight_layout(w_pad=1.8)
    _save(fig, "fig5_em_calibration")


def make_fig6_latency(scal_data: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.0, 2.20))

    lat = scal_data["controlled_interleaved_latency"]
    keys = [("brs_ec_cal_h1", "H=1 Ctrl"), ("adaptive_bh_brs", "Adaptive v0.4"), ("always_h2_bh_brs", "Always H=2")]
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
    ax1.legend(loc="upper left", frameon=False, fontsize=6.8)

    cs = scal_data["candidate_pool_scaling"]
    sizes = [r["candidate_pool_size"] for r in cs]
    ax2.plot(sizes, [r["h1_mean_ms"] for r in cs], "o-", color=OI_BLUE, markersize=4.2, linewidth=1.25, label="H=1 Mean (ms)")
    ax2.plot(sizes, [r["h2_mean_ms"] for r in cs], "s--", color=OI_VERMIL, markersize=4.0, linewidth=1.25, label="H=2 Mean (ms)")
    ax2.set_xlabel("Candidate Pool Size $|\\mathcal{C}_r|$")
    ax2.set_ylabel("Mean Decision Latency (ms)")
    ax2.set_title("(b) Uncached Pool Scaling (6-Arch Region)")
    ax2.grid(True, alpha=0.28, linewidth=0.5)
    ax2.legend(loc="upper left", frameon=False, fontsize=6.8)

    fig.tight_layout(w_pad=1.8)
    _save(fig, "fig6_latency_scaling")


def write_tables(bench: dict, abl_data: dict, gen_data: dict, scal_data: dict) -> None:
    OUT_TAB.mkdir(parents=True, exist_ok=True)
    sums = bench["summaries"]

    # Table I: ALL 15 evaluated algorithms, accurately bolding best non-oracle values
    non_oracle = [
        ("fixed", "Fixed Encounter"),
        ("random", "Uniform Random"),
        ("continuous_dda_heuristic", "Continuous DDA (Heur.)"),
        ("continuous_dda_em_irt", "Continuous DDA (EM-IRT)"),
        ("feature_shared_linucb", "Cold LinUCB"),
        ("warm_d_linucb", "Warm D-LinUCB"),
        ("warm_thompson_sampling", "Warm Thompson Samp."),
        ("warm_fbca", "Warm FBCA (GP-UCB)"),
        ("brs_ec_cal_h1", "BRS-EC-Cal $H{=}1$ (Ctrl)"),
        ("always_h2_bh_brs", "Always $H{=}2$ BH-BRS$^\\dagger$"),
        ("adaptive_bh_brs_no_anchor", "Adaptive v0.4 (No Anchor)$^\\ddagger$"),
        ("adaptive_bh_brs_frozen", "Adaptive BH-BRS v0.4"),
    ]
    oracles = [
        ("cc_mor_oracle", "CC-MOR v0.1 (Oracle$^*$)"),
        ("continuous_dda_oracle", "Continuous DDA (Oracle$^*$)"),
        ("brs_ec_oracle", "BRS-EC v0.2 (Oracle$^*$)"),
    ]

    # Compute exact best rounded non-oracle values for bolding (handles ties)
    best_mm = min(round(sums[k]["metrics"]["diff_mismatch"]["mean"], 4) for k, _ in non_oracle)
    best_cold = min(round(sums[k]["metrics"]["cold_mismatch"]["mean"], 4) for k, _ in non_oracle)
    best_ov = min(round(sums[k]["metrics"]["overload_violation"]["mean"], 4) for k, _ in non_oracle)
    best_flow = max(round(sums[k]["metrics"]["flow_hit"]["mean"], 4) for k, _ in non_oracle)
    best_uniq = max(round(sums[k]["metrics"]["unique_per_player"]["mean"], 2) for k, _ in non_oracle)
    best_mae = min(round(sums[k]["metrics"]["skill_mae"]["mean"], 4) for k, _ in non_oracle)

    def _fmt(val: float, dec: int, best: float) -> str:
        s = f"{val:.{dec}f}"
        return f"\\textbf{{{s}}}" if round(val, dec) == best else s

    t1 = [
        "\\begin{table*}[!t]",
        "\\centering",
        "\\caption{Independent 50-Seed Benchmark (Seeds 2000--2049, All 15 Evaluated Algorithms, $N{=}12{,}000$ Encounters/Method). Best Non-Oracle Values in \\textbf{Bold} (Ties Shared).}",
        "\\label{tab:benchmark50}",
        "\\setlength{\\tabcolsep}{4.8pt}",
        "\\begin{tabular}{lccccccc}",
        "\\toprule",
        "Method & Mismatch $\\downarrow$ & Cold ($t{<}4$) $\\downarrow$ & Overload $\\downarrow$ & Flow Hit $\\uparrow$ & Unique $\\uparrow$ & Skill MAE $\\downarrow$ & $H{=}2$ Rate$^{\\S}$ \\\\",
        "\\midrule",
    ]
    for k, name in non_oracle:
        m = sums[k]["metrics"]
        mm_v, sd_v = m["diff_mismatch"]["mean"], m["diff_mismatch"]["std"]
        mm_str = f"\\textbf{{{mm_v:.4f}}}$\\pm${sd_v:.4f}" if round(mm_v, 4) == best_mm else f"{mm_v:.4f}$\\pm${sd_v:.4f}"
        t1.append(
            f"{name} & {mm_str} & "
            f"{_fmt(m['cold_mismatch']['mean'], 4, best_cold)} & "
            f"{_fmt(m['overload_violation']['mean'], 4, best_ov)} & "
            f"{_fmt(m['flow_hit']['mean'], 4, best_flow)} & "
            f"{_fmt(m['unique_per_player']['mean'], 2, best_uniq)} & "
            f"{_fmt(m['skill_mae']['mean'], 4, best_mae)} & "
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
        "\\multicolumn{8}{l}{\\footnotesize $^*$Oracle baselines train on simulator \\texttt{true\\_skill} (ceiling reference). $^\\dagger$1/12{,}000 steps had one safe candidate, skipping lookahead.} \\\\",
        "\\multicolumn{8}{l}{\\footnotesize $^\\ddagger$Anchor preservation disabled; matches v0.4 to 4 decimal places. $^{\\S}$Descriptive compute rate (not optimized).}",
        "\\end{tabular}",
        "\\end{table*}",
    ]
    (OUT_TAB / "table1_benchmark50.tex").write_text("\n".join(t1), encoding="utf-8")

    # Table II: Ablation Study
    abl_rows = [
        ("full_adaptive_v04", "Full Adaptive BH-BRS v0.4"),
        ("ablate_h2_lookahead_h1", "$-$ $H{=}2$ Lookahead ($H{=}1$ Ctrl)"),
        ("ablate_adaptive_gating_always_h2", "$-$ Adaptive Gate (Always $H{=}2$)"),
        ("ablate_em_irt_heuristic", "$-$ EM-IRT Surrogate (Heuristic)"),
        ("ablate_regime_switching", "$-$ $K$-BOCPD Regime Switching"),
        ("ablate_chance_constraint", "$-$ Chance Constraint ($\\alpha{=}1.0$)"),
        ("ablate_diversity_w0", "$-$ Diversity Reward ($w_n{=}0$)"),
        ("ablate_ood_wrapper", "$-$ OOD Uncertainty Slope"),
        ("ablate_anchor_preservation", "$-$ Anchor Preservation"),
    ]
    ab = abl_data["ablations"]
    t2 = [
        "\\begin{table}[!t]",
        "\\centering",
        "\\caption{Single-Component 50-Seed Ablation Study (Seeds 2000--2049). Paired $\\Delta = \\text{Variant} - \\text{Full v0.4}$.}",
        "\\label{tab:ablations}",
        "\\footnotesize",
        "\\setlength{\\tabcolsep}{1.6pt}",
        "\\begin{tabular}{lcccc}",
        "\\toprule",
        "Variant & $\\Delta$ Mismatch & $g_{\\text{mm}}$ & $\\Delta$ Overload & Unique \\\\",
        "\\midrule",
    ]
    for k, lbl in abl_rows:
        r = ab[k]
        dmm = r["diff_mismatch"]["delta_vs_full"]
        dov = r["overload_violation"]["delta_vs_full"]
        gmm = r["diff_mismatch"]["hedges_g_vs_full"]
        unq = r["unique_per_player"]["mean"]
        p_val = r["diff_mismatch"]["wilcoxon_p_vs_full"]
        p_str = "$^{*}$" if (p_val is not None and p_val < 0.001) else ""
        t2.append(f"{lbl} & {dmm:+.4f}{p_str} & {gmm:+.2f} & {dov:+.4f} & {unq:.2f} \\\\")
    t2 += [
        "\\bottomrule",
        "\\multicolumn{5}{l}{\\footnotesize $^*$Wilcoxon $p<0.001$. Positive $\\Delta$: worse when ablated.}",
        "\\end{tabular}",
        "\\end{table}",
    ]
    (OUT_TAB / "table2_ablations.tex").write_text("\n".join(t2), encoding="utf-8")

    # Table III: ALL 11 Generalization Stress Tests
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
        ("unseen_6arch_frostpeak", "Unseen Frostpeak+2Arch$^\\dagger$"),
    ]
    t3 = [
        "\\begin{table*}[!t]",
        "\\centering",
        "\\caption{20-Seed Generalization Stress Tests (Seeds 2100--2119, All 11 Scenarios). Cell Format: Mean Mismatch / Overload Violation Rate.}",
        "\\label{tab:generalization}",
        "\\setlength{\\tabcolsep}{5.0pt}",
        "\\begin{tabular}{lcccc}",
        "\\toprule",
        "Scenario & Continuous DDA (EM-IRT) & Warm D-LinUCB & BRS-EC-Cal $H{=}1$ & Adaptive BH-BRS v0.4 \\\\",
        "\\midrule",
    ]
    for sk, sl in scen_list:
        sc = gen_data["scenarios"][sk]
        mms = [sc[mk]["diff_mismatch"]["mean"] for mk in ("continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs")]
        best_m = min(round(x, 4) for x in mms)
        cells = []
        for mk in ("continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs"):
            mv = sc[mk]["diff_mismatch"]["mean"]
            ov = sc[mk]["overload_violation"]["mean"]
            ms = f"\\textbf{{{mv:.4f}}}" if round(mv, 4) == best_m else f"{mv:.4f}"
            cells.append(f"{ms} / {ov:.4f}")
        t3.append(f"{sl} & " + " & ".join(cells) + " \\\\")
    t3 += [
        "\\bottomrule",
        "\\multicolumn{5}{l}{\\footnotesize \\textbf{Bold} indicates lowest mismatch per scenario. $^\\dagger$Observed failure regimes where Continuous DDA (EM-IRT) outperforms Adaptive BH-BRS v0.4.}",
        "\\end{tabular}",
        "\\end{table*}",
    ]
    (OUT_TAB / "table3_generalization.tex").write_text("\n".join(t3), encoding="utf-8")

    # Table IV: Controlled Interleaved Latency & Separated API Timing
    lat = scal_data["controlled_interleaved_latency"]
    api = scal_data["fastapi_end_to_end_latency"]
    t4 = [
        "\\begin{table}[!t]",
        "\\centering",
        "\\caption{Controlled Interleaved Algorithm Latency (ms, 12 Sessions) and End-to-End API Timing (ms).}",
        "\\label{tab:latency}",
        "\\footnotesize",
        "\\setlength{\\tabcolsep}{2.2pt}",
        "\\begin{tabular}{lcccccc}",
        "\\toprule",
        "Policy / Endpoint & Mean & Med. & p95 & p99 & Evals & $H{=}2$ \\\\",
        "\\midrule",
        f"BRS-EC-Cal ($H{{=}}1$) & {lat['brs_ec_cal_h1']['mean_ms']:.2f} & {lat['brs_ec_cal_h1']['median_p50_ms']:.2f} & {lat['brs_ec_cal_h1']['p95_ms']:.2f} & {lat['brs_ec_cal_h1']['p99_ms']:.2f} & {lat['brs_ec_cal_h1']['mean_candidate_evals_per_step']:.0f} & 0.0\\% \\\\",
        f"Adaptive BH-BRS v0.4 & {lat['adaptive_bh_brs']['mean_ms']:.2f} & {lat['adaptive_bh_brs']['median_p50_ms']:.2f} & {lat['adaptive_bh_brs']['p95_ms']:.2f} & {lat['adaptive_bh_brs']['p99_ms']:.2f} & {lat['adaptive_bh_brs']['mean_candidate_evals_per_step']:.0f} & {100*lat['adaptive_bh_brs']['h2_activation_rate']:.1f}\\% \\\\",
        f"Always $H{{=}}2$ BH-BRS & {lat['always_h2_bh_brs']['mean_ms']:.2f} & {lat['always_h2_bh_brs']['median_p50_ms']:.2f} & {lat['always_h2_bh_brs']['p95_ms']:.2f} & {lat['always_h2_bh_brs']['p99_ms']:.2f} & {lat['always_h2_bh_brs']['mean_candidate_evals_per_step']:.0f} & 100.0\\% \\\\",
        "\\midrule",
        f"API \\texttt{{/generate}} & {api['generate_mean_ms']:.2f} & {api['generate_median_ms']:.2f} & {api['generate_p95_ms']:.2f} & --- & --- & --- \\\\",
        f"API \\texttt{{/complete}} & {api['outcome_mean_ms']:.2f} & {api['outcome_median_ms']:.2f} & {api['outcome_p95_ms']:.2f} & --- & --- & --- \\\\",
        "\\bottomrule",
        "\\multicolumn{7}{l}{\\footnotesize ``---'' denotes metric not applicable or not logged for HTTP endpoints.}",
        "\\end{tabular}",
        "\\end{table}",
    ]
    (OUT_TAB / "table4_latency.tex").write_text("\n".join(t4), encoding="utf-8")


def main() -> None:
    em_data = json.loads((V5_RES / "em_irt_calibration_audit.json").read_text(encoding="utf-8"))
    bench = json.loads((V5_RES / "independent_50seed_benchmark.json").read_text(encoding="utf-8"))
    abl = json.loads((V5_RES / "ablation_50seed_results.json").read_text(encoding="utf-8"))
    gen = json.loads((V5_RES / "generalization_20seed_results.json").read_text(encoding="utf-8"))
    scal = json.loads((V5_RES / "scalability_and_quadrature.json").read_text(encoding="utf-8"))
    sens = json.loads(P6_SENS.read_text(encoding="utf-8"))

    make_fig1_benchmark(bench)
    make_fig2_ablations(abl)
    make_fig3_generalization(gen)
    make_fig4_sensitivity(sens)
    make_fig5_em_cal(em_data)
    make_fig6_latency(scal)
    write_tables(bench, abl, gen, scal)
    print("Generated all 6 Phase 6.1 vector PDFs and 4 IEEE tables cleanly.")


if __name__ == "__main__":
    main()
