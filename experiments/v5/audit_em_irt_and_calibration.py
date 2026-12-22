"""Phase 5 EM-IRT Identifiability, Convergence, and Conformal Calibration Audit.

Preserves existing artifacts under models/difficulty_model_v3/ and writes all
audit measurements to experiments/results_v5/em_irt_calibration_audit.json.
"""
from __future__ import annotations

import argparse
import json
import math
import random
import sys
from pathlib import Path

import numpy as np
from scipy.stats import spearmanr
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import GroupKFold, GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.candidate_generator import CandidateGenerator
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from models.difficulty_model_v3.train_difficulty_v3 import (
    OfflineEncounterObs,
    _build_X,
    _infer_player_theta_map,
    generate_observable_cohort,
)
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent
from algorithm.player_model.telemetry_features import extract_behaviour_features, extract_observed_difficulty


def _split_conformal_quantile(abs_err: np.ndarray, scale_denom: np.ndarray, alpha: float = 0.05) -> float:
    """Exact finite-sample split-conformal quantile q_hat on standardized residuals |y - mu| / sigma."""
    scores = np.asarray(abs_err, dtype=np.float64) / np.maximum(np.asarray(scale_denom, dtype=np.float64), 1e-6)
    n = len(scores)
    q_level = min(1.0, math.ceil((n + 1) * (1.0 - alpha)) / max(n, 1))
    return float(np.quantile(scores, q_level, method="higher" if hasattr(np, "quantile") else "linear"))


def _eval_uncertainty_metrics(
    y_true: np.ndarray,
    mu: np.ndarray,
    tot_std: np.ndarray,
    d_star: float = 0.50,
    overload_margin: float = 0.25,
    n_bins: int = 10,
) -> dict[str, object]:
    """Compute interval coverage (95%, 80%), width, Winkler score, Gaussian NLL, overload Brier/ECE, and reliability bins."""
    y = np.asarray(y_true, dtype=np.float64)
    m = np.asarray(mu, dtype=np.float64)
    s = np.maximum(np.asarray(tot_std, dtype=np.float64), 1e-6)
    err = np.abs(y - m)

    # 95% and 80% normal prediction intervals
    w95 = 2.0 * 1.959963984540054 * s
    lo95, hi95 = m - 1.959963984540054 * s, m + 1.959963984540054 * s
    cov95 = float(np.mean((y >= lo95) & (y <= hi95)))

    lo80, hi80 = m - 1.2815515655446004 * s, m + 1.2815515655446004 * s
    cov80 = float(np.mean((y >= lo80) & (y <= hi80)))

    # Winkler score at alpha=0.05
    alpha = 0.05
    winkler = w95 + (2.0 / alpha) * np.maximum(lo95 - y, 0.0) + (2.0 / alpha) * np.maximum(y - hi95, 0.0)

    # Gaussian NLL
    nll = 0.5 * np.log(2.0 * math.pi * (s ** 2)) + 0.5 * ((y - m) ** 2) / (s ** 2)

    # Overload event P(D > d_star + 0.25) calibration
    thresh = d_star + overload_margin
    z_thr = (thresh - m) / s
    # Normal survival function 1 - Phi(z)
    from scipy.stats import norm
    p_over = norm.sf(z_thr)
    y_over = (y > thresh).astype(np.float64)
    brier = float(np.mean((p_over - y_over) ** 2))

    # ECE over uniform probability bins
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    rel_bins = []
    for b in range(n_bins):
        lo_b, hi_b = edges[b], edges[b + 1]
        if b == n_bins - 1:
            mask = (p_over >= lo_b) & (p_over <= hi_b)
        else:
            mask = (p_over >= lo_b) & (p_over < hi_b)
        cnt = int(np.sum(mask))
        if cnt > 0:
            conf_mean = float(np.mean(p_over[mask]))
            acc_mean = float(np.mean(y_over[mask]))
            ece += (cnt / len(y)) * abs(acc_mean - conf_mean)
            rel_bins.append(
                {
                    "bin": b,
                    "range": [round(float(lo_b), 2), round(float(hi_b), 2)],
                    "count": cnt,
                    "mean_pred_prob": round(conf_mean, 4),
                    "empirical_freq": round(acc_mean, 4),
                }
            )
        else:
            rel_bins.append(
                {
                    "bin": b,
                    "range": [round(float(lo_b), 2), round(float(hi_b), 2)],
                    "count": 0,
                    "mean_pred_prob": None,
                    "empirical_freq": None,
                }
            )

    # Also compute coverage by player-clustered SE
    return {
        "n": int(len(y)),
        "mae": round(float(mean_absolute_error(y, m)), 5),
        "rmse": round(float(root_mean_squared_error(y, m)), 5),
        "r2": round(float(r2_score(y, m)), 5),
        "cov_95": round(cov95, 5),
        "cov_80": round(cov80, 5),
        "mean_width_95": round(float(np.mean(w95)), 5),
        "winkler_95": round(float(np.mean(winkler)), 5),
        "gaussian_nll": round(float(np.mean(nll)), 5),
        "overload_base_rate": round(float(np.mean(y_over)), 5),
        "overload_mean_pred": round(float(np.mean(p_over)), 5),
        "overload_brier": round(brier, 5),
        "overload_ece": round(float(ece), 5),
        "reliability_bins": rel_bins,
    }


def _generate_skewed_cohort(n_players: int, encounters_per_player: int, seed: int, skill_mode: str = "skewed_low") -> tuple[list[OfflineEncounterObs], SimulationEnvironment]:
    """Generate cohort with non-uniform true_skill distribution or shifted telemetry noise."""
    rng = random.Random(seed)
    np_rng = np.random.default_rng(seed)
    env = SimulationEnvironment()
    cand_gen = CandidateGenerator(env.library)
    outcome_model = ProbabilisticOutcomeModel(env.library)
    region_ids = env.regions.list_ids()
    region_pools = {rid: cand_gen.generate(env.create_context(rid), seed=seed).valid for rid in region_ids}

    obs_list: list[OfflineEncounterObs] = []
    for pidx in range(n_players):
        player_id = f"{skill_mode}_p_{pidx:03d}"
        if skill_mode == "skewed_low":
            ts = float(0.14 + 0.78 * np_rng.beta(1.5, 4.5))
            noise_std = 0.055
        elif skill_mode == "bimodal":
            ts = float(rng.uniform(0.14, 0.34) if pidx % 2 == 0 else rng.uniform(0.70, 0.92))
            noise_std = 0.055
        elif skill_mode == "high_noise_shift":
            ts = float(rng.uniform(0.14, 0.92))
            noise_std = 0.14
        else:
            ts = float(rng.uniform(0.14, 0.92))
            noise_std = 0.055
        params = LatentPlayerParams(
            true_skill=ts,
            aggression=rng.uniform(0.15, 0.90),
            defensive=rng.uniform(0.15, 0.90),
            evasive=rng.uniform(0.15, 0.90),
            resource_discipline=rng.uniform(0.18, 0.90),
            telemetry_noise_std=noise_std,
        )
        agent = SyntheticPlayerAgent(agent_id=player_id, archetype_label=skill_mode, params=params)
        for eidx in range(encounters_per_player):
            rid = rng.choice(region_ids)
            ctx = env.create_context(rid)
            comp = rng.choice(region_pools[rid])
            base_d = min(1.0, comp.base_difficulty_sum(env.library) / max(ctx.region.max_enemies * 0.40, 1.0))
            out = outcome_model.simulate(
                encounter_id=f"{player_id}_{eidx}",
                composition=comp,
                agent=agent,
                context=ctx,
                seed=seed + pidx * 701 + eidx,
                predicted_difficulty_hint=base_d,
            )
            tel = out.telemetry
            y_strain = extract_observed_difficulty(tel)
            b_obs = extract_behaviour_features(tel)
            obs_list.append(
                OfflineEncounterObs(
                    player_id=player_id,
                    region_id=rid,
                    composition=comp,
                    context=ctx,
                    baseline_d=base_d,
                    y_strain=y_strain,
                    completed=bool(tel.completed and tel.player_survived and not tel.abandoned),
                    beh_aggressive=b_obs.aggressive,
                    beh_defensive=b_obs.defensive,
                    beh_resource=b_obs.resource_conscious,
                    audit_only_true_skill=params.true_skill,
                )
            )
    return obs_list, env


def run_single_em_audit(
    n_players: int = 44,
    encounters_per_player: int = 25,
    seed: int = 123,
    n_em_iters: int = 12,
    init_mode: str = "strain_rank",
    anchor_mode: str = "rank_uniform",
    obs_override: tuple[list[OfflineEncounterObs], SimulationEnvironment] | None = None,
) -> dict[str, object]:
    """Run in-memory EM-IRT + calibration audit without overwriting saved production artifacts."""
    if obs_override is None:
        obs_list, env = generate_observable_cohort(
            n_players=n_players, encounters_per_player=encounters_per_player, seed=seed
        )
    else:
        obs_list, env = obs_override
    archetype_order = env.library.list_ids()
    groups = np.asarray([o.player_id for o in obs_list])
    y_all = np.asarray([o.y_strain for o in obs_list])
    idx_all = np.arange(len(obs_list))

    outer = GroupShuffleSplit(n_splits=1, test_size=0.22, random_state=seed)
    tv_idx, test_idx = next(outer.split(idx_all, y_all, groups))
    tv_groups = groups[tv_idx]
    inner = GroupShuffleSplit(n_splits=1, test_size=0.26, random_state=seed + 1)
    tr_rel, val_rel = next(inner.split(tv_idx, y_all[tv_idx], tv_groups))
    train_idx = tv_idx[tr_rel]
    val_idx = tv_idx[val_rel]

    train_obs = [obs_list[i] for i in train_idx]
    val_obs = [obs_list[i] for i in val_idx]
    test_obs = [obs_list[i] for i in test_idx]

    train_by_p: dict[str, list[OfflineEncounterObs]] = {}
    for o in train_obs:
        train_by_p.setdefault(o.player_id, []).append(o)

    rng_init = random.Random(seed + 99)
    if init_mode == "strain_rank":
        raw_init = {
            pid: float(np.mean([o.baseline_d + 0.30 * float(o.completed) - 0.65 * o.y_strain for o in rows]))
            for pid, rows in train_by_p.items()
        }
        vals = np.array(list(raw_init.values()))
        ranks = np.argsort(np.argsort(vals))
        theta_train = {
            pid: float(0.16 + 0.72 * (ranks[i] / max(len(ranks) - 1, 1)))
            for i, pid in enumerate(raw_init.keys())
        }
    elif init_mode == "random_uniform":
        theta_train = {pid: rng_init.uniform(0.16, 0.90) for pid in sorted(train_by_p.keys())}
    elif init_mode == "constant":
        theta_train = {pid: 0.50 for pid in sorted(train_by_p.keys())}
    else:
        raise ValueError(f"Unknown init_mode={init_mode}")

    grid_c = np.linspace(0.05, 0.95, 31, dtype=np.float64)
    em_trace: list[dict[str, float]] = []
    gkf = GroupKFold(n_splits=min(5, len(train_by_p)))
    tr_groups_arr = np.asarray([o.player_id for o in train_obs])

    for it in range(n_em_iters):
        X_tr, y_tr = _build_X(train_obs, theta_train, env.library, archetype_order)
        inferred: dict[str, float] = {}
        for fold_tr, fold_oof in gkf.split(X_tr, y_tr, tr_groups_arr):
            fold_model = CalibratedDifficultyModelV3(archetype_order=archetype_order, random_state=seed + it)
            fold_model.fit(X_tr[fold_tr], y_tr[fold_tr])
            oof_by_p: dict[str, list[OfflineEncounterObs]] = {}
            for i in fold_oof:
                o = train_obs[int(i)]
                oof_by_p.setdefault(o.player_id, []).append(o)
            inferred.update(_infer_player_theta_map(oof_by_p, fold_model, env.library, archetype_order, grid_c))

        sorted_pids = sorted(inferred.keys(), key=lambda k: inferred[k])
        if anchor_mode == "rank_uniform":
            q_grid = np.linspace(0.16, 0.90, len(sorted_pids))
            next_theta = {pid: float(q_grid[rank]) for rank, pid in enumerate(sorted_pids)}
        elif anchor_mode == "mean_var_affine":
            raw_v = np.array([inferred[p] for p in sorted_pids], dtype=np.float64)
            z = (raw_v - np.mean(raw_v)) / max(float(np.std(raw_v)), 1e-6)
            scaled = np.clip(0.53 + 0.22 * z, 0.10, 0.92)
            next_theta = {pid: float(scaled[idx]) for idx, pid in enumerate(sorted_pids)}
        else:
            next_theta = inferred

        delta_theta = float(np.mean([abs(next_theta[p] - theta_train[p]) for p in next_theta]))
        true_vals = [train_by_p[p][0].audit_only_true_skill for p in sorted_pids]
        inf_vals = [next_theta[p] for p in sorted_pids]
        corr_r = float(np.corrcoef(inf_vals, true_vals)[0, 1])
        spearman_rho = float(spearmanr(inf_vals, true_vals).statistic)
        mae_theta = float(np.mean(np.abs(np.asarray(inf_vals) - np.asarray(true_vals))))
        theta_train = next_theta
        em_trace.append(
            {
                "iteration": it + 1,
                "mean_theta_delta": round(delta_theta, 5),
                "audit_pearson_r": round(corr_r, 4),
                "audit_spearman_rho": round(spearman_rho, 4),
                "audit_theta_mae": round(mae_theta, 4),
            }
        )

    # Fit train-only model
    em_model = CalibratedDifficultyModelV3(archetype_order=archetype_order, random_state=seed)
    X_tr_final, y_tr_final = _build_X(train_obs, theta_train, env.library, archetype_order)
    em_model.fit(X_tr_final, y_tr_final)

    val_by_p: dict[str, list[OfflineEncounterObs]] = {}
    for o in val_obs:
        val_by_p.setdefault(o.player_id, []).append(o)
    val_fit_obs = {pid: rows[:12] for pid, rows in val_by_p.items()}
    val_eval_rows = [o for rows in val_by_p.values() for o in rows[12:]]
    theta_val = _infer_player_theta_map(val_fit_obs, em_model, env.library, archetype_order, grid_c)
    X_val_eval, y_val_eval = _build_X(val_eval_rows, theta_val, env.library, archetype_order)
    cal_stats = em_model.calibrate_conformal(X_val_eval, y_val_eval, target_coverage=0.95)

    test_by_p: dict[str, list[OfflineEncounterObs]] = {}
    for o in test_obs:
        test_by_p.setdefault(o.player_id, []).append(o)
    test_fit_obs = {pid: rows[:12] for pid, rows in test_by_p.items()}
    test_eval_rows = [o for rows in test_by_p.values() for o in rows[12:]]
    theta_test = _infer_player_theta_map(test_fit_obs, em_model, env.library, archetype_order, grid_c)
    X_test_eval, y_test_eval = _build_X(test_eval_rows, theta_test, env.library, archetype_order)

    # Compare 3 uncertainty definitions on test_eval_rows:
    # (1) raw RF std only (uncalibrated)
    mu_test_raw, rf_test_raw = em_model.raw_predict_batch(X_test_eval)
    # (2) existing heuristic calibrate_conformal (pre-refit model)
    mu_pre, _, tot_pre = em_model.predict_batch_calibrated(X_test_eval)
    # (3) exact split-conformal standardized quantile on top of sqrt(rf_std^2 + obs_sigma^2)
    mu_val_raw, rf_val_raw = em_model.raw_predict_batch(X_val_eval)
    base_val_std = np.sqrt(np.maximum(rf_val_raw, 0.02) ** 2 + cal_stats.obs_noise_sigma ** 2)
    q95_std = _split_conformal_quantile(np.abs(y_val_eval - mu_val_raw), base_val_std, alpha=0.05)
    base_test_std = np.sqrt(np.maximum(rf_test_raw, 0.02) ** 2 + cal_stats.obs_noise_sigma ** 2)
    # Express q95_std as equivalent 1.96-multiplier std so 95% interval is exact conformal
    tot_split_conf = (q95_std / 1.959963984540054) * base_test_std

    # (4) Refitted train+val model copying cal_stats (what train_difficulty_v3.py saves!)
    combined_tv_obs = train_obs + val_obs
    combined_by_p = {**train_by_p, **val_by_p}
    comb_raw = _infer_player_theta_map(combined_by_p, em_model, env.library, archetype_order, grid_c)
    c_sorted = sorted(comb_raw.keys(), key=lambda k: comb_raw[k])
    q_comb = np.linspace(0.16, 0.90, len(c_sorted))
    comb_theta = {pid: float(q_comb[rank]) for rank, pid in enumerate(c_sorted)}
    X_tv, y_tv = _build_X(combined_tv_obs, comb_theta, env.library, archetype_order)
    refit_model = CalibratedDifficultyModelV3(archetype_order=archetype_order, random_state=seed)
    refit_model.fit(X_tv, y_tv)
    refit_model.calibration = cal_stats
    mu_refit, _, tot_refit = refit_model.predict_batch_calibrated(X_test_eval)

    test_pids_sorted = sorted(test_by_p.keys())
    test_true = [test_by_p[p][0].audit_only_true_skill for p in test_pids_sorted]
    test_inf = [theta_test[p] for p in test_pids_sorted]

    return {
        "seed": seed,
        "n_players": n_players,
        "split_counts": {
            "train_players": len(train_by_p),
            "val_players": len(val_by_p),
            "test_players": len(test_by_p),
            "val_eval_n": len(val_eval_rows),
            "test_eval_n": len(test_eval_rows),
        },
        "init_mode": init_mode,
        "anchor_mode": anchor_mode,
        "em_trace": em_trace,
        "cal_stats": {
            "rf_scale": cal_stats.rf_scale,
            "obs_noise_sigma": cal_stats.obs_noise_sigma,
            "raw_rf_val_cov": cal_stats.raw_rf_val_coverage,
            "heuristic_val_cov": cal_stats.empirical_val_coverage,
            "exact_split_conformal_q95_factor": round(q95_std, 5),
        },
        "test_skill_recovery": {
            "pearson_r": round(float(np.corrcoef(test_inf, test_true)[0, 1]), 4),
            "spearman_rho": round(float(spearmanr(test_inf, test_true).statistic), 4),
            "theta_mae": round(float(np.mean(np.abs(np.asarray(test_inf) - np.asarray(test_true)))), 4),
        },
        "test_uncertainty": {
            "raw_rf_uncalibrated": _eval_uncertainty_metrics(y_test_eval, mu_test_raw, rf_test_raw),
            "heuristic_calibrated_pre_refit": _eval_uncertainty_metrics(y_test_eval, mu_pre, tot_pre),
            "heuristic_calibrated_post_refit": _eval_uncertainty_metrics(y_test_eval, mu_refit, tot_refit),
            "exact_split_conformal_pre_refit": _eval_uncertainty_metrics(y_test_eval, mu_test_raw, tot_split_conf),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Phase 5 EM-IRT & Calibration Audit")
    parser.add_argument("--out", default=str(ROOT / "experiments" / "results_v5" / "em_irt_calibration_audit.json"))
    args = parser.parse_args()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    # 1. Exact reproduction + 12-iteration convergence across 5 independent cohort seeds (44 players)
    multi_seed_44 = []
    for s in (123, 223, 323, 423, 523):
        multi_seed_44.append(run_single_em_audit(n_players=44, encounters_per_player=25, seed=s, n_em_iters=12))

    # 2. Initialization sensitivity on seed 123 (strain_rank vs random_uniform vs constant)
    init_sensitivity = []
    for im in ("strain_rank", "random_uniform", "constant"):
        init_sensitivity.append(
            run_single_em_audit(n_players=44, encounters_per_player=25, seed=123, n_em_iters=12, init_mode=im)
        )

    # 3. Large cohort calibration audit (120 players -> ~32 test players = 416 test points)
    large_cohort = run_single_em_audit(n_players=120, encounters_per_player=25, seed=901, n_em_iters=8)

    # 4. Identifiability & Calibration under non-uniform skill and noise shift
    # Train on standard uniform 120-player cohort, evaluate saved existing v3 model under shifted cohorts!
    saved_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    shift_reports = {}
    grid_c = np.linspace(0.05, 0.95, 31, dtype=np.float64)
    for idx, mode in enumerate(("uniform_fresh", "skewed_low", "bimodal", "high_noise_shift")):
        obs_s, env_s = _generate_skewed_cohort(n_players=30, encounters_per_player=25, seed=950 + idx * 17, skill_mode=mode)
        arch_s = env_s.library.list_ids()
        by_p: dict[str, list[OfflineEncounterObs]] = {}
        for o in obs_s:
            by_p.setdefault(o.player_id, []).append(o)
        fit_obs = {pid: rows[:12] for pid, rows in by_p.items()}
        eval_rows = [o for rows in by_p.values() for o in rows[12:]]
        theta_inf = _infer_player_theta_map(fit_obs, saved_v3, env_s.library, arch_s, grid_c)
        X_ev, y_ev = _build_X(eval_rows, theta_inf, env_s.library, arch_s)
        mu_ev, _, tot_ev = saved_v3.predict_batch_calibrated(X_ev)
        pids = sorted(by_p.keys())
        t_true = [by_p[p][0].audit_only_true_skill for p in pids]
        t_inf = [theta_inf[p] for p in pids]
        shift_reports[mode] = {
            "n_players": len(pids),
            "n_eval": len(eval_rows),
            "skill_pearson_r": round(float(np.corrcoef(t_inf, t_true)[0, 1]), 4),
            "skill_spearman_rho": round(float(spearmanr(t_inf, t_true).statistic), 4),
            "uncertainty_saved_v3": _eval_uncertainty_metrics(y_ev, mu_ev, tot_ev),
        }

    # 5. Anchor sensitivity under skewed_low cohort (does rank_uniform distort latent distribution?)
    obs_skew, env_skew = _generate_skewed_cohort(n_players=60, encounters_per_player=25, seed=990, skill_mode="skewed_low")
    anchor_skew = {
        am: run_single_em_audit(
            n_players=60,
            encounters_per_player=25,
            seed=990,
            n_em_iters=8,
            anchor_mode=am,
            obs_override=(obs_skew, env_skew),
        )
        for am in ("rank_uniform", "mean_var_affine")
    }

    report = {
        "audit": "phase5_em_irt_and_calibration",
        "multi_seed_44_players": multi_seed_44,
        "init_sensitivity_seed123": init_sensitivity,
        "large_cohort_120_players": large_cohort,
        "saved_v3_under_distribution_shifts": shift_reports,
        "anchor_mode_under_skewed_cohort": anchor_skew,
    }
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    # Compact console summary
    covs_heur = [r["test_uncertainty"]["heuristic_calibrated_post_refit"]["cov_95"] for r in multi_seed_44]
    covs_split = [r["test_uncertainty"]["exact_split_conformal_pre_refit"]["cov_95"] for r in multi_seed_44]
    print(f"5-seed 44-player heuristic refit 95% cov: {covs_heur} (mean={np.mean(covs_heur):.4f})")
    print(f"5-seed 44-player exact split-conformal 95% cov: {covs_split} (mean={np.mean(covs_split):.4f})")
    lc_h = large_cohort["test_uncertainty"]["heuristic_calibrated_post_refit"]
    lc_s = large_cohort["test_uncertainty"]["exact_split_conformal_pre_refit"]
    print(
        f"120-player heuristic: cov95={lc_h['cov_95']:.4f}, width={lc_h['mean_width_95']:.4f}, "
        f"ECE={lc_h['overload_ece']:.4f}, Brier={lc_h['overload_brier']:.4f}, NLL={lc_h['gaussian_nll']:.4f}"
    )
    print(
        f"120-player split-conformal: cov95={lc_s['cov_95']:.4f}, width={lc_s['mean_width_95']:.4f}, "
        f"ECE={lc_s['overload_ece']:.4f}, Brier={lc_s['overload_brier']:.4f}, NLL={lc_s['gaussian_nll']:.4f}"
    )
    for k, v in shift_reports.items():
        u = v["uncertainty_saved_v3"]
        print(f"Shift[{k}]: r={v['skill_pearson_r']:.4f}, cov95={u['cov_95']:.4f}, width={u['mean_width_95']:.4f}, ECE={u['overload_ece']:.4f}")


if __name__ == "__main__":
    main()
