"""Generate publication-quality vector figures (PDF+PNG) and LaTeX tables directly from experiments/results_v5/*.json."""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
RES_DIR = ROOT / "experiments" / "results_v5"
FIG_DIR = ROOT / "paper" / "figures"
TAB_DIR = ROOT / "paper" / "tables"

plt.rcParams.update(
    {
        "font.family": "serif",
        "font.size": 8.5,
        "axes.titlesize": 9.5,
        "axes.labelsize": 8.5,
        "xtick.labelsize": 7.5,
        "ytick.labelsize": 7.5,
        "legend.fontsize": 7.5,
        "figure.dpi": 300,
        "pdf.fonttype": 42,
        "ps.fonttype": 42,
    }
)


def _save_fig(fig: plt.Figure, name: str) -> None:
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    fig.savefig(FIG_DIR / f"{name}.pdf", bbox_inches="tight")
    fig.savefig(FIG_DIR / f"{name}.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def make_fig1_em_and_calibration(em_data: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.1, 2.75))

    # Panel (a): EM-IRT convergence across 5 seeds + constant init sign-flip warning
    for idx, run in enumerate(em_data["multi_seed_44_players"]):
        tr = run["em_trace"]
        xs = [t["iteration"] for t in tr]
        rs = [t["audit_pearson_r"] for t in tr]
        lbl = "5-seed cohorts (strain-rank init)" if idx == 0 else None
        ax1.plot(xs, rs, color="#1f77b4", alpha=0.55, linewidth=1.2, label=lbl)

    for run in em_data["init_sensitivity_seed123"]:
        if run["init_mode"] == "random_uniform":
            tr = run["em_trace"]
            ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr], "--", color="#ff7f0e", linewidth=1.4, label="Random init (seed 123)")
        elif run["init_mode"] == "constant":
            tr = run["em_trace"]
            ax1.plot([t["iteration"] for t in tr], [t["audit_pearson_r"] for t in tr], ":", color="#d62728", linewidth=1.5, label="Constant init (sign-flip)")

    ax1.axhline(0.0, color="#666666", linewidth=0.7, linestyle="-")
    ax1.set_xlabel("EM-IRT Iteration")
    ax1.set_ylabel("Latent Skill Recovery (Pearson $r$)")
    ax1.set_title("(a) EM-IRT Identifiability & Convergence")
    ax1.set_ylim(-1.05, 1.05)
    ax1.grid(True, alpha=0.25, linewidth=0.5)
    ax1.legend(loc="center right", frameon=True, framealpha=0.9)

    # Panel (b): Reliability diagram on 120-player unseen test cohort
    lc = em_data["large_cohort_120_players"]["test_uncertainty"]
    for key, label, col, marker in [
        ("raw_rf_uncalibrated", "Raw RF (ECE={:.3f})".format(lc["raw_rf_uncalibrated"]["overload_ece"]), "#7f7f7f", "s"),
        ("heuristic_calibrated_post_refit", "EM-IRT Scaled (ECE={:.3f})".format(lc["heuristic_calibrated_post_refit"]["overload_ece"]), "#1f77b4", "o"),
        ("exact_split_conformal_pre_refit", "Split-Conformal (ECE={:.3f})".format(lc["exact_split_conformal_pre_refit"]["overload_ece"]), "#2ca02c", "^"),
    ]:
        bins = [b for b in lc[key]["reliability_bins"] if b["count"] >= 3]
        px = [b["mean_pred_prob"] for b in bins]
        py = [b["empirical_freq"] for b in bins]
        ax2.plot(px, py, marker=marker, markersize=4.5, linewidth=1.3, color=col, label=label)

    ax2.plot([0, 1], [0, 1], "k--", linewidth=0.9, label="Ideal calibration")
    ax2.set_xlabel("Predicted Overload Probability $P(D > D^* + 0.25)$")
    ax2.set_ylabel("Empirical Overload Frequency")
    ax2.set_title("(b) Overload Risk Calibration (120-Player Test)")
    ax2.set_xlim(0.0, 1.0)
    ax2.set_ylim(0.0, 1.0)
    ax2.grid(True, alpha=0.25, linewidth=0.5)
    ax2.legend(loc="upper left", frameon=True, framealpha=0.9)

    fig.tight_layout()
    _save_fig(fig, "fig1_em_calibration")


def make_fig2_benchmark(bench: dict) -> None:
    order = [
        ("random", "Random"),
        ("continuous_dda_heuristic", "DDA-Heur"),
        ("continuous_dda_em_irt", "DDA-IRT"),
        ("feature_shared_linucb", "Cold LinUCB"),
        ("warm_d_linucb", "Warm D-LinUCB"),
        ("warm_thompson_sampling", "Warm TS"),
        ("warm_fbca", "Warm FBCA"),
        ("brs_ec_cal_h1", "BRS-EC-Cal H=1"),
        ("always_h2_bh_brs", "Always H=2"),
        ("adaptive_bh_brs_frozen", "Adaptive v0.4"),
    ]
    sums = bench["summaries"]
    labels = [lbl for _, lbl in order]
    mm = [sums[k]["metrics"]["diff_mismatch"]["mean"] for k, _ in order]
    mm_lo = [mm[i] - sums[k]["metrics"]["diff_mismatch"]["ci95"][0] for i, (k, _) in enumerate(order)]
    mm_hi = [sums[k]["metrics"]["diff_mismatch"]["ci95"][1] - mm[i] for i, (k, _) in enumerate(order)]

    cold = [sums[k]["metrics"]["cold_mismatch"]["mean"] for k, _ in order]
    ov = [sums[k]["metrics"]["overload_violation"]["mean"] for k, _ in order]
    ov_lo = [ov[i] - sums[k]["metrics"]["overload_violation"]["ci95"][0] for i, (k, _) in enumerate(order)]
    ov_hi = [sums[k]["metrics"]["overload_violation"]["ci95"][1] - ov[i] for i, (k, _) in enumerate(order)]

    x = np.arange(len(order))
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.2, 3.0))

    w = 0.38
    ax1.bar(x - w / 2, mm, width=w, color="#4c72b0", yerr=[mm_lo, mm_hi], capsize=2, label="Overall Mismatch")
    ax1.bar(x + w / 2, cold, width=w, color="#dd8452", label="Cold-Start Mismatch (t<4)")
    oracle_mm = sums["brs_ec_oracle"]["metrics"]["diff_mismatch"]["mean"]
    ax1.axhline(oracle_mm, color="#55a868", linestyle="--", linewidth=1.0, label=f"Oracle BRS-EC ({oracle_mm:.3f})")
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels, rotation=32, ha="right")
    ax1.set_ylabel("Difficulty Mismatch $|D - D^*|$")
    ax1.set_title("(a) 50-Seed Tracking Error (95% Bootstrap CI)")
    ax1.grid(True, axis="y", alpha=0.25, linewidth=0.5)
    ax1.legend(loc="upper right", frameon=True, framealpha=0.9)

    colors_ov = ["#8c8c8c"] * 7 + ["#4c72b0", "#55a868", "#c44e52"]
    ax2.bar(x, ov, width=0.6, color=colors_ov, yerr=[ov_lo, ov_hi], capsize=2)
    ax2.axhline(0.20, color="#c44e52", linestyle="--", linewidth=1.0, label="Chance Constraint ($\\alpha = 0.20$)")
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels, rotation=32, ha="right")
    ax2.set_ylabel("Empirical Overload Rate $P(D > D^*+0.25)$")
    ax2.set_title("(b) 50-Seed Overload Violation Rate")
    ax2.grid(True, axis="y", alpha=0.25, linewidth=0.5)
    ax2.legend(loc="upper right", frameon=True, framealpha=0.9)

    fig.tight_layout()
    _save_fig(fig, "fig2_independent_benchmark")


def make_fig3_ablations(abl_data: dict) -> None:
    order = [
        ("ablate_em_irt_heuristic", "- EM-IRT (Heuristic)"),
        ("ablate_chance_constraint", "- Chance Constraint"),
        ("ablate_regime_switching", "- K-BOCPD Drift"),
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
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.1, 2.9), sharey=True)

    ax1.errorbar(d_mm, y, xerr=d_mm_err, fmt="o", color="#1f77b4", capsize=3, markersize=4.5)
    ax1.axvline(0.0, color="#d62728", linestyle="--", linewidth=0.9)
    ax1.set_yticks(y)
    ax1.set_yticklabels(labels)
    ax1.invert_yaxis()
    ax1.set_xlabel("$\\Delta$ Mismatch vs. Full Adaptive v0.4")
    ax1.set_title("(a) Difficulty Mismatch Impact")
    ax1.grid(True, alpha=0.25, linewidth=0.5)

    ax2.errorbar(d_ov, y, xerr=d_ov_err, fmt="s", color="#ff7f0e", capsize=3, markersize=4.5)
    ax2.axvline(0.0, color="#d62728", linestyle="--", linewidth=0.9)
    ax2.set_xlabel("$\\Delta$ Overload Violation vs. Full Adaptive v0.4")
    ax2.set_title("(b) Overload Safety Impact")
    ax2.grid(True, alpha=0.25, linewidth=0.5)

    fig.tight_layout()
    _save_fig(fig, "fig3_ablation_effects")


def make_fig4_generalization(gen_data: dict) -> None:
    scens = [
        ("decoupled_shifted_linear", "Decoupled Linear"),
        ("decoupled_sigmoid", "Decoupled Sigmoid"),
        ("heavy_tailed_noise", "Heavy-Tail Noise"),
        ("high_noise_018", "High Noise (0.18)"),
        ("gradual_skill_drift", "Gradual Drift"),
        ("sudden_bidirectional_jumps", "Bidirectional Jumps"),
        ("temporary_fluctuations", "Transient Slumps"),
        ("missing_obs_25pct", "25% Missing Obs"),
        ("session_T6_short", "Short Session (T=6)"),
        ("session_T45_long", "Long Session (T=45)"),
        ("unseen_6arch_frostpeak", "Unseen Frostpeak+2Arch"),
    ]
    methods = [
        ("continuous_dda_em_irt", "DDA (EM-IRT)", "#8c8c8c"),
        ("warm_d_linucb", "Warm D-LinUCB", "#dd8452"),
        ("brs_ec_cal_h1", "BRS-EC-Cal H=1", "#4c72b0"),
        ("adaptive_bh_brs", "Adaptive BH-BRS v0.4", "#c44e52"),
    ]
    fig, ax = plt.subplots(figsize=(7.1, 3.2))
    x = np.arange(len(scens))
    w = 0.20
    for j, (mk, mlbl, col) in enumerate(methods):
        vals = [gen_data["scenarios"][sk][mk]["diff_mismatch"]["mean"] for sk, _ in scens]
        ax.bar(x + (j - 1.5) * w, vals, width=w, color=col, label=mlbl)
    ax.set_xticks(x)
    ax.set_xticklabels([sl for _, sl in scens], rotation=32, ha="right")
    ax.set_ylabel("Mean Difficulty Mismatch $|D - D^*|$")
    ax.set_title("20-Seed Generalization Stress-Test Across Alternative Simulator & Shift Conditions")
    ax.grid(True, axis="y", alpha=0.25, linewidth=0.5)
    ax.legend(loc="upper right", ncol=2, frameon=True, framealpha=0.9)
    fig.tight_layout()
    _save_fig(fig, "fig4_generalization")


def make_fig5_latency(scal_data: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.1, 2.75))

    lat = scal_data["controlled_interleaved_latency"]
    keys = [("brs_ec_cal_h1", "BRS-EC-Cal H=1"), ("adaptive_bh_brs", "Adaptive v0.4"), ("always_h2_bh_brs", "Always H=2")]
    x = np.arange(len(keys))
    w = 0.24
    ax1.bar(x - w, [lat[k]["median_p50_ms"] for k, _ in keys], width=w, color="#4c72b0", label="Median (p50)")
    ax1.bar(x, [lat[k]["mean_ms"] for k, _ in keys], width=w, color="#55a868", label="Mean")
    ax1.bar(x + w, [lat[k]["p95_ms"] for k, _ in keys], width=w, color="#c44e52", label="95th Percentile")
    ax1.set_xticks(x)
    ax1.set_xticklabels([l for _, l in keys])
    ax1.set_ylabel("Decision Latency (ms)")
    ax1.set_title("(a) Controlled Interleaved Decision Latency")
    ax1.grid(True, axis="y", alpha=0.25, linewidth=0.5)
    ax1.legend(loc="upper left", frameon=True, framealpha=0.9)

    cs = scal_data["candidate_pool_scaling"]
    sizes = [r["candidate_pool_size"] for r in cs]
    ax2.plot(sizes, [r["h1_mean_ms"] for r in cs], "o-", color="#4c72b0", label="H=1 Mean (ms)")
    ax2.plot(sizes, [r["h2_mean_ms"] for r in cs], "s-", color="#c44e52", label="H=2 Mean (ms)")
    ax2.set_xlabel("Candidate Pool Size $|\\mathcal{C}_r|$")
    ax2.set_ylabel("Mean Decision Latency (ms)")
    ax2.set_title("(b) Candidate Pool Scaling (Unseen 6-Arch Region)")
    ax2.grid(True, alpha=0.25, linewidth=0.5)
    ax2.legend(loc="upper left", frameon=True, framealpha=0.9)

    fig.tight_layout()
    _save_fig(fig, "fig5_latency_scaling")


def write_latex_tables(bench: dict, abl_data: dict, gen_data: dict, scal_data: dict) -> None:
    TAB_DIR.mkdir(parents=True, exist_ok=True)
    sums = bench["summaries"]
    paired = bench["paired_comparisons_vs_adaptive_frozen"]

    # Table 1: 50-seed Independent Benchmark
    rows_t1 = [
        ("fixed", "Fixed Encounter"),
        ("random", "Uniform Random"),
        ("continuous_dda_heuristic", "Continuous DDA (Heur.)"),
        ("continuous_dda_em_irt", "Continuous DDA (EM-IRT)"),
        ("feature_shared_linucb", "Cold LinUCB"),
        ("warm_d_linucb", "Warm D-LinUCB"),
        ("warm_thompson_sampling", "Warm Thompson Samp."),
        ("warm_fbca", "Warm FBCA (GP-UCB)"),
        ("brs_ec_cal_h1", "BRS-EC-Cal $H{=}1$ (Ctrl)"),
        ("always_h2_bh_brs", "Always $H{=}2$ BH-BRS"),
        ("adaptive_bh_brs_frozen", "\\textbf{Adaptive BH-BRS v0.4}"),
        ("cc_mor_oracle", "CC-MOR v0.1 (Oracle$^*$)"),
        ("brs_ec_oracle", "BRS-EC v0.2 (Oracle$^*$)"),
    ]
    t1 = [
        "\\begin{table*}[t]",
        "\\centering",
        "\\caption{Independent 50-Seed Benchmark (Seeds 2000--2049, $N{=}12{,}000$ Encounters/Method). Best Non-Oracle Values in \\textbf{Bold}.}",
        "\\label{tab:benchmark50}",
        "\\setlength{\\tabcolsep}{4.5pt}",
        "\\begin{tabular}{lccccccc}",
        "\\toprule",
        "Method & Mismatch $\\downarrow$ & Cold ($t{<}4$) $\\downarrow$ & Overload $\\downarrow$ & Flow Hit $\\uparrow$ & Unique $\\uparrow$ & Skill MAE $\\downarrow$ & $H{=}2$ Rate \\\\",
        "\\midrule",
    ]
    for idx, (k, name) in enumerate(rows_t1):
        if idx == 11:
            t1.append("\\midrule")
        m = sums[k]["metrics"]
        t1.append(
            f"{name} & "
            f"{m['diff_mismatch']['mean']:.4f}$\\pm${m['diff_mismatch']['std']:.4f} & "
            f"{m['cold_mismatch']['mean']:.4f} & "
            f"{m['overload_violation']['mean']:.4f} & "
            f"{m['flow_hit']['mean']:.4f} & "
            f"{m['unique_per_player']['mean']:.2f} & "
            f"{m['skill_mae']['mean']:.4f} & "
            f"{m['h2_rate']['mean']:.3f} \\\\"
        )
    t1 += [
        "\\bottomrule",
        "\\multicolumn{8}{l}{\\footnotesize $^*$Historical oracle baselines use simulator \\texttt{true\\_skill} labels during RF training and are excluded from fair non-oracle ranking.}",
        "\\end{tabular}",
        "\\end{table*}",
    ]
    (TAB_DIR / "table1_benchmark50.tex").write_text("\n".join(t1), encoding="utf-8")

    # Table 2: Ablation table
    abl_rows = [
        ("full_adaptive_v04", "\\textbf{Full Adaptive BH-BRS v0.4}"),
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
        "\\begin{table}[t]",
        "\\centering",
        "\\caption{Single-Component 50-Seed Ablation Study (Seeds 2000--2049). $\\Delta$ Computed Paired Against Full v0.4.}",
        "\\label{tab:ablations}",
        "\\footnotesize",
        "\\setlength{\\tabcolsep}{2.5pt}",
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
        p_str = ""
        if r["diff_mismatch"]["wilcoxon_p_vs_full"] is not None and r["diff_mismatch"]["wilcoxon_p_vs_full"] < 0.001:
            p_str = "$^{*}$"
        t2.append(f"{lbl} & {dmm:+.4f}{p_str} & {gmm:+.2f} & {dov:+.4f} & {unq:.2f} \\\\")
    t2 += ["\\bottomrule", "\\end{tabular}", "\\end{table}"]
    (TAB_DIR / "table2_ablations.tex").write_text("\n".join(t2), encoding="utf-8")

    # Table 3: Generalization highlights
    scen_list = [
        ("decoupled_shifted_linear", "Decoupled Linear"),
        ("decoupled_sigmoid", "Decoupled Sigmoid"),
        ("heavy_tailed_noise", "Heavy-Tail Noise"),
        ("gradual_skill_drift", "Gradual Drift"),
        ("sudden_bidirectional_jumps", "Bidirectional Jumps"),
        ("temporary_fluctuations", "Transient Slumps"),
        ("missing_obs_25pct", "25\\% Missing Obs"),
        ("session_T6_short", "Short Session ($T{=}6$)"),
        ("unseen_6arch_frostpeak", "Unseen Frostpeak+2Arch"),
    ]
    t3 = [
        "\\begin{table*}[t]",
        "\\centering",
        "\\caption{20-Seed Generalization Stress Test (Seeds 2100--2119): Mismatch / Overload Violation Rate.}",
        "\\label{tab:generalization}",
        "\\setlength{\\tabcolsep}{4.5pt}",
        "\\begin{tabular}{lcccc}",
        "\\toprule",
        "Scenario & Continuous DDA (IRT) & Warm D-LinUCB & BRS-EC-Cal $H{=}1$ & Adaptive BH-BRS v0.4 \\\\",
        "\\midrule",
    ]
    for sk, sl in scen_list:
        sc = gen_data["scenarios"][sk]
        cells = []
        for mk in ("continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs"):
            mm_v = sc[mk]["diff_mismatch"]["mean"]
            ov_v = sc[mk]["overload_violation"]["mean"]
            cells.append(f"{mm_v:.4f} / {ov_v:.4f}")
        t3.append(f"{sl} & " + " & ".join(cells) + " \\\\")
    t3 += ["\\bottomrule", "\\end{tabular}", "\\end{table*}"]
    (TAB_DIR / "table3_generalization.tex").write_text("\n".join(t3), encoding="utf-8")

    # Table 4: Controlled Interleaved Latency & Scaling
    lat = scal_data["controlled_interleaved_latency"]
    api = scal_data["fastapi_end_to_end_latency"]
    t4 = [
        "\\begin{table}[t]",
        "\\centering",
        "\\caption{Controlled Interleaved Latency (12 Sessions, Unified Engine) \\& Live API Timing.}",
        "\\label{tab:latency}",
        "\\footnotesize",
        "\\setlength{\\tabcolsep}{2.5pt}",
        "\\begin{tabular}{lcccccc}",
        "\\toprule",
        "Policy / Endpoint & Mean & Med. & p95 & p99 & Evals & $H{=}2$ \\\\",
        "\\midrule",
        f"BRS-EC-Cal ($H{{=}}1$) & {lat['brs_ec_cal_h1']['mean_ms']:.2f} & {lat['brs_ec_cal_h1']['median_p50_ms']:.2f} & {lat['brs_ec_cal_h1']['p95_ms']:.2f} & {lat['brs_ec_cal_h1']['p99_ms']:.2f} & {lat['brs_ec_cal_h1']['mean_candidate_evals_per_step']:.0f} & 0.0\\% \\\\",
        f"Adaptive BH-BRS v0.4 & {lat['adaptive_bh_brs']['mean_ms']:.2f} & {lat['adaptive_bh_brs']['median_p50_ms']:.2f} & {lat['adaptive_bh_brs']['p95_ms']:.2f} & {lat['adaptive_bh_brs']['p99_ms']:.2f} & {lat['adaptive_bh_brs']['mean_candidate_evals_per_step']:.0f} & {100*lat['adaptive_bh_brs']['h2_activation_rate']:.1f}\\% \\\\",
        f"Always $H{{=}}2$ BH-BRS & {lat['always_h2_bh_brs']['mean_ms']:.2f} & {lat['always_h2_bh_brs']['median_p50_ms']:.2f} & {lat['always_h2_bh_brs']['p95_ms']:.2f} & {lat['always_h2_bh_brs']['p99_ms']:.2f} & {lat['always_h2_bh_brs']['mean_candidate_evals_per_step']:.0f} & 100\\% \\\\",
        "\\midrule",
        f"API \\texttt{{/generate}} & {api['generate_mean_ms']:.2f} & {api['generate_median_ms']:.2f} & {api['generate_p95_ms']:.2f} & --- & --- & --- \\\\",
        f"API \\texttt{{/complete}} & {api['outcome_mean_ms']:.2f} & {api['outcome_median_ms']:.2f} & {api['outcome_p95_ms']:.2f} & --- & --- & --- \\\\",
        "\\bottomrule",
        "\\end{tabular}",
        "\\end{table}",
    ]
    (TAB_DIR / "table4_latency.tex").write_text("\n".join(t4), encoding="utf-8")


def main() -> None:
    em_data = json.loads((RES_DIR / "em_irt_calibration_audit.json").read_text(encoding="utf-8"))
    bench = json.loads((RES_DIR / "independent_50seed_benchmark.json").read_text(encoding="utf-8"))
    abl = json.loads((RES_DIR / "ablation_50seed_results.json").read_text(encoding="utf-8"))
    gen = json.loads((RES_DIR / "generalization_20seed_results.json").read_text(encoding="utf-8"))
    scal = json.loads((RES_DIR / "scalability_and_quadrature.json").read_text(encoding="utf-8"))

    make_fig1_em_and_calibration(em_data)
    make_fig2_benchmark(bench)
    make_fig3_ablations(abl)
    make_fig4_generalization(gen)
    make_fig5_latency(scal)
    write_latex_tables(bench, abl, gen, scal)
    print("Generated 5 vector figures (PDF+PNG) and 4 LaTeX tables from Phase 5 outputs.")


if __name__ == "__main__":
    main()
