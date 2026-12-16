"""Unified PlayerProfile combining capability, behaviour, confidence, and stats."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone

from algorithm.config import CaperConfig
from algorithm.player_model.behaviour import BehaviourModel, BehaviourVector
from algorithm.player_model.capability import CapabilityModel, CapabilityVector
from algorithm.player_model.telemetry_features import EncounterTelemetry


@dataclass
class PlayerStats:
    """Cumulative encounter summary counters for a player."""

    total_encounters: int = 0
    completed_encounters: int = 0
    failed_encounters: int = 0
    abandoned_encounters: int = 0

    @property
    def completion_rate(self) -> float:
        if self.total_encounters == 0:
            return 0.0
        return self.completed_encounters / self.total_encounters


class PlayerProfile:
    """Integrated runtime player representation for CAPER."""

    def __init__(
        self,
        player_id: str,
        config: CaperConfig | None = None,
    ) -> None:
        if not player_id or not player_id.strip():
            raise ValueError("player_id must be a non-empty string.")
        self.player_id = player_id.strip()
        self.config = config or CaperConfig()
        self.capability_model = CapabilityModel(
            config=self.config.capability,
            confidence_config=self.config.confidence,
        )
        self.behaviour_model = BehaviourModel(
            config=self.config.behaviour,
            confidence_config=self.config.confidence,
        )
        self.stats = PlayerStats()
        self.brsec_belief_state: dict[str, object] | None = None
        self.bhbrs_belief_state: dict[str, object] | None = None
        self.created_at = datetime.now(timezone.utc).isoformat()
        self.updated_at = self.created_at

    @property
    def capability(self) -> CapabilityVector:
        return self.capability_model.vector

    @property
    def capability_confidence(self) -> tuple[float, float, float, float]:
        return self.capability_model.confidence

    @property
    def behaviour(self) -> BehaviourVector:
        return self.behaviour_model.vector

    @property
    def behaviour_confidence(self) -> tuple[float, float, float, float, float]:
        return self.behaviour_model.confidence

    @property
    def overall_confidence(self) -> float:
        return 0.5 * (
            self.capability_model.mean_confidence + self.behaviour_model.mean_confidence
        )

    def shrunk_capability(
        self,
        prior: tuple[float, float, float, float] | None = None,
    ) -> CapabilityVector:
        """Return confidence-gated capability estimate shrunk toward safe prior."""
        p0 = prior or self.config.capability.initial_capability
        raw = self.capability.as_tuple()
        conf = self.capability_confidence
        shrunk = tuple(conf[i] * raw[i] + (1.0 - conf[i]) * p0[i] for i in range(4))
        return CapabilityVector(*shrunk)

    def shrunk_behaviour(
        self,
        prior: tuple[float, float, float, float, float] | None = None,
    ) -> BehaviourVector:
        """Return confidence-gated behavioural estimate shrunk toward safe prior."""
        b0 = prior or self.config.behaviour.initial_behaviour
        raw = self.behaviour.as_tuple()
        conf = self.behaviour_confidence
        shrunk = tuple(conf[i] * raw[i] + (1.0 - conf[i]) * b0[i] for i in range(5))
        return BehaviourVector(*shrunk)

    def update(self, telemetry: EncounterTelemetry) -> None:
        """Update capability, behaviour, confidence, and encounter counters."""
        self.capability_model.update_from_telemetry(telemetry)
        self.behaviour_model.update_from_telemetry(telemetry)

        self.stats.total_encounters += 1
        if telemetry.abandoned:
            self.stats.abandoned_encounters += 1
        elif telemetry.completed and telemetry.player_survived:
            self.stats.completed_encounters += 1
        else:
            self.stats.failed_encounters += 1

        self.updated_at = datetime.now(timezone.utc).isoformat()

    def to_dict(self) -> dict[str, object]:
        return {
            "player_id": self.player_id,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "stats": {
                "total_encounters": self.stats.total_encounters,
                "completed_encounters": self.stats.completed_encounters,
                "failed_encounters": self.stats.failed_encounters,
                "abandoned_encounters": self.stats.abandoned_encounters,
                "completion_rate": self.stats.completion_rate,
            },
            "capability_model": self.capability_model.to_dict(),
            "behaviour_model": self.behaviour_model.to_dict(),
            "brsec_belief_state": self.brsec_belief_state,
            "bhbrs_belief_state": self.bhbrs_belief_state,
        }

    @classmethod
    def from_dict(
        cls,
        data: dict[str, object],
        config: CaperConfig | None = None,
    ) -> PlayerProfile:
        profile = cls(player_id=str(data["player_id"]), config=config)
        profile.created_at = str(data.get("created_at", profile.created_at))
        profile.updated_at = str(data.get("updated_at", profile.updated_at))
        stats_raw = data.get("stats", {})
        if isinstance(stats_raw, dict):
            profile.stats = PlayerStats(
                total_encounters=int(stats_raw.get("total_encounters", 0)),
                completed_encounters=int(stats_raw.get("completed_encounters", 0)),
                failed_encounters=int(stats_raw.get("failed_encounters", 0)),
                abandoned_encounters=int(stats_raw.get("abandoned_encounters", 0)),
            )
        profile.capability_model = CapabilityModel.from_dict(
            data["capability_model"],  # type: ignore[arg-type]
            config=profile.config.capability,
            confidence_config=profile.config.confidence,
        )
        profile.behaviour_model = BehaviourModel.from_dict(
            data["behaviour_model"],  # type: ignore[arg-type]
            config=profile.config.behaviour,
            confidence_config=profile.config.confidence,
        )
        raw_belief = data.get("brsec_belief_state")
        profile.brsec_belief_state = raw_belief if isinstance(raw_belief, dict) else None
        raw_v3 = data.get("bhbrs_belief_state")
        profile.bhbrs_belief_state = raw_v3 if isinstance(raw_v3, dict) else None
        return profile
