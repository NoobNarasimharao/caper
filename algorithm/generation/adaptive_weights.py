"""Adaptive objective-balancing policies for CAPER multi-objective selection."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class ObjectiveWeights:
    """Simplex weights (sum to 1.0) plus epistemic risk penalty beta."""

    lambda_d: float
    lambda_b: float
    lambda_n: float
    lambda_c: float
    risk_beta: float = 0.0

    def as_dict(self) -> dict[str, float]:
        return {
            "lambda_d": self.lambda_d,
            "lambda_b": self.lambda_b,
            "lambda_n": self.lambda_n,
            "lambda_c": self.lambda_c,
            "risk_beta": self.risk_beta,
        }


class WeightPolicy(Protocol):
    """Interface for fixed or confidence-adaptive objective weight policies."""

    def compute(
        self,
        capability_confidence: float,
        behaviour_confidence: float,
        history_count: int,
        history_window: int,
    ) -> ObjectiveWeights: ...


class FixedWeightsPolicy:
    """Static weighted-scoring baseline policy."""

    def __init__(
        self,
        lambda_d: float = 0.35,
        lambda_b: float = 0.25,
        lambda_n: float = 0.20,
        lambda_c: float = 0.20,
        risk_beta: float = 0.0,
    ) -> None:
        total = lambda_d + lambda_b + lambda_n + lambda_c
        if total <= 0.0:
            raise ValueError("Sum of objective weights must be positive.")
        self._weights = ObjectiveWeights(
            lambda_d=lambda_d / total,
            lambda_b=lambda_b / total,
            lambda_n=lambda_n / total,
            lambda_c=lambda_c / total,
            risk_beta=max(0.0, risk_beta),
        )

    def compute(
        self,
        capability_confidence: float,
        behaviour_confidence: float,
        history_count: int,
        history_window: int,
    ) -> ObjectiveWeights:
        return self._weights


class ConfidenceAdaptiveWeightsPolicy:
    """Confidence-Calibrated Safe-Region Multi-Objective weighting (CC-MOR).

    Under low epistemic confidence (cold start or sudden playstyle shift),
    behavioural personalization is attenuated, contextual grounding and bounded
    exploration dominate, and an epistemic difficulty-uncertainty penalty guards
    against extreme encounters. As confidence stabilizes, difficulty and
    behavioural suitability smoothly assume higher priority.
    """

    def __init__(
        self,
        base_d: float = 0.25,
        delta_d: float = 0.20,
        base_b: float = 0.28,
        base_n: float = 0.22,
        cold_n_boost: float = 0.12,
        base_c: float = 0.20,
        cold_c_boost: float = 0.18,
        max_risk_beta: float = 0.35,
    ) -> None:
        self.base_d = base_d
        self.delta_d = delta_d
        self.base_b = base_b
        self.base_n = base_n
        self.cold_n_boost = cold_n_boost
        self.base_c = base_c
        self.cold_c_boost = cold_c_boost
        self.max_risk_beta = max_risk_beta

    def compute(
        self,
        capability_confidence: float,
        behaviour_confidence: float,
        history_count: int,
        history_window: int,
    ) -> ObjectiveWeights:
        kc = max(0.0, min(1.0, float(capability_confidence)))
        kb = max(0.0, min(1.0, float(behaviour_confidence)))
        k_mean = 0.5 * (kc + kb)
        hist_density = min(1.0, max(0, history_count) / max(1, history_window))

        raw_d = self.base_d + self.delta_d * kc
        raw_b = self.base_b * kb
        raw_n = self.base_n * (0.50 + 0.50 * hist_density) + self.cold_n_boost * (1.0 - kc)
        raw_c = self.base_c + self.cold_c_boost * (1.0 - k_mean)

        total = max(raw_d + raw_b + raw_n + raw_c, 1e-9)
        risk_beta = self.max_risk_beta * (1.0 - kc)

        return ObjectiveWeights(
            lambda_d=raw_d / total,
            lambda_b=raw_b / total,
            lambda_n=raw_n / total,
            lambda_c=raw_c / total,
            risk_beta=risk_beta,
        )
