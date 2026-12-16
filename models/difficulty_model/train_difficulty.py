"""Train and evaluate ML difficulty estimators without player data leakage."""

from __future__ import annotations

import json
from pathlib import Path
import random
import sys

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.candidate_generator import CandidateGenerator
from algorithm.generation.difficulty_estimator import MLDifficultyModel, build_difficulty_features
from algorithm.player_model.capability import CapabilityVector
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent


def generate_training_dataset(
    n_players: int = 36,
    encounters_per_player: int = 25,
    seed: int = 42,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, pd.DataFrame]:
    """Generate diverse (E, P, W) -> actual_difficulty dataset across distinct synthetic players."""
    rng = random.Random(seed)
    env = SimulationEnvironment()
    cand_gen = CandidateGenerator(env.library)
    outcome_model = ProbabilisticOutcomeModel(env.library)
    archetype_order = env.library.list_ids()
    region_ids = env.regions.list_ids()

    # Pre-cache valid candidate pools per region for speed.
    region_pools = {
        rid: cand_gen.generate(env.create_context(rid), seed=seed).valid
        for rid in region_ids
    }

    features_list: list[list[float]] = []
    targets: list[float] = []
    baseline_preds: list[float] = []
    groups: list[str] = []
    records: list[dict[str, object]] = []

    for pidx in range(n_players):
        player_id = f"train_p_{pidx:03d}"
        params = LatentPlayerParams(
            true_skill=rng.uniform(0.15, 0.92),
            aggression=rng.uniform(0.15, 0.90),
            defensive=rng.uniform(0.15, 0.90),
            evasive=rng.uniform(0.15, 0.90),
            resource_discipline=rng.uniform(0.20, 0.90),
            telemetry_noise_std=0.05,
        )
        agent = SyntheticPlayerAgent(
            agent_id=player_id,
            archetype_label="sampled",
            params=params,
        )
        cap_vec = CapabilityVector(*params.true_capability)

        for eidx in range(encounters_per_player):
            rid = rng.choice(region_ids)
            ctx = env.create_context(rid)
            comp = rng.choice(region_pools[rid])
            base_d = min(1.0, comp.base_difficulty_sum(env.library) / max(ctx.region.max_enemies * 0.40, 1.0))

            outcome = outcome_model.simulate(
                encounter_id=f"{player_id}_{eidx}",
                composition=comp,
                agent=agent,
                context=ctx,
                seed=seed + pidx * 500 + eidx,
                predicted_difficulty_hint=base_d,
            )
            feat = build_difficulty_features(
                composition=comp,
                library=env.library,
                capability=cap_vec,
                context=ctx,
                archetype_order=archetype_order,
            )
            features_list.append(feat)
            targets.append(outcome.actual_experienced_difficulty)
            baseline_preds.append(base_d)
            groups.append(player_id)
            records.append(
                {
                    "player_id": player_id,
                    "region_id": rid,
                    "composition": comp.signature,
                    "total_enemies": comp.total_enemies,
                    "baseline_difficulty": base_d,
                    "actual_difficulty": outcome.actual_experienced_difficulty,
                    "true_skill": params.true_skill,
                }
            )

    X = np.asarray(features_list, dtype=np.float64)
    y = np.asarray(targets, dtype=np.float64)
    base_arr = np.asarray(baseline_preds, dtype=np.float64)
    grp_arr = np.asarray(groups)
    df = pd.DataFrame(records)
    return X, y, base_arr, grp_arr, df


def train_and_evaluate(seed: int = 42) -> dict[str, object]:
    """Train Linear, Random Forest, and Gradient Boosting with player-grouped splits."""
    X, y, base_preds, groups, df = generate_training_dataset(seed=seed)

    # Save generated training dataset cleanly for reproducibility.
    dataset_path = ROOT / "datasets" / "processed" / "difficulty_training_dataset.csv"
    dataset_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(dataset_path, index=False)

    # Outer split: 75% train+val players, 25% held-out test players (no player overlap!).
    outer_splitter = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed)
    train_val_idx, test_idx = next(outer_splitter.split(X, y, groups))

    X_tv, y_tv, g_tv = X[train_val_idx], y[train_val_idx], groups[train_val_idx]
    X_test, y_test = X[test_idx], y[test_idx]
    base_test = base_preds[test_idx]

    # Inner split: 80% train players, 20% validation players.
    inner_splitter = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=seed + 1)
    train_idx, val_idx = next(inner_splitter.split(X_tv, y_tv, g_tv))
    X_train, y_train = X_tv[train_idx], y_tv[train_idx]
    X_val, y_val = X_tv[val_idx], y_tv[val_idx]

    # Verify zero player overlap across splits.
    assert set(groups[train_val_idx]).isdisjoint(set(groups[test_idx]))
    assert set(g_tv[train_idx]).isdisjoint(set(g_tv[val_idx]))

    env = SimulationEnvironment()
    archetype_order = env.library.list_ids()
    results: dict[str, dict[str, float]] = {
        "baseline_weight_sum": {
            "test_mae": float(mean_absolute_error(y_test, base_test)),
            "test_rmse": float(root_mean_squared_error(y_test, base_test)),
            "test_r2": float(r2_score(y_test, base_test)),
        }
    }

    best_model_name = ""
    best_val_rmse = float("inf")
    best_model: MLDifficultyModel | None = None

    for model_type in ("linear", "random_forest", "gradient_boosting"):
        model = MLDifficultyModel(
            model_type=model_type,
            archetype_order=archetype_order,
            random_state=seed,
        ).fit(X_train, y_train)

        val_preds = model.predict_batch(X_val)
        val_rmse = float(root_mean_squared_error(y_val, val_preds))

        # Refit on full train+val before final evaluation on unseen held-out test players.
        final_model = MLDifficultyModel(
            model_type=model_type,
            archetype_order=archetype_order,
            random_state=seed,
        ).fit(X_tv, y_tv)
        test_preds = final_model.predict_batch(X_test)

        results[model_type] = {
            "val_mae": float(mean_absolute_error(y_val, val_preds)),
            "val_rmse": val_rmse,
            "val_r2": float(r2_score(y_val, val_preds)),
            "test_mae": float(mean_absolute_error(y_test, test_preds)),
            "test_rmse": float(root_mean_squared_error(y_test, test_preds)),
            "test_r2": float(r2_score(y_test, test_preds)),
        }
        if val_rmse < best_val_rmse:
            best_val_rmse = val_rmse
            best_model_name = model_type
            best_model = final_model

    model_out = ROOT / "models" / "difficulty_model" / "difficulty_regressor.pkl"
    if best_model is not None:
        best_model.save(model_out)

    summary = {
        "seed": seed,
        "total_samples": int(len(y)),
        "unique_players": int(len(set(groups))),
        "train_players": int(len(set(g_tv[train_idx]))),
        "val_players": int(len(set(g_tv[val_idx]))),
        "test_players": int(len(set(groups[test_idx]))),
        "best_model_by_val_rmse": best_model_name,
        "metrics": results,
    }
    metrics_out = ROOT / "models" / "difficulty_model" / "difficulty_metrics.json"
    metrics_out.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


if __name__ == "__main__":
    report = train_and_evaluate()
    print(json.dumps(report, indent=2))
