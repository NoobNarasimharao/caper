"""Central configuration schemas and defaults for CAPER."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class CapabilityConfig:
    """Configuration for Module A: Player Capability Modelling."""

    alpha_combat: float = 0.30
    alpha_aggression: float = 0.30
    alpha_defense: float = 0.30
    alpha_resource: float = 0.30
    initial_capability: tuple[float, float, float, float] = (0.5, 0.5, 0.5, 0.5)
    expected_duration_sec: float = 45.0
    expected_action_rate_hz: float = 0.80


@dataclass(frozen=True)
class ConfidenceConfig:
    """Configuration for epistemic confidence estimation."""

    evidence_decay: float = 0.05
    saturation_tau: float = 4.0
    volatility_alpha: float = 0.35
    volatility_gamma: float = 2.5
    shift_memory_decay: float = 0.75
    min_confidence: float = 0.0
    max_confidence: float = 1.0


@dataclass(frozen=True)
class BehaviourConfig:
    """Configuration for Module B: Player Behavioural Modelling."""

    alpha_behaviour: float = 0.30
    initial_behaviour: tuple[float, float, float, float, float] = (0.5, 0.5, 0.5, 0.5, 0.5)
    expected_action_rate_hz: float = 0.80


@dataclass(frozen=True)
class WorldConfig:
    """Configuration for Module C: World-Context Modelling."""

    history_window: int = 10
    allow_mixed_factions_by_default: bool = False


@dataclass(frozen=True)
class CaperConfig:
    """Top-level configuration container for CAPER modules."""

    algorithm_version: str = "caper-v0.1.0"
    capability: CapabilityConfig = field(default_factory=CapabilityConfig)
    confidence: ConfidenceConfig = field(default_factory=ConfidenceConfig)
    behaviour: BehaviourConfig = field(default_factory=BehaviourConfig)
    world: WorldConfig = field(default_factory=WorldConfig)
