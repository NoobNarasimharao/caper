"""Safe, zero-division-free telemetry feature extraction for CAPER."""

from __future__ import annotations

from dataclasses import dataclass
import math
from pydantic import BaseModel, Field, field_validator


def _clamp01(value: float) -> float:
    """Clamp a finite float strictly to [0.0, 1.0]."""
    if not math.isfinite(value):
        return 0.0
    return max(0.0, min(1.0, float(value)))


class EncounterTelemetry(BaseModel):
    """Validated raw combat telemetry submitted after an encounter."""

    encounter_id: str = Field(..., min_length=1)
    completed: bool = Field(..., description="True if encounter objectives were completed.")
    abandoned: bool = Field(default=False, description="True if player fled or abandoned.")
    player_survived: bool = Field(default=True, description="True if player remained alive.")
    combat_duration_sec: float = Field(default=0.0, ge=0.0)
    damage_dealt: float = Field(default=0.0, ge=0.0)
    damage_received: float = Field(default=0.0, ge=0.0)
    damage_mitigated: float = Field(default=0.0, ge=0.0)
    offensive_actions: int = Field(default=0, ge=0)
    defensive_actions: int = Field(default=0, ge=0)
    evasive_actions: int = Field(default=0, ge=0)
    resources_consumed: float = Field(default=0.0, ge=0.0)
    resources_available: float = Field(default=100.0, ge=0.0)
    player_max_health: float = Field(default=100.0, gt=0.0)
    enemies_defeated: int = Field(default=0, ge=0)
    total_enemies: int = Field(default=1, ge=0)
    encounter_difficulty_hint: float = Field(default=0.5, ge=0.0, le=1.0)
    client_rtt_ms: float | None = Field(default=None, ge=0.0)
    study_session_id: str | None = Field(default=None, max_length=128)
    condition_label: str | None = Field(default=None, max_length=64)

    @field_validator("combat_duration_sec", "damage_dealt", "damage_received", "damage_mitigated", "resources_consumed", "resources_available")
    @classmethod
    def _ensure_finite(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("Telemetry numeric values must be finite.")
        return v


@dataclass(frozen=True)
class CapabilityFeatures:
    """Normalized per-encounter observation X(t) for capability dimensions."""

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


@dataclass(frozen=True)
class BehaviourFeatures:
    """Normalized per-encounter observation for behavioural dimensions."""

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


def extract_capability_features(
    telemetry: EncounterTelemetry,
    expected_duration_sec: float = 45.0,
    expected_action_rate_hz: float = 0.80,
) -> CapabilityFeatures:
    """Compute normalized [0, 1] capability observations from encounter telemetry.

    Avoids zero-division and misleading denominators across degenerate inputs
    (e.g., 0s duration, 0 actions, 0 resources available, or 0 damage).
    """
    safe_duration = max(telemetry.combat_duration_sec, 1.0)
    safe_expected_dur = max(expected_duration_sec, 1.0)
    safe_expected_rate = max(expected_action_rate_hz, 0.1)

    total_enemies = max(telemetry.total_enemies, 1)
    defeat_ratio = _clamp01(telemetry.enemies_defeated / total_enemies)
    completion_score = 1.0 if (telemetry.completed and telemetry.player_survived and not telemetry.abandoned) else 0.0

    # Damage exchange ratio: neutral 0.5 when no damage occurred on either side.
    total_damage_exchange = telemetry.damage_dealt + telemetry.damage_received
    if total_damage_exchange <= 1e-6:
        damage_ratio = 0.5 if completion_score > 0.0 else 0.25
    else:
        damage_ratio = telemetry.damage_dealt / total_damage_exchange

    health_preservation = _clamp01(1.0 - (telemetry.damage_received / max(telemetry.player_max_health, 1.0)))
    pacing_efficiency = _clamp01(safe_expected_dur / (safe_expected_dur + safe_duration)) * 2.0
    pacing_efficiency = _clamp01(pacing_efficiency)

    # Difficulty adjustment factor: beating harder encounters counts slightly more.
    diff_factor = 0.85 + 0.30 * _clamp01(telemetry.encounter_difficulty_hint)
    raw_combat = (
        0.35 * completion_score
        + 0.25 * defeat_ratio
        + 0.25 * damage_ratio
        + 0.15 * health_preservation
    ) * diff_factor
    if not telemetry.player_survived:
        raw_combat *= 0.65
    combat_effectiveness = _clamp01(raw_combat)

    # Action composition (guarded against 0 total actions).
    total_actions = telemetry.offensive_actions + telemetry.defensive_actions + telemetry.evasive_actions
    if total_actions == 0:
        off_share = 0.0
        def_share = 0.0
    else:
        off_share = telemetry.offensive_actions / total_actions
        def_share = telemetry.defensive_actions / total_actions

    off_rate = telemetry.offensive_actions / safe_duration
    off_tempo = _clamp01(off_rate / safe_expected_rate)
    aggression_tendency = _clamp01(0.60 * off_share + 0.40 * off_tempo)

    mitigation_denom = telemetry.damage_mitigated + telemetry.damage_received
    if mitigation_denom <= 1e-6:
        mitigation_ratio = def_share
    else:
        mitigation_ratio = telemetry.damage_mitigated / mitigation_denom
    defensive_tendency = _clamp01(0.65 * def_share + 0.35 * mitigation_ratio)

    # Resource management: preservation weighted by actual encounter progress.
    if telemetry.resources_available <= 1e-6:
        preservation = 0.5
    else:
        consumed_ratio = _clamp01(telemetry.resources_consumed / telemetry.resources_available)
        preservation = 1.0 - consumed_ratio

    progress_weight = max(defeat_ratio, completion_score)
    if progress_weight <= 0.0 and not telemetry.player_survived:
        resource_management = _clamp01(0.45 * preservation)
    else:
        resource_management = _clamp01(0.70 * preservation + 0.30 * progress_weight)

    return CapabilityFeatures(
        combat_effectiveness=combat_effectiveness,
        aggression_tendency=aggression_tendency,
        defensive_tendency=defensive_tendency,
        resource_management=resource_management,
    )


def extract_behaviour_features(
    telemetry: EncounterTelemetry,
    expected_action_rate_hz: float = 0.80,
) -> BehaviourFeatures:
    """Compute continuous [0, 1] behavioural tendency observations.

    Each dimension is non-exclusive and decoupled from overall combat skill.
    """
    safe_duration = max(telemetry.combat_duration_sec, 1.0)
    safe_expected_rate = max(expected_action_rate_hz, 0.1)

    total_actions = telemetry.offensive_actions + telemetry.defensive_actions + telemetry.evasive_actions
    if total_actions == 0:
        off_share = 1.0 / 3.0
        def_share = 1.0 / 3.0
        eva_share = 1.0 / 3.0
        has_actions = False
    else:
        off_share = telemetry.offensive_actions / total_actions
        def_share = telemetry.defensive_actions / total_actions
        eva_share = telemetry.evasive_actions / total_actions
        has_actions = True

    off_tempo = _clamp01((telemetry.offensive_actions / safe_duration) / safe_expected_rate)
    eva_tempo = _clamp01((telemetry.evasive_actions / safe_duration) / (0.60 * safe_expected_rate))

    mitigation_denom = telemetry.damage_mitigated + telemetry.damage_received
    mitigation_share = (
        telemetry.damage_mitigated / mitigation_denom if mitigation_denom > 1e-6 else def_share
    )

    aggressive = _clamp01(0.65 * off_share + 0.35 * off_tempo) if has_actions else 0.0
    defensive = _clamp01(0.70 * def_share + 0.30 * mitigation_share) if has_actions else 0.0
    evasive = _clamp01(0.75 * eva_share + 0.25 * eva_tempo) if has_actions else 0.0

    # Balance measures low variance across offensive, defensive, and evasive shares.
    # Maximum population std of a 3-part probability simplex vector is sqrt(2)/3 (~0.47140452).
    if not has_actions:
        balanced = 0.5
    else:
        mean_share = 1.0 / 3.0
        variance = (
            (off_share - mean_share) ** 2
            + (def_share - mean_share) ** 2
            + (eva_share - mean_share) ** 2
        ) / 3.0
        max_std = math.sqrt(2.0) / 3.0
        balanced = _clamp01(1.0 - (math.sqrt(variance) / max_std))

    if telemetry.resources_available <= 1e-6:
        resource_conscious = 0.5
    else:
        resource_conscious = _clamp01(1.0 - (telemetry.resources_consumed / telemetry.resources_available))

    return BehaviourFeatures(
        aggressive=aggressive,
        defensive=defensive,
        balanced=balanced,
        evasive=evasive,
        resource_conscious=resource_conscious,
    )


def extract_observed_difficulty(
    telemetry: EncounterTelemetry,
    failure_bump: float = 0.25,
) -> float:
    """Extract normalized observed encounter difficulty y_diff in [0, 1] from physical strain.

    Used by BRS-EC's forward-inverse Bayesian skill update; depends strictly on
    physical combat strain (HP loss, resource strain, pacing, completion) without
    reading any generator's predictions or internal capability estimates.
    """
    hp_loss_frac = _clamp01(telemetry.damage_received / max(telemetry.player_max_health, 1.0))
    if telemetry.resources_available <= 1e-6:
        res_ratio = 0.5
    else:
        res_ratio = _clamp01(telemetry.resources_consumed / telemetry.resources_available)
    dur_frac = _clamp01(telemetry.combat_duration_sec / 65.0)
    completed_clean = telemetry.completed and telemetry.player_survived and not telemetry.abandoned
    fail_term = 0.0 if completed_clean else failure_bump
    return _clamp01(0.42 * hp_loss_frac + 0.28 * res_ratio + 0.25 * dur_frac + fail_term)
