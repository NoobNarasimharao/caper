"""Module B: Continuous multi-tendency player behavioural modelling and clustering."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Sequence

import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.mixture import GaussianMixture

from algorithm.config import BehaviourConfig, ConfidenceConfig
from algorithm.player_model.confidence import ConfidenceEstimator
from algorithm.player_model.telemetry_features import (
    BehaviourFeatures,
    EncounterTelemetry,
    extract_behaviour_features,
)


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


@dataclass(frozen=True)
class BehaviourVector:
    """Continuous [0, 1]^5 behavioural tendency representation.

    A player may simultaneously score high on multiple dimensions (e.g.
    aggressive and resource-conscious).
    """

    aggressive: float
    defensive: float
    balanced: float
    evasive: float
    resource_conscious: float

    def as_tuple(self) -> tuple[float, float, float, float, float]:
        return (
            self.aggressive,
            self.defensive,
            self.balanced,
            self.evasive,
            self.resource_conscious,
        )

    def as_dict(self) -> dict[str, float]:
        return {
            "aggressive": self.aggressive,
            "defensive": self.defensive,
            "balanced": self.balanced,
            "evasive": self.evasive,
            "resource_conscious": self.resource_conscious,
        }

    def active_tendencies(self, threshold: float = 0.60) -> list[str]:
        """Return all behavioural dimensions meeting or exceeding threshold."""
        return [name for name, val in self.as_dict().items() if val >= threshold]

    def primary_tendency(self) -> str:
        """Informational summary of highest-scoring tendency (does not discard others)."""
        mapping = self.as_dict()
        return max(mapping, key=lambda k: mapping[k])


class BehaviourModel:
    """Tracks continuous player behavioural tendencies independently of combat skill."""

    DIMENSIONS = (
        "aggressive",
        "defensive",
        "balanced",
        "evasive",
        "resource_conscious",
    )

    def __init__(
        self,
        config: BehaviourConfig | None = None,
        confidence_config: ConfidenceConfig | None = None,
    ) -> None:
        self.config = config or BehaviourConfig()
        self._values = [_clamp01(v) for v in self.config.initial_behaviour]
        self._confidence = ConfidenceEstimator(
            dimensions=5,
            config=confidence_config or ConfidenceConfig(),
        )
        self._history: list[dict[str, object]] = []

    @property
    def vector(self) -> BehaviourVector:
        return BehaviourVector(
            aggressive=self._values[0],
            defensive=self._values[1],
            balanced=self._values[2],
            evasive=self._values[3],
            resource_conscious=self._values[4],
        )

    @property
    def confidence(self) -> tuple[float, float, float, float, float]:
        vals = self._confidence.values
        return (vals[0], vals[1], vals[2], vals[3], vals[4])

    @property
    def mean_confidence(self) -> float:
        return self._confidence.mean_confidence

    @property
    def history(self) -> list[dict[str, object]]:
        return list(self._history)

    def update_from_features(
        self,
        features: BehaviourFeatures | Sequence[float],
        encounter_id: str | None = None,
    ) -> BehaviourVector:
        obs = features.as_tuple() if isinstance(features, BehaviourFeatures) else tuple(features)
        if len(obs) != 5:
            raise ValueError("Behaviour observations must have exactly 5 dimensions.")

        clamped_obs = [_clamp01(x) for x in obs]
        prev_values = list(self._values)
        conf = self._confidence.update(clamped_obs, prev_values)

        alpha = self.config.alpha_behaviour
        for idx in range(5):
            self._values[idx] = _clamp01(alpha * clamped_obs[idx] + (1.0 - alpha) * prev_values[idx])

        vec = self.vector
        self._history.append(
            {
                "encounter_id": encounter_id,
                "observation": clamped_obs,
                "behaviour": vec.as_dict(),
                "confidence": list(conf),
            }
        )
        return vec

    def update_from_telemetry(self, telemetry: EncounterTelemetry) -> BehaviourVector:
        features = extract_behaviour_features(
            telemetry=telemetry,
            expected_action_rate_hz=self.config.expected_action_rate_hz,
        )
        return self.update_from_features(features, encounter_id=telemetry.encounter_id)

    def to_dict(self) -> dict[str, object]:
        return {
            "values": list(self._values),
            "confidence_state": self._confidence.to_dict(),
            "history": list(self._history),
        }

    @classmethod
    def from_dict(
        cls,
        data: dict[str, object],
        config: BehaviourConfig | None = None,
        confidence_config: ConfidenceConfig | None = None,
    ) -> BehaviourModel:
        model = cls(config=config, confidence_config=confidence_config)
        model._values = [_clamp01(float(x)) for x in data["values"]]  # type: ignore[attr-defined]
        model._confidence = ConfidenceEstimator.from_dict(
            data["confidence_state"],  # type: ignore[arg-type]
            config=confidence_config,
        )
        model._history = list(data.get("history", []))  # type: ignore[arg-type]
        return model


class BehaviourClusterer:
    """Extensible clustering utility for exploratory behavioural archetype discovery.

    Supports K-Means and Gaussian Mixture Models (GMM). Intended for offline
    experimental justification rather than hard-locking live players into one label.
    """

    def __init__(
        self,
        method: Literal["kmeans", "gmm"] = "gmm",
        n_clusters: int = 4,
        random_state: int = 42,
    ) -> None:
        if n_clusters < 2:
            raise ValueError("n_clusters must be >= 2.")
        self.method = method
        self.n_clusters = n_clusters
        self.random_state = random_state
        self._is_fitted = False

        if method == "kmeans":
            self._estimator: KMeans | GaussianMixture = KMeans(
                n_clusters=n_clusters,
                n_init=10,
                random_state=random_state,
            )
        elif method == "gmm":
            self._estimator = GaussianMixture(
                n_components=n_clusters,
                covariance_type="full",
                random_state=random_state,
            )
        else:
            raise ValueError(f"Unsupported clustering method: {method}")

    def fit(self, vectors: Sequence[BehaviourVector | Sequence[float]]) -> BehaviourClusterer:
        X = self._to_array(vectors)
        if X.shape[0] < self.n_clusters:
            raise ValueError("Number of samples must be >= n_clusters.")
        self._estimator.fit(X)
        self._is_fitted = True
        return self

    def predict(self, vectors: Sequence[BehaviourVector | Sequence[float]]) -> list[int]:
        if not self._is_fitted:
            raise RuntimeError("BehaviourClusterer must be fitted before calling predict().")
        X = self._to_array(vectors)
        labels = self._estimator.predict(X)
        return [int(label) for label in labels]

    def predict_proba(self, vectors: Sequence[BehaviourVector | Sequence[float]]) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("BehaviourClusterer must be fitted before calling predict_proba().")
        X = self._to_array(vectors)
        if isinstance(self._estimator, GaussianMixture):
            return self._estimator.predict_proba(X)
        # Distance-softmax proxy for K-Means so callers always have soft memberships.
        dists = self._estimator.transform(X)
        neg_dists = -dists
        exp_vals = np.exp(neg_dists - np.max(neg_dists, axis=1, keepdims=True))
        return exp_vals / np.sum(exp_vals, axis=1, keepdims=True)

    def silhouette(self, vectors: Sequence[BehaviourVector | Sequence[float]]) -> float:
        """Evaluate cluster separation using Silhouette Score in [-1, 1]."""
        if not self._is_fitted:
            raise RuntimeError("BehaviourClusterer must be fitted before scoring.")
        X = self._to_array(vectors)
        labels = self.predict(vectors)
        if len(set(labels)) < 2:
            return 0.0
        return float(silhouette_score(X, labels))

    @staticmethod
    def _to_array(vectors: Sequence[BehaviourVector | Sequence[float]]) -> np.ndarray:
        rows = [v.as_tuple() if isinstance(v, BehaviourVector) else tuple(v) for v in vectors]
        arr = np.asarray(rows, dtype=np.float64)
        if arr.ndim != 2 or arr.shape[1] != 5:
            raise ValueError("Behaviour vectors must have shape (N, 5).")
        return arr
