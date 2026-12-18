"""Strict Pydantic v2 request and response schemas for the CAPER REST API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from algorithm.player_model.telemetry_features import EncounterTelemetry


class PlayerRegisterRequest(BaseModel):
    player_id: str = Field(..., min_length=1, max_length=128)


class CapabilitySnapshot(BaseModel):
    combat_effectiveness: float
    aggression_tendency: float
    defensive_tendency: float
    resource_management: float


class BehaviourSnapshot(BaseModel):
    aggressive: float
    defensive: float
    balanced: float
    evasive: float
    resource_conscious: float


class PlayerProfileResponse(BaseModel):
    player_id: str
    total_encounters: int
    completed_encounters: int
    failed_encounters: int
    abandoned_encounters: int
    completion_rate: float
    capability: CapabilitySnapshot
    capability_confidence: list[float]
    behaviour: BehaviourSnapshot
    behaviour_confidence: list[float]
    overall_confidence: float
    capability_history: list[dict[str, object]]
    behaviour_history: list[dict[str, object]]
    updated_at: str
    skill_std: float | None = None
    skill_ci_low: float | None = None
    skill_ci_high: float | None = None
    last_skill_shift_prob: float | None = None
    last_style_shift_prob: float | None = None
    skill_posterior_grid: list[dict[str, float]] = Field(default_factory=list)


class TelemetrySubmitRequest(BaseModel):
    player_id: str = Field(..., min_length=1, max_length=128)
    telemetry: EncounterTelemetry


class WorldContextInput(BaseModel):
    region_id: str = Field(..., min_length=1, max_length=64)
    spawn_zone_id: str | None = None
    active_factions_override: list[str] | None = None


class HistoryEntryInput(BaseModel):
    encounter_id: str
    region_id: str
    composition: dict[str, int]
    timestamp: str | None = None
    predicted_difficulty: float | None = None
    completed: bool | None = None
    player_survived: bool | None = None


class EncounterGenerateRequest(BaseModel):
    player_id: str = Field(..., min_length=1, max_length=128)
    world_context: WorldContextInput
    seed: int | None = None
    include_invalid_probes: bool = True
    algorithm: Literal["bhbrs", "brsec_cal", "brsec", "ccmor", "continuous_dda"] = "bhbrs"
    history_override: list[HistoryEntryInput] | None = None
    capability_override: CapabilitySnapshot | None = None
    behaviour_override: BehaviourSnapshot | None = None


class CandidateCandidateSummary(BaseModel):
    signature: str
    composition: dict[str, int]
    total_enemies: int
    qd: float
    qb: float
    qn: float
    qc: float
    predicted_difficulty: float
    difficulty_uncertainty: float
    total_score: float


class RejectedCandidateSummary(BaseModel):
    signature: str
    composition: dict[str, int]
    reasons: list[str]


class EnemySpawnItem(BaseModel):
    archetype_id: str
    count: int
    unity_prefab: str
    combat_role: str
    max_health: float
    attack_damage: float
    movement_speed: float


class EncounterGenerateResponse(BaseModel):
    encounter_id: str
    player_id: str
    region_id: str
    spawn_zone_id: str | None
    composition: dict[str, int]
    composition_signature: str
    enemies: list[EnemySpawnItem]
    predicted_difficulty: float
    baseline_difficulty: float
    target_difficulty: float
    difficulty_uncertainty: float
    difficulty_suitability: float
    behavioural_suitability: float
    novelty_score: float
    context_validity: bool
    context_score: float
    total_score: float
    weights_used: dict[str, float]
    confidence_summary: dict[str, float]
    selection_explanation: str
    ranked_candidates: list[CandidateCandidateSummary]
    rejected_candidates: list[RejectedCandidateSummary]
    generation_latency_ms: float
    algorithm_version: str
    tail_risk: float = 0.0
    safe_pool_size: int = 0
    rejected_unsafe_count: int = 0
    safety_fallback_triggered: bool = False
    lookahead_voi: float = 0.0
    skill_shift_prob: float = 0.0
    style_shift_prob: float = 0.0
    client_rtt_ms: float | None = None
    study_session_id: str | None = None
    condition_label: str | None = None


class PlaytestRatingSubmitRequest(BaseModel):
    participant_id: str = Field(..., min_length=1, max_length=128)
    session_id: str = Field(..., min_length=1, max_length=128)
    condition_label: str = Field(..., min_length=1, max_length=64)
    algorithm_version: str = Field(default="bhbrs", min_length=1, max_length=64)
    block_order: int = Field(default=1, ge=1, le=10)
    perceived_challenge_fit: int = Field(..., ge=1, le=7)
    perceived_flow: int = Field(..., ge=1, le=7)
    perceived_variety: int = Field(..., ge=1, le=7)
    perceived_fairness: int = Field(..., ge=1, le=7)
    notes: str = Field(default="", max_length=1000)


class PlaytestConditionSummary(BaseModel):
    condition_label: str
    n_blocks: int
    n_unique_participants: int
    mean_challenge_fit: float
    mean_flow: float
    mean_variety: float
    mean_fairness: float
    total_logged_encounters: int
    mean_completion_rate: float | None = None
    mean_server_latency_ms: float | None = None
    mean_client_rtt_ms: float | None = None


class PlaytestStudySummaryResponse(BaseModel):
    has_data: bool
    total_submissions: int
    unique_participants: int
    conditions: list[PlaytestConditionSummary]
    recent_submissions: list[dict[str, object]]


class EncounterCompleteRequest(BaseModel):
    player_id: str = Field(..., min_length=1, max_length=128)
    telemetry: EncounterTelemetry


class EncounterCompleteResponse(BaseModel):
    encounter_id: str
    player_id: str
    recorded: bool
    updated_profile: PlayerProfileResponse


class EncounterHistoryItem(BaseModel):
    encounter_id: str
    player_id: str
    region_id: str
    spawn_zone_id: str | None
    composition: dict[str, int]
    composition_signature: str
    total_enemies: int
    predicted_difficulty: float
    baseline_difficulty: float
    target_difficulty: float
    difficulty_suitability: float
    behavioural_suitability: float
    novelty_score: float
    context_score: float
    total_score: float
    weights_used: dict[str, float]
    confidence_summary: dict[str, float]
    selection_explanation: str
    ranked_candidates: list[CandidateCandidateSummary]
    rejected_candidates: list[RejectedCandidateSummary]
    generation_latency_ms: float
    algorithm_version: str
    completed: bool | None
    player_survived: bool | None
    created_at: str
    completed_at: str | None
    tail_risk: float = 0.0
    safe_pool_size: int = 0
    rejected_unsafe_count: int = 0
    safety_fallback_triggered: bool = False
    lookahead_voi: float = 0.0
    skill_shift_prob: float = 0.0
    style_shift_prob: float = 0.0
    client_rtt_ms: float | None = None
    study_session_id: str | None = None
    condition_label: str | None = None


class PlaytestRatingSubmitRequest(BaseModel):
    participant_id: str = Field(..., min_length=1, max_length=128)
    session_id: str = Field(..., min_length=1, max_length=128)
    condition_label: str = Field(..., min_length=1, max_length=64)
    algorithm_version: str = Field(default="bhbrs", min_length=1, max_length=64)
    block_order: int = Field(default=1, ge=1, le=10)
    perceived_challenge_fit: int = Field(..., ge=1, le=7)
    perceived_flow: int = Field(..., ge=1, le=7)
    perceived_variety: int = Field(..., ge=1, le=7)
    perceived_fairness: int = Field(..., ge=1, le=7)
    notes: str = Field(default="", max_length=1000)


class PlaytestConditionSummary(BaseModel):
    condition_label: str
    n_blocks: int
    n_unique_participants: int
    mean_challenge_fit: float
    mean_flow: float
    mean_variety: float
    mean_fairness: float
    total_logged_encounters: int
    mean_completion_rate: float | None = None
    mean_server_latency_ms: float | None = None
    mean_client_rtt_ms: float | None = None


class PlaytestStudySummaryResponse(BaseModel):
    has_data: bool
    total_submissions: int
    unique_participants: int
    conditions: list[PlaytestConditionSummary]
    recent_submissions: list[dict[str, object]]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    algorithm_version: str
    ml_difficulty_loaded: bool
    regions_count: int
    archetypes_count: int
