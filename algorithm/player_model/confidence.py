"""Epistemic confidence estimation for player capability and behavioural dimensions."""

from __future__ import annotations

from dataclasses import dataclass, field
import math
from typing import Sequence

from algorithm.config import ConfidenceConfig


@dataclass
class ConfidenceState:
    """Per-dimension tracking state for epistemic confidence."""

    n_effective: list[float]
    residual_ema: list[float]
    confidence: list[float]
    observation_count: int = 0


class ConfidenceEstimator:
    """Estimates per-dimension confidence from effective sample size and consistency.

    Confidence rises asymptotically with repeated consistent observations and
    damps smoothly when sudden telemetry residuals indicate regime shifts or noise.
    """

    def __init__(self, dimensions: int, config: ConfidenceConfig | None = None) -> None:
        if dimensions <= 0:
            raise ValueError("dimensions must be positive.")
        self.dimensions = dimensions
        self.config = config or ConfidenceConfig()
        self._state = ConfidenceState(
            n_effective=[0.0] * dimensions,
            residual_ema=[0.0] * dimensions,
            confidence=[self.config.min_confidence] * dimensions,
            observation_count=0,
        )

    @property
    def state(self) -> ConfidenceState:
        return self._state

    @property
    def values(self) -> tuple[float, ...]:
        return tuple(self._state.confidence)

    @property
    def mean_confidence(self) -> float:
        return sum(self._state.confidence) / self.dimensions

    def update(
        self,
        observations: Sequence[float],
        previous_estimates: Sequence[float],
    ) -> tuple[float, ...]:
        """Update per-dimension confidence given new observation and prior estimate."""
        if len(observations) != self.dimensions or len(previous_estimates) != self.dimensions:
            raise ValueError(
                f"Expected {self.dimensions} values for observations and previous_estimates."
            )

        cfg = self.config
        self._state.observation_count += 1

        for idx in range(self.dimensions):
            obs = float(observations[idx])
            prev = float(previous_estimates[idx])
            residual = abs(obs - prev)

            # Effective evidence memory decays slowly and attenuates on sudden surprise.
            if self._state.observation_count == 1:
                res_ema = 0.0
                n_eff = 1.0
            else:
                res_ema = cfg.volatility_alpha * residual + (1.0 - cfg.volatility_alpha) * self._state.residual_ema[idx]
                surprise_retention = math.exp(-cfg.shift_memory_decay * residual)
                n_eff = 1.0 + (1.0 - cfg.evidence_decay) * surprise_retention * self._state.n_effective[idx]
            self._state.n_effective[idx] = n_eff
            self._state.residual_ema[idx] = res_ema

            sample_term = 1.0 - math.exp(-n_eff / max(cfg.saturation_tau, 1e-6))
            consistency_term = math.exp(-cfg.volatility_gamma * res_ema)
            raw_conf = sample_term * consistency_term
            clamped = max(cfg.min_confidence, min(cfg.max_confidence, raw_conf))
            self._state.confidence[idx] = clamped

        return tuple(self._state.confidence)

    def to_dict(self) -> dict[str, object]:
        return {
            "dimensions": self.dimensions,
            "n_effective": list(self._state.n_effective),
            "residual_ema": list(self._state.residual_ema),
            "confidence": list(self._state.confidence),
            "observation_count": self._state.observation_count,
        }

    @classmethod
    def from_dict(
        cls,
        data: dict[str, object],
        config: ConfidenceConfig | None = None,
    ) -> ConfidenceEstimator:
        dims = int(data["dimensions"])  # type: ignore[arg-type]
        estimator = cls(dimensions=dims, config=config)
        estimator._state = ConfidenceState(
            n_effective=[float(x) for x in data["n_effective"]],  # type: ignore[attr-defined]
            residual_ema=[float(x) for x in data["residual_ema"]],  # type: ignore[attr-defined]
            confidence=[float(x) for x in data["confidence"]],  # type: ignore[attr-defined]
            observation_count=int(data["observation_count"]),  # type: ignore[arg-type]
        )
        return estimator
