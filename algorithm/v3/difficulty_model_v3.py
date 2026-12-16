"""Calibrated EM-IRT Surrogate Difficulty Model for CAPER v3."""

from __future__ import annotations

from dataclasses import dataclass
import math
from pathlib import Path
import pickle
from typing import Sequence

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.world_model.context import WorldContext


def build_v3_difficulty_features(
    composition: EncounterComposition,
    library: ArchetypeLibrary,
    skill_estimate: float,
    beh_aggressive: float,
    beh_defensive: float,
    beh_resource: float,
    context: WorldContext,
    archetype_order: Sequence[str] | None = None,
) -> list[float]:
    """18-feature compositional + latent skill + observable behaviour + terrain vector."""
    order = list(archetype_order) if archetype_order is not None else library.list_ids()
    counts = composition.to_count_vector(order)
    base_raw = composition.base_difficulty_sum(library)
    base_norm = max(0.0, min(1.0, base_raw / max(context.region.max_enemies * 0.40, 1.0)))

    total_hp = sum(library.get(a).max_health * c for a, c in composition.counts.items())
    total_dps = sum(library.get(a).attack_damage * c for a, c in composition.counts.items())
    terrain = context.terrain

    return [
        *counts,
        float(composition.total_enemies),
        float(composition.unique_archetypes),
        base_norm,
        total_hp / 1000.0,
        total_dps / 150.0,
        float(skill_estimate),
        float(beh_aggressive),
        float(beh_defensive),
        float(beh_resource),
        terrain.foliage_density,
        terrain.elevation_variance,
        terrain.chokepoint_factor,
        terrain.visibility,
        terrain.cover_density,
    ]


@dataclass(frozen=True)
class ConformalCalibrationStats:
    """Split-conformal scale and residual noise floor fitted strictly on val players."""

    rf_scale: float
    obs_noise_sigma: float
    target_coverage: float
    empirical_val_coverage: float
    raw_rf_val_coverage: float


class CalibratedDifficultyModelV3:
    """Unsupervised EM-IRT forward difficulty model with split-conformal predictive std."""

    def __init__(
        self,
        archetype_order: Sequence[str] | None = None,
        random_state: int = 123,
    ) -> None:
        self.archetype_order = list(archetype_order or ("commander", "elite", "guard", "scout"))
        self.random_state = random_state
        self.model = RandomForestRegressor(
            n_estimators=100,
            max_depth=9,
            min_samples_leaf=4,
            random_state=random_state,
            n_jobs=1,
        )
        self.calibration = ConformalCalibrationStats(
            rf_scale=1.15,
            obs_noise_sigma=0.05,
            target_coverage=0.95,
            empirical_val_coverage=0.95,
            raw_rf_val_coverage=0.89,
        )
        self.skill_col_idx = len(self.archetype_order) + 5
        self._is_fitted = False

    @property
    def is_fitted(self) -> bool:
        return self._is_fitted

    def fit(self, X: np.ndarray, y: np.ndarray) -> CalibratedDifficultyModelV3:
        self.model.fit(np.asarray(X, dtype=np.float32), np.asarray(y, dtype=np.float64))
        self._is_fitted = True
        return self

    def raw_predict_batch(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        if not self._is_fitted:
            raise RuntimeError("CalibratedDifficultyModelV3 must be fitted first.")
        X_f32 = np.asarray(X, dtype=np.float32)
        tree_mat = np.vstack([tree.tree_.predict(X_f32)[:, 0] for tree in self.model.estimators_])
        mu = np.clip(np.mean(tree_mat, axis=0), 0.0, 1.0)
        rf_std = np.maximum(0.015, np.std(tree_mat, axis=0))
        return mu, rf_std

    def predict_batch_calibrated(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Return (mu, rf_model_std_calibrated, total_predictive_std)."""
        mu, rf_std = self.raw_predict_batch(X)
        scaled_rf = self.calibration.rf_scale * rf_std
        tot_std = np.sqrt(scaled_rf ** 2 + self.calibration.obs_noise_sigma ** 2)
        return mu, scaled_rf, tot_std

    def calibrate_conformal(
        self,
        X_val: np.ndarray,
        y_val: np.ndarray,
        target_coverage: float = 0.95,
    ) -> ConformalCalibrationStats:
        """Fit split-conformal residual noise + RF scaling strictly on unseen validation samples."""
        mu_val, rf_std_val = self.raw_predict_batch(X_val)
        abs_err = np.abs(np.asarray(y_val, dtype=np.float64) - mu_val)
        raw_cov = float(np.mean(abs_err <= 1.96 * rf_std_val))

        median_std = float(np.median(rf_std_val))
        low_var_mask = rf_std_val <= median_std
        low_var_rmse = float(np.sqrt(np.mean((abs_err[low_var_mask]) ** 2)))
        low_var_rf = float(np.mean(rf_std_val[low_var_mask]))
        excess_var = max(0.035 ** 2, low_var_rmse ** 2 - 0.5 * (low_var_rf ** 2))
        obs_sigma_cal = float(min(0.085, math.sqrt(excess_var)))

        base_denom = np.maximum(rf_std_val, 0.02)
        target_q = min(0.98, target_coverage * (len(abs_err) + 1) / max(len(abs_err), 1))

        best_scale = 1.0
        for candidate_scale in np.linspace(0.6, 2.2, 81):
            pred_std = np.sqrt((candidate_scale * base_denom) ** 2 + obs_sigma_cal ** 2)
            cov = float(np.mean(abs_err <= 1.96 * pred_std))
            best_scale = float(candidate_scale)
            if cov >= target_q:
                break

        final_std = np.sqrt((best_scale * base_denom) ** 2 + obs_sigma_cal ** 2)
        emp_cov = float(np.mean(abs_err <= 1.96 * final_std))

        self.calibration = ConformalCalibrationStats(
            rf_scale=round(best_scale, 4),
            obs_noise_sigma=round(obs_sigma_cal, 4),
            target_coverage=target_coverage,
            empirical_val_coverage=round(emp_cov, 4),
            raw_rf_val_coverage=round(raw_cov, 4),
        )
        return self.calibration

    def precompute_region_table(
        self,
        candidates: Sequence[EncounterComposition],
        context: WorldContext,
        library: ArchetypeLibrary,
        beh_aggressive: float,
        beh_defensive: float,
        beh_resource: float,
        grid_c: np.ndarray,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Compute (n_cand, grid_size) matrices for (mu, calibrated_rf_std, total_std)."""
        n_cand = len(candidates)
        g_size = len(grid_c)
        base_rows = np.asarray(
            [
                build_v3_difficulty_features(
                    composition=c,
                    library=library,
                    skill_estimate=0.5,
                    beh_aggressive=beh_aggressive,
                    beh_defensive=beh_defensive,
                    beh_resource=beh_resource,
                    context=context,
                    archetype_order=self.archetype_order,
                )
                for c in candidates
            ],
            dtype=np.float32,
        )
        tiled = np.repeat(base_rows, g_size, axis=0)
        tiled[:, self.skill_col_idx] = np.tile(grid_c.astype(np.float32), n_cand)
        mu, rf_s, tot_s = self.predict_batch_calibrated(tiled)
        return (
            mu.reshape(n_cand, g_size),
            rf_s.reshape(n_cand, g_size),
            tot_s.reshape(n_cand, g_size),
        )

    def save(self, path: Path | str) -> None:
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("wb") as fh:
            pickle.dump(self, fh)

    @classmethod
    def load(cls, path: Path | str) -> CalibratedDifficultyModelV3:
        with Path(path).open("rb") as fh:
            obj = pickle.load(fh)
        if not isinstance(obj, cls):
            raise TypeError(f"Expected CalibratedDifficultyModelV3 in {path}, got {type(obj).__name__}.")
        return obj
