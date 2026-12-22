"""SQLite Research Study Entities & Versioned Migration Support (CAPER Phase 4).

Provides 14 separated research tables cleanly coexisting with Phase 1–3 operational tables:
  1. study_configurations
  2. participants (pseudonymous P-XXXX only; zero PII)
  3. consent_records (strictly separated from gameplay telemetry)
  4. study_sessions
  5. condition_assignments
  6. experimental_blocks
  7. encounter_events
  8. player_state_snapshots
  9. algorithm_decisions
 10. questionnaire_definitions
 11. questionnaire_responses
 12. latency_measurements
 13. protocol_deviations
 14. withdrawal_records
"""

from __future__ import annotations

from datetime import datetime, timezone
import json

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Session

from api.database import Base
from api.study_questionnaires import QUESTIONNAIRE_DEFINITIONS


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class StudyConfigurationORM(Base):
    __tablename__ = "study_configurations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    config_version = Column(String(64), unique=True, nullable=False, index=True)
    study_tier = Column(String(32), nullable=False, default="pilot")  # pilot | formal
    formal_collection_enabled = Column(Boolean, nullable=False, default=False)
    hide_comparative_outcomes = Column(Boolean, nullable=False, default=True)
    encounters_per_block = Column(Integer, nullable=False, default=6)
    rest_break_seconds = Column(Integer, nullable=False, default=30)
    enable_per_encounter_rating = Column(Boolean, nullable=False, default=True)
    assignment_seed = Column(Integer, nullable=False, default=2026)
    condition_mapping_json = Column(Text, nullable=False, default="{}")
    ethics_protocol_ref = Column(String(128), nullable=False, default="PENDING_IRB_REVIEW")
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class StudyParticipantORM(Base):
    __tablename__ = "participants"

    id = Column(Integer, primary_key=True, autoincrement=True)
    participant_id = Column(String(64), unique=True, nullable=False, index=True)
    study_tier = Column(String(32), nullable=False, default="pilot", index=True)
    is_automated_test = Column(Boolean, nullable=False, default=False, index=True)
    status = Column(String(32), nullable=False, default="enrolled")  # enrolled | completed | withdrawn
    gaming_experience_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class ConsentRecordORM(Base):
    """Strictly separated consent artifact table (excluded from gameplay telemetry exports)."""

    __tablename__ = "consent_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    consent_id = Column(String(64), unique=True, nullable=False, index=True)
    participant_id = Column(String(64), ForeignKey("participants.participant_id"), nullable=False, index=True)
    consent_confirmed = Column(Boolean, nullable=False, default=False)
    adult_age_confirmed = Column(Boolean, nullable=False, default=False)
    protocol_version = Column(String(64), nullable=False, default="draft-v4.0")
    ethics_status = Column(String(64), nullable=False, default="DRAFT_NOT_YET_APPROVED")
    is_automated_test = Column(Boolean, nullable=False, default=False)
    consented_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class StudySessionORM(Base):
    __tablename__ = "study_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), unique=True, nullable=False, index=True)
    participant_id = Column(String(64), ForeignKey("participants.participant_id"), nullable=False, index=True)
    config_version = Column(String(64), nullable=False)
    study_tier = Column(String(32), nullable=False, default="pilot", index=True)
    is_automated_test = Column(Boolean, nullable=False, default=False, index=True)
    condition_order = Column(String(16), nullable=False)  # ABC..CBA
    current_workflow_step = Column(String(64), nullable=False, default="created")
    current_block_index = Column(Integer, nullable=False, default=0)
    status = Column(String(32), nullable=False, default="created", index=True)  # created|active|completed|withdrawn
    random_seed = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    withdrawn_at = Column(DateTime(timezone=True), nullable=True)
    withdrawal_reason = Column(Text, nullable=True)


class ConditionAssignmentORM(Base):
    __tablename__ = "condition_assignments"
    __table_args__ = (UniqueConstraint("session_id", "block_index", name="uq_cond_assign_session_block"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    block_index = Column(Integer, nullable=False)  # 1, 2, 3
    condition_id = Column(String(32), nullable=False)  # Condition_A | Condition_B | Condition_C
    neutral_label = Column(String(32), nullable=False)  # Part 1 | Part 2 | Part 3
    algorithm_id = Column(String(64), nullable=False)
    algorithm_version = Column(String(64), nullable=False)
    random_seed = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class ExperimentalBlockORM(Base):
    __tablename__ = "experimental_blocks"
    __table_args__ = (UniqueConstraint("session_id", "block_index", name="uq_exp_block_session_block"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    block_index = Column(Integer, nullable=False)
    condition_id = Column(String(32), nullable=False)
    isolated_player_slot = Column(String(128), nullable=False, unique=True)
    status = Column(String(32), nullable=False, default="pending")  # pending|active|completed|aborted
    target_encounters = Column(Integer, nullable=False, default=6)
    encounters_completed = Column(Integer, nullable=False, default=0)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)


class StudyEncounterEventORM(Base):
    __tablename__ = "encounter_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    participant_id = Column(String(64), nullable=False, index=True)
    block_index = Column(Integer, nullable=False)
    condition_id = Column(String(32), nullable=False, index=True)
    algorithm_version = Column(String(64), nullable=False)
    encounter_id = Column(String(64), nullable=False, index=True)
    idempotency_key = Column(String(128), unique=True, nullable=False, index=True)
    encounter_index_in_block = Column(Integer, nullable=False)
    region_id = Column(String(64), nullable=False)
    composition_signature = Column(String(256), nullable=False)
    composition_json = Column(Text, nullable=False)
    duration_sec = Column(Float, nullable=False)
    completed = Column(Boolean, nullable=False)
    player_survived = Column(Boolean, nullable=False)
    abandoned = Column(Boolean, nullable=False, default=False)
    health_loss_ratio = Column(Float, nullable=False)
    resource_consumption = Column(Float, nullable=False)
    observed_gameplay_strain = Column(Float, nullable=False)
    perceived_challenge_rating = Column(Integer, nullable=True)
    overload_flag = Column(Boolean, nullable=False, default=False)
    repetition_jaccard = Column(Float, nullable=True)
    repetition_cosine = Column(Float, nullable=True)
    raw_telemetry_json = Column(Text, nullable=True)
    is_automated_test = Column(Boolean, nullable=False, default=False, index=True)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class PlayerStateSnapshotORM(Base):
    __tablename__ = "player_state_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    block_index = Column(Integer, nullable=False)
    encounter_id = Column(String(64), nullable=False, index=True)
    step_index = Column(Integer, nullable=False)
    skill_mean = Column(Float, nullable=False)
    skill_std = Column(Float, nullable=False)
    skill_ci_low = Column(Float, nullable=False)
    skill_ci_high = Column(Float, nullable=False)
    posterior_entropy = Column(Float, nullable=True)
    behaviour_json = Column(Text, nullable=False)
    skill_shift_prob = Column(Float, nullable=False, default=0.0)
    style_shift_prob = Column(Float, nullable=False, default=0.0)
    recorded_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class AlgorithmDecisionORM(Base):
    __tablename__ = "algorithm_decisions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    block_index = Column(Integer, nullable=False)
    encounter_id = Column(String(64), unique=True, nullable=False, index=True)
    algorithm_version = Column(String(64), nullable=False)
    lookahead_horizon_used = Column(Integer, nullable=False, default=1)
    lookahead_voi = Column(Float, nullable=False, default=0.0)
    predicted_difficulty = Column(Float, nullable=False)
    target_difficulty = Column(Float, nullable=False)
    difficulty_uncertainty = Column(Float, nullable=False)
    tail_risk = Column(Float, nullable=False)
    safe_pool_size = Column(Integer, nullable=False)
    rejected_unsafe_count = Column(Integer, nullable=False)
    safety_fallback_triggered = Column(Boolean, nullable=False, default=False)
    hard_constraint_violations = Column(Integer, nullable=False, default=0)
    composition_json = Column(Text, nullable=True)
    selection_explanation = Column(Text, nullable=False, default="")
    recorded_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class QuestionnaireDefinitionORM(Base):
    __tablename__ = "questionnaire_definitions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    questionnaire_id = Column(String(64), unique=True, nullable=False, index=True)
    version = Column(String(64), nullable=False)
    source_type = Column(String(64), nullable=False)
    definition_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class StudyQuestionnaireResponseORM(Base):
    __tablename__ = "questionnaire_responses"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    participant_id = Column(String(64), nullable=False, index=True)
    questionnaire_id = Column(String(64), nullable=False, index=True)
    questionnaire_version = Column(String(64), nullable=False)
    block_index = Column(Integer, nullable=True)
    condition_id = Column(String(32), nullable=True)
    idempotency_key = Column(String(128), unique=True, nullable=False, index=True)
    responses_json = Column(Text, nullable=False)
    computed_subscales_json = Column(Text, nullable=False, default="{}")
    response_duration_sec = Column(Float, nullable=True)
    is_automated_test = Column(Boolean, nullable=False, default=False, index=True)
    submitted_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class LatencyMeasurementORM(Base):
    __tablename__ = "latency_measurements"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    encounter_id = Column(String(64), nullable=False, index=True)
    algorithm_inference_ms = Column(Float, nullable=False)
    backend_processing_ms = Column(Float, nullable=False)
    client_rtt_ms = Column(Float, nullable=True)
    total_generation_delay_ms = Column(Float, nullable=True)
    recorded_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class ProtocolDeviationORM(Base):
    __tablename__ = "protocol_deviations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), ForeignKey("study_sessions.session_id"), nullable=False, index=True)
    block_index = Column(Integer, nullable=True)
    deviation_type = Column(String(64), nullable=False)
    severity = Column(String(32), nullable=False, default="minor")
    description = Column(Text, nullable=False)
    recorded_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class WithdrawalRecordORM(Base):
    __tablename__ = "withdrawal_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(64), unique=True, nullable=False, index=True)
    participant_id = Column(String(64), nullable=False, index=True)
    reason = Column(Text, nullable=True)
    delete_telemetry = Column(Boolean, nullable=False, default=False)
    withdrawn_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


def seed_study_metadata(db: Session, frozen_condition_c: dict | None = None) -> None:
    """Idempotently seed default study configuration and validated questionnaire schemas."""
    if not db.query(StudyConfigurationORM).filter_by(config_version="study-v4.0-pilot").first():
        cond_map = {
            "Condition_A": {"algorithm_id": "continuous_dda", "label": "Continuous DDA"},
            "Condition_B": {"algorithm_id": "brsec_cal", "label": "BRS-EC-Cal (H=1)"},
            "Condition_C": frozen_condition_c or {
                "algorithm_id": "adaptive_bh_brs_v4",
                "label": "BH-BRS (Phase 4)",
                "horizon_mode": "std_gated",
                "std_threshold": 0.11,
            },
        }
        db.add(
            StudyConfigurationORM(
                config_version="study-v4.0-pilot",
                study_tier="pilot",
                formal_collection_enabled=False,
                hide_comparative_outcomes=True,
                encounters_per_block=6,
                rest_break_seconds=30,
                enable_per_encounter_rating=True,
                assignment_seed=2026,
                condition_mapping_json=json.dumps(cond_map),
                ethics_protocol_ref="DRAFT_PENDING_ETHICS_APPROVAL",
            )
        )

    for q_id, q_def in QUESTIONNAIRE_DEFINITIONS.items():
        if not db.query(QuestionnaireDefinitionORM).filter_by(questionnaire_id=q_id).first():
            db.add(
                QuestionnaireDefinitionORM(
                    questionnaire_id=q_id,
                    version=str(q_def["version"]),
                    source_type=str(q_def["source_type"]),
                    definition_json=json.dumps(q_def),
                )
            )
    db.commit()


def ensure_study_schema_indexes(engine) -> None:
    """Apply additive idempotent schema migrations and indexes on SQLite safely."""
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        enc_cols = {r[1] for r in conn.execute(text("PRAGMA table_info(encounter_events)"))}
        if "raw_telemetry_json" not in enc_cols:
            conn.execute(text("ALTER TABLE encounter_events ADD COLUMN raw_telemetry_json TEXT"))
        dec_cols = {r[1] for r in conn.execute(text("PRAGMA table_info(algorithm_decisions)"))}
        if "composition_json" not in dec_cols:
            conn.execute(text("ALTER TABLE algorithm_decisions ADD COLUMN composition_json TEXT"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_study_sess_tier ON study_sessions (study_tier, is_automated_test)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_study_enc_sess_blk ON encounter_events (session_id, block_index)"))
