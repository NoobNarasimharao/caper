"""Module E1: Baseline and ML-based encounter difficulty estimation & suitability."""

from __future__ import annotations

from dataclasses import dataclass
import math
from pathlib import Path
import pickle
from typing import Literal, Sequence

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.capability import CapabilityVector
from algorithm.world_model.context import WorldContext


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


@dataclass(frozen=True)
class DifficultyPrediction:
    """Estimated encounter difficulty and epistemic uncertainty."""

    predicted_difficulty: float
    uncertainty_std: float
    baseline_difficulty: float
    model_type: str


def build_difficulty_features(
    composition: EncounterComposition,
    library: ArchetypeLibrary,
    capability: CapabilityVector,
    context: WorldContext,
    archetype_order: Sequence[str] | None = None,
) -> list[float]:
    """Construct fixed-length numerical feature vector f(E, P, W)."""
    order = list(archetype_order) if archetype_order is not None else library.list_ids()
    counts = composition.to_count_vector(order)
    base_raw = composition.base_difficulty_sum(library)
    base_norm = _clamp01(base_raw / max(context.region.max_enemies * 0.40, 1.0))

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
        *capability.as_tuple(),
        terrain.foliage_density,
        terrain.elevation_variance,
        terrain.chokepoint_factor,
        terrain.visibility,
        terrain.cover_density,
    ]


class MLDifficultyModel:
    """Trainable predictive difficulty model D_hat = f(E, P, W) with uncertainty."""

    def __init__(
        self,
        model_type: Literal["linear", "random_forest", "gradient_boosting"] = "random_forest",
        archetype_order: Sequence[str] | None = None,
        random_state: int = 42,
    ) -> None:
        self.model_type = model_type
        self.archetype_order = list(archetype_order or ("commander", "elite", "guard", "scout"))
        self.random_state = random_state
        self.residual_std: float = 0.08
        self._is_fitted = False

        if model_type == "linear":
            self._model: Ridge | RandomForestRegressor | GradientBoostingRegressor = Ridge(alpha=1.0)
        elif model_type == "random_forest":
            self._model = RandomForestRegressor(
                n_estimators=80,
                max_depth=10,
                min_samples_leaf=3,
                random_state=random_state,
                n_jobs=1,
            )
        elif model_type == "gradient_boosting":
            self._model = GradientBoostingRegressor(
                n_estimators=100,
                learning_rate=0.06,
                max_depth=4,
                random_state=random_state,
            )
        else:
            raise ValueError(f"Unsupported model_type: {model_type}")

    @property
    def is_fitted(self) -> bool:
        return self._is_fitted

    def fit(self, X: np.ndarray, y: np.ndarray) -> MLDifficultyModel:
        if X.ndim != 2 or len(X) != len(y):
            raise ValueError("Invalid training matrix shape for MLDifficultyModel.")
        self._model.fit(X, y)
        preds = self._model.predict(X)
        residuals = np.asarray(y, dtype=np.float64) - np.asarray(preds, dtype=np.float64)
        self.residual_std = float(max(0.02, np.std(residuals)))
        self._is_fitted = True
        return self

    def predict_one(self, features: Sequence[float]) -> tuple[float, float]:
        """Return (predicted_difficulty in [0, 1], uncertainty_std)."""
        if not self._is_fitted:
            raise RuntimeError("MLDifficultyModel must be fitted before calling predict_one().")
        X = np.asarray([features], dtype=np.float32)

        if isinstance(self._model, RandomForestRegressor):
            # Direct Cython tree_.predict avoids 80x sklearn input-validation overhead.
            tree_preds = np.fromiter(
                (float(tree.tree_.predict(X)[0, 0]) for tree in self._model.estimators_),
                dtype=np.float64,
                count=len(self._model.estimators_),
            )
            pred = float(np.mean(tree_preds))
            std = float(max(self.residual_std * 0.5, np.std(tree_preds)))
        else:
            pred = float(self._model.predict(X)[0])
            std = self.residual_std

        return _clamp01(pred), std

    def predict_batch(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("MLDifficultyModel must be fitted before calling predict_batch().")
        return np.clip(self._model.predict(X), 0.0, 1.0)

    def predict_batch_with_uncertainty(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Vectorized difficulty + epistemic uncertainty prediction for N candidates."""
        if not self._is_fitted:
            raise RuntimeError("MLDifficultyModel must be fitted before calling predict_batch_with_uncertainty().")
        X_f32 = np.asarray(X, dtype=np.float32)
        if isinstance(self._model, RandomForestRegressor):
            tree_matrix = np.vstack([tree.tree_.predict(X_f32)[:, 0] for tree in self._model.estimators_])
            preds = np.clip(np.mean(tree_matrix, axis=0), 0.0, 1.0)
            stds = np.maximum(self.residual_std * 0.5, np.std(tree_matrix, axis=0))
            return preds, stds

        preds = np.clip(self._model.predict(X_f32), 0.0, 1.0)
        stds = np.full(len(preds), self.residual_std, dtype=np.float64)
        return preds, stds

    def save(self, path: Path | str) -> None:
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("wb") as fh:
            pickle.dump(self, fh)

    @classmethod
    def load(cls, path: Path | str) -> MLDifficultyModel:
        with Path(path).open("rb") as fh:
            obj = pickle.load(fh)
        if not isinstance(obj, cls):
            raise TypeError(f"Expected MLDifficultyModel in {path}, got {type(obj).__name__}.")
        return obj


class DifficultyEstimator:
    """Evaluates encounter difficulty and difficulty suitability Qd in [0, 1]."""

    def __init__(
        self,
        library: ArchetypeLibrary,
        ml_model: MLDifficultyModel | None = None,
        suitability_sigma: float = 0.18,
    ) -> None:
        self.library = library
        self.ml_model = ml_model
        self.suitability_sigma = max(0.05, suitability_sigma)

    def baseline_difficulty(
        self,
        composition: EncounterComposition,
        context: WorldContext,
    ) -> float:
        """D(E) = normalized sum of archetype difficulty weights."""
        raw = composition.base_difficulty_sum(self.library)
        denom = max(context.region.max_enemies * 0.40, 1.0)
        return _clamp01(raw / denom)

    def target_difficulty(
        self,
        capability: CapabilityVector,
        context: WorldContext,
    ) -> float:
        """Map player combat effectiveness to an appropriate target difficulty inside region bounds."""
        region = context.region
        desired = 0.22 + 0.63 * capability.combat_effectiveness
        return max(region.min_difficulty, min(region.max_difficulty, desired))

    def predict(
        self,
        composition: EncounterComposition,
        capability: CapabilityVector,
        context: WorldContext,
    ) -> DifficultyPrediction:
        base_d = self.baseline_difficulty(composition, context)
        if self.ml_model is not None and self.ml_model.is_fitted:
            feats = build_difficulty_features(
                composition=composition,
                library=self.library,
                capability=capability,
                context=context,
                archetype_order=self.ml_model.archetype_order,
            )
            pred, std = self.ml_model.predict_one(feats)
            return DifficultyPrediction(
                predicted_difficulty=pred,
                uncertainty_std=std,
                baseline_difficulty=base_d,
                model_type=self.ml_model.model_type,
            )

        # Heuristic uncertainty reflects spread across enemy roles & count when ML model is absent.
        role_diversity = composition.unique_archetypes / max(len(self.library.list_ids()), 1)
        heuristic_std = 0.04 + 0.06 * role_diversity
        return DifficultyPrediction(
            predicted_difficulty=base_d,
            uncertainty_std=heuristic_std,
            baseline_difficulty=base_d,
            model_type="heuristic_weight_sum",
        )

    def predict_many(
        self,
        compositions: Sequence[EncounterComposition],
        capability: CapabilityVector,
        context: WorldContext,
    ) -> list[DifficultyPrediction]:
        """Batch-predict difficulty and uncertainty for multiple candidates efficiently."""
        if not compositions:
            return []
        base_ds = [self.baseline_difficulty(c, context) for c in compositions]
        if self.ml_model is not None and self.ml_model.is_fitted:
            feat_rows = [
                build_difficulty_features(
                    composition=c,
                    library=self.library,
                    capability=capability,
                    context=context,
                    archetype_order=self.ml_model.archetype_order,
                )
                for c in compositions
            ]
            preds, stds = self.ml_model.predict_batch_with_uncertainty(np.asarray(feat_rows, dtype=np.float32))
            return [
                DifficultyPrediction(
                    predicted_difficulty=float(preds[i]),
                    uncertainty_std=float(stds[i]),
                    baseline_difficulty=base_ds[i],
                    model_type=self.ml_model.model_type,
                )
                for i in range(len(compositions))
            ]

        n_arch = max(len(self.library.list_ids()), 1)
        return [
            DifficultyPrediction(
                predicted_difficulty=base_ds[i],
                uncertainty_std=0.04 + 0.06 * (compositions[i].unique_archetypes / n_arch),
                baseline_difficulty=base_ds[i],
                model_type="heuristic_weight_sum",
            )
            for i in range(len(compositions))
        ]

    def suitability(
        self,
        predicted_difficulty: float,
        target_difficulty: float,
    ) -> float:
        """Compute Qd in [0, 1] peaking at 1.0 when predicted_difficulty == target_difficulty."""
        diff = predicted_difficulty - target_difficulty
        score = math.exp(-(diff * diff) / (2.0 * self.suitability_sigma * self.suitability_sigma))
        return _clamp01(score)
