"""Reproducible Statistical Analysis Pipeline for CAPER Human Playtest Study.

Strict Scientific Design Rules:
  1. Participant (`participant_id`) is the primary independent experimental unit; repeated
     encounters are NEVER treated as independent observations.
  2. Formal, Pilot, and Synthetic/Automated-Test datasets are strictly segregated.
     Automated test records are excluded unless `--allow-synthetic-smoke` is explicitly
     passed, in which case all reports & figures carry explicit SYNTHETIC TEST DATA ONLY banners.
  3. Distinguishes pre-registered confirmatory analyses (H1..H5) from exploratory items.
  4. Reports descriptive statistics, 95% bootstrap CIs, Friedman omnibus + paired Wilcoxon
     tests with Holm-Bonferroni corrections, Cliff's delta / rank-biserial effect sizes,
     Latin-square order/period checks, attrition/missingness diagnostics, psychometric
     subscale scoring (FSS & IMI) + Cronbach's alpha, and subjective-objective correlations.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import math
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import friedmanchisquare, rankdata, spearmanr, wilcoxon


CONDITION_ORDER = ["Condition_A", "Condition_B", "Condition_C"]

# Validated Instrument Scoring Keys
FSS_FLUENCY_ITEMS = ["fss_2", "fss_4", "fss_5", "fss_7", "fss_8", "fss_9"]
FSS_ABSORPTION_ITEMS = ["fss_1", "fss_3", "fss_6", "fss_10"]
FSS_WORRY_ITEMS = ["fss_11", "fss_12", "fss_13"]  # optional check / not averaged into positive flow
FSS_BALANCE_ITEMS = ["fss_14", "fss_15", "fss_16"]  # 14 & 15 difficulty-skill, 16 clear demands

IMI_SUBSCALES = {
    "imi_enjoyment": [
        ("imi_enjoy_1", False),
        ("imi_enjoy_2", False),
        ("imi_enjoy_3_r", True),
        ("imi_enjoy_4", False),
        ("imi_enjoy_5", False),
    ],
    "imi_competence": [
        ("imi_comp_1", False),
        ("imi_comp_2", False),
        ("imi_comp_3_r", True),
        ("imi_comp_4", False),
    ],
    "imi_pressure": [
        ("imi_press_1", False),
        ("imi_press_2", False),
        ("imi_press_3_r", True),
        ("imi_press_4", False),
    ],
}

EXPLORATORY_ITEMS = ["exp_fairness", "exp_variety", "exp_mental_effort", "exp_perceived_challenge"]


def cronbach_alpha(df_items: pd.DataFrame) -> float | None:
    sub = df_items.dropna(axis=0, how="any")
    if len(sub) < 3 or sub.shape[1] < 2:
        return None
    arr = sub.to_numpy(dtype=np.float64)
    k = arr.shape[1]
    item_vars = np.var(arr, axis=0, ddof=1)
    total_var = np.var(np.sum(arr, axis=1), ddof=1)
    if total_var <= 1e-12:
        return None
    return round(float((k / (k - 1.0)) * (1.0 - np.sum(item_vars) / total_var)), 4)


def bootstrap_ci95(values: np.ndarray, seed: int = 42, n_boot: int = 1000) -> list[float] | None:
    clean = values[~np.isnan(values)]
    if len(clean) == 0:
        return None
    if len(clean) == 1:
        v = round(float(clean[0]), 4)
        return [v, v]
    rng = np.random.default_rng(seed)
    means = [float(np.mean(rng.choice(clean, size=len(clean), replace=True))) for _ in range(n_boot)]
    return [round(float(np.percentile(means, 2.5)), 4), round(float(np.percentile(means, 97.5)), 4)]


def cliffs_delta(x: np.ndarray, y: np.ndarray) -> float | None:
    if len(x) == 0 or len(y) == 0:
        return None
    diffs = x[:, None] - y[None, :]
    return round(float((np.sum(diffs > 0) - np.sum(diffs < 0)) / (len(x) * len(y))), 4)


def paired_wilcoxon_with_r(x: np.ndarray, y: np.ndarray) -> dict[str, Any]:
    mask = ~(np.isnan(x) | np.isnan(y))
    xc, yc = x[mask], y[mask]
    n = int(len(xc))
    diff = xc - yc
    nonzero = diff[np.abs(diff) > 1e-12]
    if len(nonzero) < 2:
        return {"n_pairs": n, "p_raw": 1.0, "stat": 0.0, "rank_biserial_r": 0.0, "cliffs_delta": cliffs_delta(xc, yc)}
    stat, p_val = wilcoxon(xc, yc, zero_method="wilcox")
    # Matched-pairs rank-biserial correlation: r_rb = (W+ - W-) / (W+ + W-)
    ranks = rankdata(np.abs(nonzero))
    w_plus = float(np.sum(ranks[nonzero > 0]))
    w_minus = float(np.sum(ranks[nonzero < 0]))
    r_rb = (w_plus - w_minus) / max(w_plus + w_minus, 1e-12)
    return {
        "n_pairs": n,
        "stat": round(float(stat), 4),
        "p_raw": round(float(p_val), 6),
        "rank_biserial_r": round(float(r_rb), 4),
        "cliffs_delta": cliffs_delta(xc, yc),
    }


def holm_bonferroni(p_vals: list[float]) -> list[float]:
    m = len(p_vals)
    if m == 0:
        return []
    indexed = sorted(enumerate(p_vals), key=lambda t: t[1])
    adjusted = [0.0] * m
    running_max = 0.0
    for rank_idx, (orig_idx, p) in enumerate(indexed):
        val = min(1.0, (m - rank_idx) * p)
        running_max = max(running_max, val)
        adjusted[orig_idx] = round(running_max, 6)
    return adjusted


def score_questionnaires(q_df: pd.DataFrame) -> pd.DataFrame:
    """Compute validated FSS & IMI subscale scores plus exploratory scores per participant-block."""
    df = q_df.copy()
    if df.empty:
        return df

    # FSS Fluency & Absorption & Composite Flow (1-9 scale)
    for col in FSS_FLUENCY_ITEMS + FSS_ABSORPTION_ITEMS + FSS_WORRY_ITEMS + FSS_BALANCE_ITEMS:
        if col not in df.columns:
            df[col] = np.nan
    df["fss_fluency"] = df[FSS_FLUENCY_ITEMS].mean(axis=1, skipna=True)
    df["fss_absorption"] = df[FSS_ABSORPTION_ITEMS].mean(axis=1, skipna=True)
    df["fss_flow_composite"] = df[FSS_FLUENCY_ITEMS + FSS_ABSORPTION_ITEMS].mean(axis=1, skipna=True)
    df["fss_worry"] = df[FSS_WORRY_ITEMS].mean(axis=1, skipna=True)
    # FSS Balance optimal midpoint around 5 on 1-9 scale; record raw mean + |item - 5| deviation
    df["fss_balance_raw"] = df[["fss_14", "fss_15"]].mean(axis=1, skipna=True)
    df["fss_balance_deviation"] = (df["fss_balance_raw"] - 5.0).abs()

    # IMI (1-7 scale with reverse scoring 8 - x)
    for sub_name, spec in IMI_SUBSCALES.items():
        cols_vals = []
        for col, rev in spec:
            s = df[col] if col in df.columns else pd.Series(np.nan, index=df.index)
            cols_vals.append((8.0 - s) if rev else s)
        df[sub_name] = pd.concat(cols_vals, axis=1).mean(axis=1, skipna=True)
    return df


def analyze_repeated_encounters_fe(enc_df: pd.DataFrame, outcome_col: str) -> dict[str, Any]:
    """Participant-demeaned Fixed-Effects / Cluster-Robust check accounting for encounters nested in participant_id.

    Avoids pseudo-replication by estimating condition & period contrasts purely within participants
    and computing cluster-robust (participant-level) standard errors.
    """
    sub = enc_df[["participant_id", "condition_id", "block_index", outcome_col]].dropna().copy()
    if len(sub) < 6 or sub["participant_id"].nunique() < 2:
        return {"n_obs": int(len(sub)), "n_participants": int(sub["participant_id"].nunique()), "status": "insufficient_data"}

    sub["y_within"] = sub[outcome_col] - sub.groupby("participant_id")[outcome_col].transform("mean")
    X_cols = ["is_cond_B", "is_cond_C", "block_index_c"]
    sub["is_cond_B"] = (sub["condition_id"] == "Condition_B").astype(float)
    sub["is_cond_C"] = (sub["condition_id"] == "Condition_C").astype(float)
    sub["block_index_c"] = sub["block_index"].astype(float) - float(sub["block_index"].mean())

    # Demean design matrix per participant (exact Two-Way / One-Way Within-Participant Estimator)
    Xw = sub[X_cols].copy()
    for c in X_cols:
        Xw[c] = sub[c] - sub.groupby(sub["participant_id"])[c].transform("mean")
    X = Xw.to_numpy(dtype=np.float64)
    y = sub["y_within"].to_numpy(dtype=np.float64)

    xtx = X.T @ X
    if np.linalg.cond(xtx) > 1e10:
        return {"n_obs": int(len(sub)), "n_participants": int(sub["participant_id"].nunique()), "status": "singular_design"}
    beta = np.linalg.solve(xtx, X.T @ y)
    resid = y - X @ beta

    # Liang-Zeger / Arellano cluster-robust covariance by participant_id
    pids = sub["participant_id"].to_numpy()
    G = int(sub["participant_id"].nunique())
    K = len(X_cols)
    meat = np.zeros((K, K), dtype=np.float64)
    for pid in np.unique(pids):
        idx = pids == pid
        score_g = X[idx].T @ resid[idx]
        meat += np.outer(score_g, score_g)
    dof_adj = (G / max(G - 1, 1)) * ((len(y) - 1) / max(len(y) - G - K, 1))
    inv_xtx = np.linalg.inv(xtx)
    vcov = dof_adj * (inv_xtx @ meat @ inv_xtx)
    se = np.sqrt(np.maximum(1e-12, np.diag(vcov)))

    # Specific contrast: Condition_C minus Condition_B (beta_C - beta_B)
    c_vec = np.array([0.0, 1.0, 0.0]) - np.array([1.0, 0.0, 0.0])
    diff_cb = float(c_vec @ beta)
    se_cb = float(math.sqrt(max(1e-12, float(c_vec @ vcov @ c_vec))))

    return {
        "status": "ok",
        "n_obs": int(len(sub)),
        "n_participants": G,
        "within_effects": {
            "Condition_B_vs_A": {"estimate": round(float(beta[0]), 4), "cluster_se": round(float(se[0]), 4)},
            "Condition_C_vs_A": {"estimate": round(float(beta[1]), 4), "cluster_se": round(float(se[1]), 4)},
            "Condition_C_vs_B_matched": {"estimate": round(diff_cb, 4), "cluster_se": round(se_cb, 4)},
            "Period_slope_per_block": {"estimate": round(float(beta[2]), 4), "cluster_se": round(float(se[2]), 4)},
        },
    }


def run_study_analysis(
    encounters_csv: Path,
    questionnaires_csv: Path,
    sessions_csv: Path,
    out_dir: Path,
    study_tier: str = "pilot",
    allow_synthetic_smoke: bool = False,
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    enc = pd.read_csv(encounters_csv)
    quest = pd.read_csv(questionnaires_csv)
    sess = pd.read_csv(sessions_csv)

    # Strict tier separation safeguard
    if not allow_synthetic_smoke:
        if "is_automated_test" in sess.columns:
            sess = sess[~sess["is_automated_test"].astype(bool)]
        if "study_tier" in sess.columns:
            sess = sess[sess["study_tier"] == study_tier]
        valid_sids = set(sess["session_id"].astype(str))
        enc = enc[enc["session_id"].astype(str).isin(valid_sids)]
        quest = quest[quest["session_id"].astype(str).isin(valid_sids)]
    else:
        study_tier = "SYNTHETIC_SMOKE_TEST_DATA_ONLY"

    is_synthetic = allow_synthetic_smoke or (
        "is_automated_test" in sess.columns and bool(sess["is_automated_test"].astype(bool).any())
    )

    quest_scored = score_questionnaires(quest)

    # Participant-level aggregation per condition
    early_enc = enc[enc["encounter_index_in_block"] <= 3] if "encounter_index_in_block" in enc.columns else enc
    part_early = (
        early_enc.groupby(["participant_id", "condition_id"], as_index=False)
        .agg(
            early_overload_rate=("overload_flag", "mean"),
            early_strain_mean=("observed_gameplay_strain", "mean"),
            early_perceived_challenge=("perceived_challenge_rating", "mean"),
            early_latency_ms=("total_generation_delay_ms", "mean"),
        )
    )
    part_block = (
        enc.groupby(["participant_id", "condition_id", "block_index"], as_index=False)
        .agg(
            n_encounters=("encounter_id", "count"),
            completion_rate=("completed", "mean"),
            strain_mean=("observed_gameplay_strain", "mean"),
            overload_rate=("overload_flag", "mean"),
            unique_compositions=("composition_signature", "nunique"),
            mean_server_ms=("server_inference_ms", "mean"),
            mean_rtt_ms=("client_rtt_ms", "mean"),
            mean_total_delay_ms=("total_generation_delay_ms", "mean"),
            h2_activation_rate=("lookahead_horizon_used", lambda s: float(np.mean(s == 2))),
        )
    )

    merged_pb = pd.merge(
        part_block,
        part_early,
        on=["participant_id", "condition_id"],
        how="left",
    )
    if not quest_scored.empty:
        q_cols = [
            "participant_id", "condition_id", "fss_flow_composite", "fss_fluency", "fss_absorption",
            "fss_balance_raw", "fss_balance_deviation", "imi_enjoyment", "imi_competence",
            "imi_pressure", *EXPLORATORY_ITEMS,
        ]
        avail_q = [c for c in q_cols if c in quest_scored.columns]
        merged_pb = pd.merge(merged_pb, quest_scored[avail_q], on=["participant_id", "condition_id"], how="left")

    # Filter to participants with complete 3-condition data for confirmatory paired tests
    counts_per_p = merged_pb.groupby("participant_id")["condition_id"].nunique()
    complete_pids = sorted(counts_per_p[counts_per_p == 3].index.tolist())
    complete_df = merged_pb[merged_pb["participant_id"].isin(complete_pids)].copy()

    # Descriptive stats & Confirmatory Hypotheses (Participant = Experimental Unit)
    metrics_summary: dict[str, Any] = {}
    paired_metrics = [
        ("early_perceived_challenge", "H1_early_perceived_challenge"),
        ("fss_balance_deviation", "H1_fss_challenge_skill_balance_dev"),
        ("early_overload_rate", "H2_early_overload_rate"),
        ("exp_variety", "H3_perceived_variety"),
        ("unique_compositions", "H3_unique_compositions"),
        ("fss_flow_composite", "Confirmatory_FSS_flow"),
        ("imi_enjoyment", "Secondary_IMI_enjoyment"),
        ("imi_competence", "Secondary_IMI_competence"),
        ("mean_total_delay_ms", "H4_total_latency_ms"),
        ("completion_rate", "Secondary_completion_rate"),
    ]

    p_entries: list[tuple[str, str, float]] = []
    friedman_results: dict[str, Any] = {}
    pairwise_raw: list[dict[str, Any]] = []

    for col, label in paired_metrics:
        if col not in complete_df.columns or complete_df[col].dropna().empty:
            continue
        piv = complete_df.pivot(index="participant_id", columns="condition_id", values=col)
        if not all(c in piv.columns for c in CONDITION_ORDER):
            continue
        piv = piv[CONDITION_ORDER].dropna()
        if len(piv) < 3:
            continue

        cond_desc = {}
        for c in CONDITION_ORDER:
            vals = piv[c].to_numpy(dtype=np.float64)
            cond_desc[c] = {
                "n_participants": int(len(vals)),
                "mean": round(float(np.mean(vals)), 4),
                "sd": round(float(np.std(vals, ddof=1)), 4),
                "median": round(float(np.median(vals)), 4),
                "iqr": round(float(np.percentile(vals, 75) - np.percentile(vals, 25)), 4),
                "ci95": bootstrap_ci95(vals),
            }
        metrics_summary[label] = cond_desc

        if np.allclose(piv["Condition_A"], piv["Condition_B"]) and np.allclose(piv["Condition_B"], piv["Condition_C"]):
            friedman_results[label] = {"chi2": 0.0, "p": 1.0, "kendalls_w": 0.0, "note": "identical_across_conditions"}
        else:
            f_stat, f_p = friedmanchisquare(piv["Condition_A"], piv["Condition_B"], piv["Condition_C"])
            n_p = len(piv)
            kendalls_w = float(f_stat) / max(n_p * (3 - 1), 1)
            friedman_results[label] = {
                "chi2": None if math.isnan(float(f_stat)) else round(float(f_stat), 4),
                "p": None if math.isnan(float(f_p)) else round(float(f_p), 6),
                "kendalls_w": None if math.isnan(kendalls_w) else round(kendalls_w, 4),
            }

        for a_c, b_c in [("Condition_C", "Condition_B"), ("Condition_C", "Condition_A"), ("Condition_B", "Condition_A")]:
            pw = paired_wilcoxon_with_r(piv[a_c].to_numpy(dtype=np.float64), piv[b_c].to_numpy(dtype=np.float64))
            row = {"hypothesis_metric": label, "contrast": f"{a_c} vs {b_c}", **pw}
            pairwise_raw.append(row)
            p_entries.append((label, f"{a_c} vs {b_c}", float(pw["p_raw"])))

    holm_adj = holm_bonferroni([e[2] for e in p_entries])
    for row, p_h in zip(pairwise_raw, holm_adj):
        row["p_holm"] = p_h

    # Psychometric internal consistency (Cronbach's alpha)
    alphas: dict[str, float | None] = {
        "fss_flow_10item": cronbach_alpha(quest_scored[FSS_FLUENCY_ITEMS + FSS_ABSORPTION_ITEMS]) if not quest_scored.empty else None,
        "fss_fluency": cronbach_alpha(quest_scored[FSS_FLUENCY_ITEMS]) if not quest_scored.empty else None,
        "fss_absorption": cronbach_alpha(quest_scored[FSS_ABSORPTION_ITEMS]) if not quest_scored.empty else None,
    }
    for sub_name, spec in IMI_SUBSCALES.items():
        if not quest_scored.empty:
            cols = [c for c, _ in spec if c in quest_scored.columns]
            alphas[sub_name] = cronbach_alpha(quest_scored[cols]) if len(cols) >= 2 else None

    # Order / Learning effect check across Block 1, 2, 3
    order_check = {}
    for col in ("fss_flow_composite", "strain_mean", "completion_rate"):
        if col in merged_pb.columns and not merged_pb[col].dropna().empty:
            by_blk = merged_pb.groupby("block_index")[col].agg(["count", "mean", "std"]).reset_index()
            order_check[col] = [
                {"block_index": int(r["block_index"]), "n": int(r["count"]), "mean": round(float(r["mean"]), 4), "sd": round(float(r["std"]) if not pd.isna(r["std"]) else 0.0, 4)}
                for _, r in by_blk.iterrows()
            ]

    # H5: Subjective-Objective Convergence (Observed Strain vs Perceived Challenge)
    h5_corr: dict[str, Any] = {"status": "insufficient_data"}
    if "perceived_challenge_rating" in enc.columns and not enc["perceived_challenge_rating"].dropna().empty:
        valid_h5 = enc[["participant_id", "observed_gameplay_strain", "perceived_challenge_rating"]].dropna()
        if len(valid_h5) >= 6 and valid_h5["observed_gameplay_strain"].nunique() > 1 and valid_h5["perceived_challenge_rating"].nunique() > 1:
            rho_pool, p_pool = spearmanr(valid_h5["observed_gameplay_strain"], valid_h5["perceived_challenge_rating"])
            within_rhos = []
            for _, grp in valid_h5.groupby("participant_id"):
                if len(grp) >= 4 and grp["perceived_challenge_rating"].nunique() > 1 and grp["observed_gameplay_strain"].nunique() > 1:
                    r_p, _ = spearmanr(grp["observed_gameplay_strain"], grp["perceived_challenge_rating"])
                    if not math.isnan(float(r_p)):
                        within_rhos.append(float(r_p))
            h5_corr = {
                "status": "ok",
                "n_encounters": int(len(valid_h5)),
                "n_participants": int(valid_h5["participant_id"].nunique()),
                "pooled_spearman_rho_exploratory": None if math.isnan(float(rho_pool)) else round(float(rho_pool), 4),
                "pooled_p_exploratory": None if math.isnan(float(p_pool)) else round(float(p_pool), 6),
                "within_participant_median_rho": round(float(np.median(within_rhos)), 4) if within_rhos else None,
                "within_participant_mean_rho": round(float(np.mean(within_rhos)), 4) if within_rhos else None,
            }

    # Nested repeated-encounter participant-clustered FE models
    nested_models = {
        "observed_gameplay_strain": analyze_repeated_encounters_fe(enc, "observed_gameplay_strain"),
        "perceived_challenge_rating": analyze_repeated_encounters_fe(enc, "perceived_challenge_rating"),
    }

    # Attrition & Missingness summary
    attrition = {
        "total_sessions": int(len(sess)),
        "completed_sessions": int((sess["status"] == "completed").sum()) if "status" in sess.columns else 0,
        "withdrawn_sessions": int((sess["status"] == "withdrawn").sum()) if "status" in sess.columns else 0,
        "incomplete_sessions": int((~sess["status"].isin(["completed", "withdrawn"])).sum()) if "status" in sess.columns else 0,
        "complete_within_subject_participants": int(len(complete_pids)),
        "condition_order_counts": sess["condition_order"].value_counts().to_dict() if "condition_order" in sess.columns else {},
    }

    # Participant-level paired plot
    fig_path = out_dir / ("SYNTHETIC_study_paired_plot.png" if is_synthetic else "study_paired_plot.png")
    if not complete_df.empty:
        fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.2))
        for ax, col, title, ylabel in [
            (axes[0], "fss_flow_composite", "Flow Short Scale (Composite)", "Mean Flow (1-9)"),
            (axes[1], "early_overload_rate", "Early-Block Overload Rate (Enc 1-3)", "Overload Proportion"),
        ]:
            if col in complete_df.columns and not complete_df[col].dropna().empty:
                piv = complete_df.pivot(index="participant_id", columns="condition_id", values=col).reindex(columns=CONDITION_ORDER)
                for _, row in piv.iterrows():
                    ax.plot(range(3), row.to_numpy(dtype=float), color="#94a3b8", alpha=0.45, linewidth=1.0)
                means = [float(piv[c].mean()) for c in CONDITION_ORDER]
                ax.plot(range(3), means, marker="o", linewidth=2.5, color="#2563eb", label="Condition Mean")
                ax.set_xticks(range(3))
                ax.set_xticklabels(["Cond A\n(Cont DDA)", "Cond B\n(H=1 Ctrl)", "Cond C\n(BH-BRS)"])
                ax.set_title(title)
                ax.set_ylabel(ylabel)
                ax.grid(alpha=0.25)
        if is_synthetic:
            fig.suptitle("SYNTHETIC TEST DATA ONLY — DO NOT REPORT AS HUMAN STUDY EVIDENCE", color="#dc2626", fontweight="bold")
        fig.tight_layout()
        fig.savefig(fig_path, dpi=160)
        plt.close(fig)

    report = {
        "schema_version": "caper-study-analysis-v1",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "study_tier": study_tier,
        "WARNING_SYNTHETIC_DATA": is_synthetic,
        "attrition_and_counterbalancing": attrition,
        "confirmatory_participant_unit_summary": metrics_summary,
        "friedman_omnibus": friedman_results,
        "pairwise_wilcoxon_holm": pairwise_raw,
        "psychometric_cronbach_alpha": alphas,
        "order_and_learning_effects_by_block": order_check,
        "h5_subjective_objective_convergence": h5_corr,
        "nested_within_participant_cluster_fe": nested_models,
        "figure_path": str(fig_path) if fig_path.exists() else None,
    }
    report_name = "SYNTHETIC_analysis_summary.json" if is_synthetic else "study_analysis_summary.json"
    (out_dir / report_name).write_text(json.dumps(report, indent=2), encoding="utf-8")
    merged_pb.to_csv(out_dir / ("SYNTHETIC_participant_block_summary.csv" if is_synthetic else "participant_block_summary.csv"), index=False)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="CAPER Human Study Reproducible Statistical Analysis")
    parser.add_argument("--encounters-csv", type=Path, required=True)
    parser.add_argument("--questionnaires-csv", type=Path, required=True)
    parser.add_argument("--sessions-csv", type=Path, required=True)
    parser.add_argument("--out-dir", type=Path, default=Path("experiments/study_analysis/output"))
    parser.add_argument("--study-tier", choices=["pilot", "formal"], default="pilot")
    parser.add_argument("--allow-synthetic-smoke", action="store_true")
    args = parser.parse_args()
    res = run_study_analysis(
        encounters_csv=args.encounters_csv,
        questionnaires_csv=args.questionnaires_csv,
        sessions_csv=args.sessions_csv,
        out_dir=args.out_dir,
        study_tier=args.study_tier,
        allow_synthetic_smoke=args.allow_synthetic_smoke,
    )
    print(json.dumps({
        "study_tier": res["study_tier"],
        "is_synthetic": res["WARNING_SYNTHETIC_DATA"],
        "n_sessions": res["attrition_and_counterbalancing"]["total_sessions"],
        "n_complete_participants": res["attrition_and_counterbalancing"]["complete_within_subject_participants"],
    }, indent=2))


if __name__ == "__main__":
    main()
