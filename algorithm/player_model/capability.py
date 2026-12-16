"""Module A: Player capability modelling with EWMA smoothing and confidence."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

from algorithm.config import CapabilityConfig, ConfidenceConfig
from algorithm.player_model.confidence import ConfidenceEstimator
from algorithm.player_model.telemetry_features import (
    CapabilityFeatures,
    EncounterTelemetry,
    extract_capability_features,
)


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


@dataclass(frozen=True)
class CapabilityVector:
    """Normalized capability vector P(t) = [C(t), A(t), D(t), R(t)] in [0, 1]^4."""

    combat_effectiveness: float
    aggression_tendency: float
    defensive_tendency: float
    resource_management: float

    def as_tuple(self) -> tuple[float, float, float, float]:
        return (
            self.combat_effectiveness,
            self.aggression_tendency,
            self.defensive_tendency,
            self.resource_management,
        )

    def as_dict(self) -> dict[str, float]:
        return {
            "combat_effectiveness": self.combat_effectiveness,
            "aggression_tendency": self.aggression_tendency,
            "defensive_tendency": self.defensive_tendency,
            "resource_management": self.resource_management,
        }


class CapabilityModel:
    """Maintains normalized capability estimates P(t) and dimension-wise confidence."""

    DIMENSIONS = (
        "combat_effectiveness",
        "aggression_tendency",
        "defensive_tendency",
        "resource_management",
    )

    def __init__(
        self,
        config: CapabilityConfig | None = None,
        confidence_config: ConfidenceConfig | None = None,
    ) -> None:
        self.config = config or CapabilityConfig()
        self._alphas = (
            self.config.alpha_combat,
            self.config.alpha_aggression,
            self.config.alpha_defense,
            self.config.alpha_resource,
        )
        self._values = [_clamp01(v) for v in self.config.initial_capability]
        self._confidence = ConfidenceEstimator(
            dimensions=4,
            config=confidence_config or ConfidenceConfig(),
        )
        self._history: list[dict[str, object]] = []

    @property
    def vector(self) -> CapabilityVector:
        return CapabilityVector(
            combat_effectiveness=self._values[0],
            aggression_tendency=self._values[1],
            defensive_tendency=self._values[2],
            resource_management=self._values[3],
        )

    @property
    def confidence(self) -> tuple[float, float, float, float]:
        vals = self._confidence.values
        return (vals[0], vals[1], vals[2], vals[3])

    @property
    def mean_confidence(self) -> float:
        return self._confidence.mean_confidence

    @property
    def observation_count(self) -> int:
        return self._confidence.state.observation_count

    @property
    def history(self) -> list[dict[str, object]]:
        return list(self._history)

    def update_from_features(
        self,
        features: CapabilityFeatures | Sequence[float],
        encounter_id: str | None = None,
    ) -> CapabilityVector:
        """Update capability vector via S(t) = alpha * X(t) + (1 - alpha) * S(t-1)."""
        obs = features.as_tuple() if isinstance(features, CapabilityFeatures) else tuple(features)
        if len(obs) != 4:
            raise ValueError("Capability observations must have exactly 4 dimensions.")

        clamped_obs = [_clamp01(x) for x in obs]
        prev_values = list(self._values)

        # Update confidence before overwriting prior state so residual reflects surprise vs S(t-1).
        conf = self._confidence.update(clamped_obs, prev_values)

        for idx in range(4):
            alpha = self._alphas[idx]
            self._values[idx] = _clamp01(alpha * clamped_obs[idx] + (1.0 - alpha) * prev_values[idx])

        vec = self.vector
        self._history.append(
            {
                "encounter_id": encounter_id,
                "observation": clamped_obs,
                "capability": vec.as_dict(),
                "confidence": list(conf),
            }
        )
        return vec

    def update_from_telemetry(self, telemetry: EncounterTelemetry) -> CapabilityVector:
        """Extract features from raw telemetry and update the capability model."""
        features = extract_capability_features(
            telemetry=telemetry,
            expected_duration_sec=self.config.expected_duration_sec,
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
        config: CapabilityConfig | None = None,
        confidence_config: ConfidenceConfig | None = None,
    ) -> CapabilityModel:
        model = cls(config=config, confidence_config=confidence_config)
        model._values = [_clamp01(float(x)) for x in data["values"]]  # type: ignore[attr-defined]
        model._confidence = ConfidenceEstimator.from_dict(
            data["confidence_state"],  # type: ignore[arg-type]
            config=confidence_config,
        )
        model._history = list(data.get("history", []))  # type: ignore[arg-type]
        return model
