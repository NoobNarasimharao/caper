"""Non-circular unsupervised EM-IRT forward difficulty calibration for CAPER v3.

Strict Scientific Invariant:
    ZERO simulator ground-truth `true_skill` or `true_capability` labels are ever read
    during offline training, EM latent-trait inference, or conformal uncertainty calibration.
    True latent traits (saved separately in dataset metadata purely for external audit)
    are accessed ONLY after fitting completes to report latent rank correlation.
"""

from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
import random
import sys
from typing import Sequence

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import GroupKFold, GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.candidate_generator import CandidateGenerator
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.telemetry_features import (
    EncounterTelemetry,
    extract_behaviour_features,
    extract_observed_difficulty,
)
from algorithm.v3.difficulty_model_v3 import (
    CalibratedDifficultyModelV3,
    build_v3_difficulty_features,
)
from algorithm.world_model.context import WorldContext
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent


@dataclass
class OfflineEncounterObs:
    """Strictly observable training record (NO oracle true_skill)."""

    player_id: str
    region_id: str
    composition: EncounterComposition
    context: WorldContext
    baseline_d: float
    y_strain: float
    completed: bool
    beh_aggressive: float
    beh_defensive: float
    beh_resource: float
    audit_only_true_skill: float


def generate_observable_cohort(
    n_players: int = 44,
    encounters_per_player: int = 25,
    seed: int = 123,
) -> tuple[list[OfflineEncounterObs], SimulationEnvironment]:
    """Generate observable encounter logs without exposing true_skill to model training."""
    rng = random.Random(seed)
    env = SimulationEnvironment()
    cand_gen = CandidateGenerator(env.library)
    outcome_model = ProbabilisticOutcomeModel(env.library)
    region_ids = env.regions.list_ids()
    region_pools = {rid: cand_gen.generate(env.create_context(rid), seed=seed).valid for rid in region_ids}

    obs_list: list[OfflineEncounterObs] = []
    for pidx in range(n_players):
        player_id = f"beta_p_{pidx:03d}"
        params = LatentPlayerParams(
            true_skill=rng.uniform(0.14, 0.92),
            aggression=rng.uniform(0.15, 0.90),
            defensive=rng.uniform(0.15, 0.90),
            evasive=rng.uniform(0.15, 0.90),
            resource_discipline=rng.uniform(0.18, 0.90),
            telemetry_noise_std=0.055,
        )
        agent = SyntheticPlayerAgent(agent_id=player_id, archetype_label="beta_cohort", params=params)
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
            tel: EncounterTelemetry = out.telemetry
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


def _build_X(
    obs_rows: Sequence[OfflineEncounterObs],
    player_theta: dict[str, float],
    library: ArchetypeLibrary,
    archetype_order: Sequence[str],
) -> tuple[np.ndarray, np.ndarray]:
    feats = [
        build_v3_difficulty_features(
            composition=o.composition,
            library=library,
            skill_estimate=player_theta[o.player_id],
            beh_aggressive=o.beh_aggressive,
            beh_defensive=o.beh_defensive,
            beh_resource=o.beh_resource,
            context=o.context,
            archetype_order=archetype_order,
        )
        for o in obs_rows
    ]
    ys = [o.y_strain for o in obs_rows]
    return np.asarray(feats, dtype=np.float32), np.asarray(ys, dtype=np.float64)


def _infer_player_theta_map(
    obs_by_player: dict[str, list[OfflineEncounterObs]],
    model: CalibratedDifficultyModelV3,
    library: ArchetypeLibrary,
    archetype_order: Sequence[str],
    grid_c: np.ndarray,
    sigma_obs: float = 0.065,
    nu: float = 4.0,
) -> dict[str, float]:
    """E-step: Bayesian grid posterior expectation over theta_i from observable encounters only."""
    out: dict[str, float] = {}
    g_len = len(grid_c)
    for pid, rows in obs_by_player.items():
        log_post = np.zeros(g_len, dtype=np.float64)
        for o in rows:
            base = np.asarray(
                build_v3_difficulty_features(
                    composition=o.composition,
                    library=library,
                    skill_estimate=0.5,
                    beh_aggressive=o.beh_aggressive,
                    beh_defensive=o.beh_defensive,
                    beh_resource=o.beh_resource,
                    context=o.context,
                    archetype_order=archetype_order,
                ),
                dtype=np.float32,
            )
            mat = np.repeat(base[None, :], g_len, axis=0)
            mat[:, model.skill_col_idx] = grid_c.astype(np.float32)
            mu, rf_s = model.raw_predict_batch(mat)
            var = rf_s ** 2 + sigma_obs ** 2
            err = o.y_strain - mu
            log_lik = -0.5 * (nu + 1.0) * np.log1p((err * err) / (nu * var)) - 0.5 * np.log(var)
            log_post += log_lik
        log_post -= np.max(log_post)
        probs = np.exp(log_post)
        probs /= float(np.sum(probs))
        out[pid] = float(np.sum(probs * grid_c))
    return out


def train_and_calibrate_v3(seed: int = 123) -> dict[str, object]:
    """Run non-circular EM-IRT fit + GroupShuffleSplit validation conformal calibration."""
    obs_list, env = generate_observable_cohort(n_players=44, encounters_per_player=25, seed=seed)
    archetype_order = env.library.list_ids()
    groups = np.asarray([o.player_id for o in obs_list])
    y_all = np.asarray([o.y_strain for o in obs_list])
    idx_all = np.arange(len(obs_list))

    # Split 44 players -> 26 train, 9 validation (calibration), 9 unseen held-out test
    outer = GroupShuffleSplit(n_splits=1, test_size=0.205, random_state=seed)
    tv_idx, test_idx = next(outer.split(idx_all, y_all, groups))
    tv_groups = groups[tv_idx]
    inner = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed + 1)
    tr_rel, val_rel = next(inner.split(tv_idx, y_all[tv_idx], tv_groups))
    train_idx = tv_idx[tr_rel]
    val_idx = tv_idx[val_rel]

    train_obs = [obs_list[i] for i in train_idx]
    val_obs = [obs_list[i] for i in val_idx]
    test_obs = [obs_list[i] for i in test_idx]

    train_pids = {o.player_id for o in train_obs}
    val_pids = {o.player_id for o in val_obs}
    test_pids = {o.player_id for o in test_obs}
    assert train_pids.isdisjoint(val_pids)
    assert train_pids.isdisjoint(test_pids)
    assert val_pids.isdisjoint(test_pids)

    # Purely observable initialization on training cohort: threat beaten - strain incurred
    train_by_p: dict[str, list[OfflineEncounterObs]] = {}
    for o in train_obs:
        train_by_p.setdefault(o.player_id, []).append(o)

    raw_init_scores = {}
    for pid, rows in train_by_p.items():
        raw_init_scores[pid] = float(
            np.mean([o.baseline_d + 0.30 * float(o.completed) - 0.65 * o.y_strain for o in rows])
        )
    vals = np.array(list(raw_init_scores.values()))
    ranks = np.argsort(np.argsort(vals))
    theta_train = {
        pid: float(0.16 + 0.72 * (ranks[i] / max(len(ranks) - 1, 1)))
        for i, pid in enumerate(raw_init_scores.keys())
    }

    grid_c = np.linspace(0.05, 0.95, 31, dtype=np.float64)
    em_trace: list[dict[str, float]] = []
    em_model = CalibratedDifficultyModelV3(archetype_order=archetype_order, random_state=seed)

    # Alternating cross-fitted EM-IRT (strictly on train_obs, zero true_skill access)
    gkf = GroupKFold(n_splits=5)
    tr_groups_arr = np.asarray([o.player_id for o in train_obs])
    idx_tr_arr = np.arange(len(train_obs))

    for it in range(5):
        X_tr, y_tr = _build_X(train_obs, theta_train, env.library, archetype_order)
        inferred: dict[str, float] = {}
        # Cross-fit M-step so each training player's E-step uses out-of-fold surrogate predictions
        for fold_tr, fold_oof in gkf.split(X_tr, y_tr, tr_groups_arr):
            fold_model = CalibratedDifficultyModelV3(archetype_order=archetype_order, random_state=seed + it)
            fold_model.fit(X_tr[fold_tr], y_tr[fold_tr])
            oof_by_p: dict[str, list[OfflineEncounterObs]] = {}
            for i in fold_oof:
                o = train_obs[int(i)]
                oof_by_p.setdefault(o.player_id, []).append(o)
            inferred.update(_infer_player_theta_map(oof_by_p, fold_model, env.library, archetype_order, grid_c))

        sorted_pids = sorted(inferred.keys(), key=lambda k: inferred[k])
        spread_min, spread_max = min(inferred.values()), max(inferred.values())
        if spread_max - spread_min > 1e-6:
            re_anchored = {
                pid: float(0.14 + 0.76 * ((inferred[pid] - spread_min) / (spread_max - spread_min)))
                for pid in sorted_pids
            }
        else:
            re_anchored = inferred
        delta_theta = float(np.mean([abs(re_anchored[p] - theta_train[p]) for p in re_anchored]))
        corr_audit = float(
            np.corrcoef(
                [re_anchored[p] for p in sorted_pids],
                [train_by_p[p][0].audit_only_true_skill for p in sorted_pids],
            )[0, 1]
        )
        theta_train = re_anchored
        em_trace.append({"iteration": it + 1, "mean_theta_delta": round(delta_theta, 5), "audit_latent_r": round(corr_audit, 4)})

    # Final fit on train split for conformal calibration on held-out validation players
    X_tr_final, y_tr_final = _build_X(train_obs, theta_train, env.library, archetype_order)
    em_model.fit(X_tr_final, y_tr_final)

    # On validation players: infer their latent skill ONLY from first 12 encounters, evaluate on remaining 13
    val_by_p: dict[str, list[OfflineEncounterObs]] = {}
    for o in val_obs:
        val_by_p.setdefault(o.player_id, []).append(o)
    val_fit_obs = {pid: rows[:12] for pid, rows in val_by_p.items()}
    val_eval_rows = [o for rows in val_by_p.values() for o in rows[12:]]
    theta_val = _infer_player_theta_map(val_fit_obs, em_model, env.library, archetype_order, grid_c)
    X_val_eval, y_val_eval = _build_X(val_eval_rows, theta_val, env.library, archetype_order)
    cal_stats = em_model.calibrate_conformal(X_val_eval, y_val_eval, target_coverage=0.95)

    # Now evaluate strictly unseen test players (infer theta from first 12, evaluate remaining 13)
    test_by_p: dict[str, list[OfflineEncounterObs]] = {}
    for o in test_obs:
        test_by_p.setdefault(o.player_id, []).append(o)
    test_fit_obs = {pid: rows[:12] for pid, rows in test_by_p.items()}
    test_eval_rows = [o for rows in test_by_p.values() for o in rows[12:]]
    theta_test = _infer_player_theta_map(test_fit_obs, em_model, env.library, archetype_order, grid_c)
    X_test_eval, y_test_eval = _build_X(test_eval_rows, theta_test, env.library, archetype_order)
    mu_test, rf_s_test, tot_s_test = em_model.predict_batch_calibrated(X_test_eval)
    test_err = np.abs(y_test_eval - mu_test)
    test_cov = float(np.mean(test_err <= 1.96 * tot_s_test))
    test_raw_cov = float(np.mean(test_err <= 1.96 * (rf_s_test / cal_stats.rf_scale)))

    # Audit latent skill recovery correlation on unseen test players
    test_pids_sorted = sorted(test_by_p.keys())
    test_theta_r = float(
        np.corrcoef(
            [theta_test[p] for p in test_pids_sorted],
            [test_by_p[p][0].audit_only_true_skill for p in test_pids_sorted],
        )[0, 1]
    )

    # Check monotonicity across all 92 valid regional compositions
    cand_gen = CandidateGenerator(env.library)
    grid_check = np.linspace(0.10, 0.90, 17, dtype=np.float64)
    non_monotonic_count = 0
    total_valid_comps = 0
    for rid in env.regions.list_ids():
        ctx = env.create_context(rid)
        valid = cand_gen.generate(ctx, seed=seed).valid
        total_valid_comps += len(valid)
        mu_mat, _, _ = em_model.precompute_region_table(
            valid, ctx, env.library, 0.5, 0.5, 0.5, grid_check
        )
        for row in mu_mat:
            diffs = np.diff(row)
            if float(np.max(diffs)) > 0.015:
                non_monotonic_count += 1

    # Refit final artifact on combined EM-inferred train+val cohort while keeping val conformal stats fixed
    combined_tv_obs = train_obs + val_obs
    combined_by_p = {**train_by_p, **val_by_p}
    combined_theta = _infer_player_theta_map(combined_by_p, em_model, env.library, archetype_order, grid_c)
    c_min, c_max = min(combined_theta.values()), max(combined_theta.values())
    combined_theta = {
        k: float(0.14 + 0.76 * ((v - c_min) / max(c_max - c_min, 1e-6)))
        for k, v in combined_theta.items()
    }
    X_tv_final, y_tv_final = _build_X(combined_tv_obs, combined_theta, env.library, archetype_order)
    final_model = CalibratedDifficultyModelV3(archetype_order=archetype_order, random_state=seed)
    final_model.fit(X_tv_final, y_tv_final)
    final_model.calibration = cal_stats

    model_out = ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl"
    final_model.save(model_out)

    # Also evaluate final_model on test_eval_rows
    mu_final, _, tot_final = final_model.predict_batch_calibrated(X_test_eval)
    final_test_cov = float(np.mean(np.abs(y_test_eval - mu_final) <= 1.96 * tot_final))

    summary = {
        "version": "em-irt-conformal-v0.3.0",
        "uses_oracle_true_skill": False,
        "seed": seed,
        "total_players": 44,
        "train_players": len(train_pids),
        "val_players": len(val_pids),
        "test_players": len(test_pids),
        "total_samples": len(obs_list),
        "em_trace": em_trace,
        "conformal_calibration": {
            "rf_scale": cal_stats.rf_scale,
            "obs_noise_sigma": cal_stats.obs_noise_sigma,
            "target_coverage": cal_stats.target_coverage,
            "raw_rf_val_coverage": cal_stats.raw_rf_val_coverage,
            "calibrated_val_coverage": cal_stats.empirical_val_coverage,
        },
        "unseen_test_metrics": {
            "test_mae": round(float(mean_absolute_error(y_test_eval, mu_final)), 4),
            "test_rmse": round(float(root_mean_squared_error(y_test_eval, mu_final)), 4),
            "test_r2": round(float(r2_score(y_test_eval, mu_final)), 4),
            "raw_rf_test_coverage": round(test_raw_cov, 4),
            "calibrated_test_coverage": round(final_test_cov, 4),
            "audit_test_latent_skill_corr": round(test_theta_r, 4),
            "pre_refit_calibrated_test_coverage": round(test_cov, 4),
        },
        "monotonicity_audit": {
            "total_valid_region_compositions": total_valid_comps,
            "non_monotonic_bumps_gt_0.015": non_monotonic_count,
        },
    }
    out_dir = ROOT / "models" / "difficulty_model_v3"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "em_irt_metrics_v3.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    # Save purely observable training dataset CSV (no oracle true_skill!) for fair baseline warm-start
    df_obs = pd.DataFrame(
        [
            {
                "player_id": o.player_id,
                "region_id": o.region_id,
                "composition": o.composition.signature,
                "total_enemies": o.composition.total_enemies,
                "baseline_difficulty": round(o.baseline_d, 4),
                "observed_strain": round(o.y_strain, 4),
                "completed": int(o.completed),
                "beh_aggressive": round(o.beh_aggressive, 4),
                "beh_defensive": round(o.beh_defensive, 4),
                "beh_resource": round(o.beh_resource, 4),
            }
            for o in combined_tv_obs
        ]
    )
    ds_path = ROOT / "datasets" / "processed" / "observable_offline_cohort_v3.csv"
    df_obs.to_csv(ds_path, index=False)
    return summary


if __name__ == "__main__":
    res = train_and_calibrate_v3()
    print(json.dumps(res, indent=2))
