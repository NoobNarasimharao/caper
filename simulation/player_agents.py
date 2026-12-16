"""Synthetic player agents with ground-truth capability, behaviour, and drift."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class LatentPlayerParams:
    """True underlying latent parameters of a synthetic player agent."""

    true_skill: float
    aggression: float
    defensive: float
    evasive: float
    resource_discipline: float
    telemetry_noise_std: float = 0.05

    @property
    def true_capability(self) -> tuple[float, float, float, float]:
        return (
            self.true_skill,
            self.aggression,
            self.defensive,
            self.resource_discipline,
        )

    @property
    def true_behaviour(self) -> tuple[float, float, float, float, float]:
        mean = (self.aggression + self.defensive + self.evasive) / 3.0
        var = (
            (self.aggression - mean) ** 2
            + (self.defensive - mean) ** 2
            + (self.evasive - mean) ** 2
        ) / 3.0
        balance = max(0.0, min(1.0, 1.0 - (var ** 0.5) / 0.47140452))
        return (
            self.aggression,
            self.defensive,
            balance,
            self.evasive,
            self.resource_discipline,
        )


@dataclass
class SyntheticPlayerAgent:
    """Simulates an exploration player with optional mid-session playstyle drift."""

    agent_id: str
    archetype_label: str
    params: LatentPlayerParams
    shift_at_step: int | None = None
    shifted_params: LatentPlayerParams | None = None
    max_health: float = 100.0
    max_resources: float = 100.0
    step_count: int = 0
    _active_params: LatentPlayerParams = field(init=False)

    def __post_init__(self) -> None:
        self._active_params = self.params

    @property
    def current_params(self) -> LatentPlayerParams:
        if (
            self.shift_at_step is not None
            and self.shifted_params is not None
            and self.step_count >= self.shift_at_step
        ):
            return self.shifted_params
        return self.params

    def advance_step(self) -> None:
        self.step_count += 1


def build_standard_player_cohort() -> list[SyntheticPlayerAgent]:
    """Build synthetic player archetypes A–F as specified in Section 6."""
    return [
        SyntheticPlayerAgent(
            agent_id="sim_player_A",
            archetype_label="A_high_cap_aggressive",
            params=LatentPlayerParams(
                true_skill=0.84,
                aggression=0.86,
                defensive=0.22,
                evasive=0.35,
                resource_discipline=0.68,
            ),
        ),
        SyntheticPlayerAgent(
            agent_id="sim_player_B",
            archetype_label="B_high_cap_defensive",
            params=LatentPlayerParams(
                true_skill=0.82,
                aggression=0.30,
                defensive=0.86,
                evasive=0.25,
                resource_discipline=0.82,
            ),
        ),
        SyntheticPlayerAgent(
            agent_id="sim_player_C",
            archetype_label="C_medium_cap_balanced",
            params=LatentPlayerParams(
                true_skill=0.55,
                aggression=0.52,
                defensive=0.50,
                evasive=0.48,
                resource_discipline=0.58,
            ),
        ),
        SyntheticPlayerAgent(
            agent_id="sim_player_D",
            archetype_label="D_low_cap_aggressive",
            params=LatentPlayerParams(
                true_skill=0.26,
                aggression=0.82,
                defensive=0.15,
                evasive=0.20,
                resource_discipline=0.28,
            ),
        ),
        SyntheticPlayerAgent(
            agent_id="sim_player_E",
            archetype_label="E_low_cap_defensive",
            params=LatentPlayerParams(
                true_skill=0.28,
                aggression=0.22,
                defensive=0.78,
                evasive=0.18,
                resource_discipline=0.45,
            ),
        ),
        SyntheticPlayerAgent(
            agent_id="sim_player_F",
            archetype_label="F_medium_cap_evasive",
            params=LatentPlayerParams(
                true_skill=0.60,
                aggression=0.36,
                defensive=0.24,
                evasive=0.84,
                resource_discipline=0.64,
            ),
        ),
    ]


def build_extended_player_cohort() -> list[SyntheticPlayerAgent]:
    """Build 8-archetype cohort (A-H) adding high-evasive and low-balanced edge profiles."""
    base = build_standard_player_cohort()
    return base + [
        SyntheticPlayerAgent(
            agent_id="sim_player_G",
            archetype_label="G_high_cap_evasive_res",
            params=LatentPlayerParams(
                true_skill=0.86,
                aggression=0.38,
                defensive=0.26,
                evasive=0.88,
                resource_discipline=0.86,
            ),
        ),
        SyntheticPlayerAgent(
            agent_id="sim_player_H",
            archetype_label="H_low_cap_balanced",
            params=LatentPlayerParams(
                true_skill=0.24,
                aggression=0.45,
                defensive=0.44,
                evasive=0.42,
                resource_discipline=0.36,
            ),
        ),
    ]
