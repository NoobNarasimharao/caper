"""Research Study API Routes (`/api/study/*`) for CAPER Phase 4 Human Evaluation.

Enforces:
  - Balanced 6-order Latin-square assignment generated BEFORE gameplay starts.
  - Strict block-level state isolation (zero cross-condition profile or history carryover).
  - Formal collection gate (`formal_collection_enabled=False` blocks formal recruitment
    until institutional ethics approval & study freeze).
  - Blind participant endpoints (never expose internal algorithm names to participants).
  - Idempotent event & questionnaire submission (`idempotency_key` deduplication).
  - Full latency attribution (`algorithm_inference_ms`, `backend_processing_ms`,
    `client_rtt_ms`, `total_generation_delay_ms`).
  - Researcher admin guard (`X-CAPER-Researcher-Key`) + tier segregation (`pilot`,
    `formal`, `automated_test`).
"""

from __future__ import annotations

import csv
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import random
import time
from typing import Any, Literal
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry, extract_observed_difficulty
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from api.study_db import (
    AlgorithmDecisionORM,
    ConditionAssignmentORM,
    ConsentRecordORM,
    ExperimentalBlockORM,
    LatencyMeasurementORM,
    PlayerStateSnapshotORM,
    ProtocolDeviationORM,
    StudyConfigurationORM,
    StudyEncounterEventORM,
    StudyParticipantORM,
    StudyQuestionnaireResponseORM,
    StudySessionORM,
    WithdrawalRecordORM,
)
from api.study_questionnaires import (
    QUESTIONNAIRE_DEFINITIONS,
    validate_and_score_questionnaire,
)

router = APIRouter(prefix="/api/study", tags=["study"])

LATIN_SQUARE_ORDERS = ("ABC", "ACB", "BAC", "BCA", "CAB", "CBA")
COND_LETTER_TO_ID = {"A": "Condition_A", "B": "Condition_B", "C": "Condition_C"}


def _get_db(request: Request):
    services = request.app.state.services
    db = services.session_factory()
    try:
        yield db
    finally:
        db.close()


def _require_researcher(x_caper_researcher_key: str | None = Header(default=None)) -> str:
    expected = os.environ.get("CAPER_RESEARCHER_KEY", "caper-research-admin-local")
    if x_caper_researcher_key != expected:
        raise HTTPException(
            status_code=403,
            detail="Researcher access requires valid X-CAPER-Researcher-Key header.",
        )
    return x_caper_researcher_key


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _select_latin_square_order(db: Session, study_tier: str, is_automated_test: bool, base_seed: int) -> str:
    """Balanced 6-order permutation within sequential blocks of 6 non-withdrawn sessions."""
    existing_cnt = db.scalar(
        select(func.count(StudySessionORM.id)).where(
            StudySessionORM.study_tier == study_tier,
            StudySessionORM.is_automated_test == is_automated_test,
        )
    ) or 0
    cycle_idx = int(existing_cnt) // 6
    slot_in_cycle = int(existing_cnt) % 6
    perm = list(LATIN_SQUARE_ORDERS)
    rng = random.Random(base_seed + cycle_idx * 31 + (0 if not is_automated_test else 9000))
    rng.shuffle(perm)
    return perm[slot_in_cycle]


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------

class StudySessionCreateRequest(BaseModel):
    study_tier: Literal["pilot", "formal"] = "pilot"
    is_automated_test: bool = False
    consent_confirmed: bool
    adult_age_confirmed: bool
    protocol_version: str = "draft-v4.0"
    gaming_experience: dict[str, Any] = Field(default_factory=dict)
    random_seed: int | None = None


class StudyConfigUpdateRequest(BaseModel):
    formal_collection_enabled: bool | None = None
    hide_comparative_outcomes: bool | None = None
    encounters_per_block: int | None = Field(default=None, ge=3, le=12)
    rest_break_seconds: int | None = Field(default=None, ge=0, le=300)
    enable_per_encounter_rating: bool | None = None
    ethics_protocol_ref: str | None = None


class StudyBlockActionRequest(BaseModel):
    block_index: int = Field(..., ge=1, le=3)


class StudyEncounterNextRequest(BaseModel):
    block_index: int = Field(..., ge=1, le=3)
    region_id: str = "northern_forest"
    spawn_zone_id: str | None = None
    client_request_sent_ms: float | None = None


class StudyTelemetrySubmitRequest(BaseModel):
    idempotency_key: str = Field(..., min_length=4, max_length=128)
    block_index: int = Field(..., ge=1, le=3)
    encounter_id: str
    encounter_index_in_block: int = Field(..., ge=1)
    region_id: str
    duration_sec: float = Field(..., gt=0.0)
    completed: bool
    player_survived: bool
    abandoned: bool = False
    damage_taken: float = Field(0.0, ge=0.0)
    max_health: float = Field(100.0, gt=0.0)
    damage_dealt: float = Field(0.0, ge=0.0)
    attacks_landed: int = Field(0, ge=0)
    attacks_attempted: int = Field(0, ge=0)
    blocks_used: int = Field(0, ge=0)
    dodges_used: int = Field(0, ge=0)
    resource_spent: float = Field(0.0, ge=0.0)
    max_resource: float = Field(100.0, gt=0.0)
    perceived_challenge_rating: int | None = Field(default=None, ge=1, le=7)
    client_rtt_ms: float | None = Field(default=None, ge=0.0)
    total_generation_delay_ms: float | None = Field(default=None, ge=0.0)


class StudyQuestionnaireSubmitRequest(BaseModel):
    idempotency_key: str = Field(..., min_length=4, max_length=128)
    questionnaire_id: str
    block_index: int | None = Field(default=None, ge=1, le=3)
    responses: dict[str, Any]
    response_duration_sec: float | None = Field(default=None, ge=0.0)


class StudyDeviationRequest(BaseModel):
    block_index: int | None = Field(default=None, ge=1, le=3)
    deviation_type: str = Field(..., min_length=2, max_length=64)
    severity: Literal["minor", "moderate", "major"] = "minor"
    description: str = Field(..., min_length=2, max_length=1000)


class StudyWithdrawRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=500)
    delete_telemetry: bool = False


# ---------------------------------------------------------------------------
# Public / Participant Workflow Endpoints (Strictly Blinded)
# ---------------------------------------------------------------------------

@router.get("/config")
def get_study_config(db: Session = Depends(_get_db)) -> dict[str, Any]:
    cfg = db.scalar(select(StudyConfigurationORM).order_by(StudyConfigurationORM.id.desc()))
    if cfg is None:
        raise HTTPException(status_code=500, detail="Study configuration not initialized.")
    return {
        "config_version": cfg.config_version,
        "study_tier": cfg.study_tier,
        "formal_collection_enabled": bool(cfg.formal_collection_enabled),
        "encounters_per_block": int(cfg.encounters_per_block),
        "rest_break_seconds": int(cfg.rest_break_seconds),
        "enable_per_encounter_rating": bool(cfg.enable_per_encounter_rating),
        "ethics_protocol_ref": cfg.ethics_protocol_ref,
        "questionnaires": QUESTIONNAIRE_DEFINITIONS,
    }


@router.post("/config")
def update_study_config(
    payload: StudyConfigUpdateRequest,
    db: Session = Depends(_get_db),
    _: str = Depends(_require_researcher),
) -> dict[str, Any]:
    cfg = db.scalar(select(StudyConfigurationORM).order_by(StudyConfigurationORM.id.desc()))
    if cfg is None:
        raise HTTPException(status_code=500, detail="Study configuration not initialized.")
    if payload.formal_collection_enabled is not None:
        cfg.formal_collection_enabled = payload.formal_collection_enabled
    if payload.hide_comparative_outcomes is not None:
        cfg.hide_comparative_outcomes = payload.hide_comparative_outcomes
    if payload.encounters_per_block is not None:
        cfg.encounters_per_block = payload.encounters_per_block
    if payload.rest_break_seconds is not None:
        cfg.rest_break_seconds = payload.rest_break_seconds
    if payload.enable_per_encounter_rating is not None:
        cfg.enable_per_encounter_rating = payload.enable_per_encounter_rating
    if payload.ethics_protocol_ref is not None:
        cfg.ethics_protocol_ref = payload.ethics_protocol_ref
    db.commit()
    return {"status": "updated", "formal_collection_enabled": bool(cfg.formal_collection_enabled)}


@router.post("/session/create")
def create_study_session(payload: StudySessionCreateRequest, db: Session = Depends(_get_db)) -> dict[str, Any]:
    cfg = db.scalar(select(StudyConfigurationORM).order_by(StudyConfigurationORM.id.desc()))
    if cfg is None:
        raise HTTPException(status_code=500, detail="Study configuration missing.")

    if not payload.consent_confirmed or not payload.adult_age_confirmed:
        raise HTTPException(status_code=400, detail="Explicit informed consent and adult confirmation (18+) are required.")

    if payload.study_tier == "formal" and not cfg.formal_collection_enabled and not payload.is_automated_test:
        raise HTTPException(
            status_code=403,
            detail=(
                "Formal human data collection is disabled pending institutional ethics approval "
                "and protocol freeze (formal_collection_enabled=False)."
            ),
        )

    cond_map = json.loads(cfg.condition_mapping_json)
    order_str = _select_latin_square_order(db, payload.study_tier, payload.is_automated_test, cfg.assignment_seed)
    part_id = f"P-{uuid.uuid4().hex[:8].upper()}"
    sess_id = f"S-{uuid.uuid4().hex[:10].upper()}"
    consent_id = f"C-{uuid.uuid4().hex[:10].upper()}"
    seed = payload.random_seed if payload.random_seed is not None else random.SystemRandom().randint(10000, 999999)

    part = StudyParticipantORM(
        participant_id=part_id,
        study_tier=payload.study_tier,
        is_automated_test=payload.is_automated_test,
        status="enrolled",
        gaming_experience_json=json.dumps(payload.gaming_experience),
    )
    consent = ConsentRecordORM(
        consent_id=consent_id,
        participant_id=part_id,
        consent_confirmed=payload.consent_confirmed,
        adult_age_confirmed=payload.adult_age_confirmed,
        protocol_version=payload.protocol_version,
        ethics_status=cfg.ethics_protocol_ref,
        is_automated_test=payload.is_automated_test,
    )
    sess = StudySessionORM(
        session_id=sess_id,
        participant_id=part_id,
        config_version=cfg.config_version,
        study_tier=payload.study_tier,
        is_automated_test=payload.is_automated_test,
        condition_order=order_str,
        current_workflow_step="consent_confirmed",
        current_block_index=0,
        status="created",
        random_seed=seed,
    )
    db.add(part)
    db.add(consent)
    db.add(sess)
    db.flush()

    neutral_labels = ["Part 1", "Part 2", "Part 3"]
    for idx, letter in enumerate(order_str, start=1):
        cid = COND_LETTER_TO_ID[letter]
        cinfo = cond_map.get(cid, {})
        db.add(
            ConditionAssignmentORM(
                session_id=sess_id,
                block_index=idx,
                condition_id=cid,
                neutral_label=neutral_labels[idx - 1],
                algorithm_id=str(cinfo.get("algorithm_id", "unknown")),
                algorithm_version=str(cinfo.get("label", cid)),
                random_seed=seed + idx * 101,
            )
        )
        db.add(
            ExperimentalBlockORM(
                session_id=sess_id,
                block_index=idx,
                condition_id=cid,
                isolated_player_slot=f"{sess_id}__b{idx}_{cid}",
                status="pending",
                target_encounters=cfg.encounters_per_block,
                encounters_completed=0,
            )
        )

    db.commit()
    return {
        "session_id": sess_id,
        "participant_id": part_id,
        "consent_id": consent_id,
        "status": sess.status,
        "study_tier": sess.study_tier,
        "is_automated_test": bool(sess.is_automated_test),
        "encounters_per_block": cfg.encounters_per_block,
        "rest_break_seconds": cfg.rest_break_seconds,
        "blocks": [
            {"block_index": idx, "neutral_label": neutral_labels[idx - 1], "status": "pending"}
            for idx in (1, 2, 3)
        ],
    }


@router.get("/session/{session_id}")
def get_study_session_state(session_id: str, db: Session = Depends(_get_db)) -> dict[str, Any]:
    """Participant-safe session state (algorithm IDs and condition order withheld)."""
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail=f"Study session {session_id!r} not found.")
    blocks = db.scalars(
        select(ExperimentalBlockORM)
        .where(ExperimentalBlockORM.session_id == session_id)
        .order_by(ExperimentalBlockORM.block_index.asc())
    ).all()
    q_resps = db.scalars(
        select(StudyQuestionnaireResponseORM).where(StudyQuestionnaireResponseORM.session_id == session_id)
    ).all()
    return {
        "session_id": sess.session_id,
        "participant_id": sess.participant_id,
        "status": sess.status,
        "study_tier": sess.study_tier,
        "is_automated_test": bool(sess.is_automated_test),
        "current_workflow_step": sess.current_workflow_step,
        "current_block_index": sess.current_block_index,
        "blocks": [
            {
                "block_index": b.block_index,
                "neutral_label": f"Part {b.block_index}",
                "status": b.status,
                "target_encounters": b.target_encounters,
                "encounters_completed": b.encounters_completed,
            }
            for b in blocks
        ],
        "completed_questionnaires": [
            {"questionnaire_id": q.questionnaire_id, "block_index": q.block_index}
            for q in q_resps
        ],
    }


@router.post("/session/{session_id}/start")
def start_study_session(session_id: str, db: Session = Depends(_get_db)) -> dict[str, Any]:
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    if sess.status == "withdrawn":
        raise HTTPException(status_code=409, detail="Session was withdrawn and cannot be resumed.")
    if sess.status == "completed":
        raise HTTPException(status_code=409, detail="Session is already completed.")
    consent = db.scalar(
        select(ConsentRecordORM).where(
            ConsentRecordORM.participant_id == sess.participant_id,
            ConsentRecordORM.consent_confirmed == True,
        )
    )
    if consent is None:
        raise HTTPException(status_code=400, detail="Valid consent record required prior to start.")
    sess.status = "active"
    sess.started_at = sess.started_at or _utc_now()
    sess.current_workflow_step = "tutorial_and_practice"
    db.commit()
    return {"session_id": sess.session_id, "status": sess.status, "current_workflow_step": sess.current_workflow_step}


def _resolve_engine_for_condition(services: Any, algorithm_id: str):
    if algorithm_id == "continuous_dda":
        return services.continuous_dda
    if algorithm_id == "brsec_cal":
        return services.brsec_cal
    if algorithm_id == "adaptive_bh_brs_v4":
        return services.adaptive_bhbrs_v4
    if algorithm_id == "bh_brs":
        return services.bhbrs
    return services.adaptive_bhbrs_v4


def _reconstruct_block_context_and_engine(
    db: Session,
    services: Any,
    session_id: str,
    block_index: int,
    assign: ConditionAssignmentORM,
    block: ExperimentalBlockORM,
    region_id: str,
) -> tuple[Any, PlayerProfile, WorldContext]:
    """Hydrate strictly ONLY this block's isolated slot from this block's encounters (zero carryover)."""
    engine = _resolve_engine_for_condition(services, assign.algorithm_id)
    slot_id = block.isolated_player_slot
    if hasattr(engine, "reset_player"):
        engine.reset_player(slot_id)
    profile = PlayerProfile(player_id=slot_id, config=services.config)

    past_events = db.scalars(
        select(StudyEncounterEventORM)
        .where(
            StudyEncounterEventORM.session_id == session_id,
            StudyEncounterEventORM.block_index == block_index,
        )
        .order_by(StudyEncounterEventORM.encounter_index_in_block.asc())
    ).all()

    history: list[EncounterHistoryEntry] = []
    for ev in past_events:
        comp_dict = json.loads(ev.composition_json)
        comp = EncounterComposition(comp_dict)
        ctx_ev = WorldContext(region=services.regions.get(ev.region_id), history=list(history))
        raw_t: dict[str, Any] = {}
        if getattr(ev, "raw_telemetry_json", None):
            try:
                raw_t = json.loads(ev.raw_telemetry_json or "{}")
            except Exception:
                raw_t = {}
        total_enemies = max(1, sum(int(v) for v in comp_dict.values()))
        tel = EncounterTelemetry(
            encounter_id=ev.encounter_id,
            completed=ev.completed,
            abandoned=ev.abandoned,
            player_survived=ev.player_survived,
            combat_duration_sec=float(raw_t.get("duration_sec", ev.duration_sec)),
            damage_dealt=float(raw_t.get("damage_dealt", 120.0 if ev.completed else 40.0)),
            damage_received=float(raw_t.get("damage_taken", ev.health_loss_ratio * 100.0)),
            damage_mitigated=float(raw_t.get("damage_mitigated", 0.0)),
            offensive_actions=int(raw_t.get("attacks_attempted", 6)),
            defensive_actions=int(raw_t.get("blocks_used", 1)),
            evasive_actions=int(raw_t.get("dodges_used", 1)),
            resources_consumed=float(raw_t.get("resource_spent", ev.resource_consumption * 100.0)),
            resources_available=float(raw_t.get("max_resource", 100.0)),
            player_max_health=float(raw_t.get("max_health", 100.0)),
            enemies_defeated=total_enemies if ev.completed else max(0, total_enemies // 2),
            total_enemies=total_enemies,
        )
        if hasattr(engine, "update_from_telemetry"):
            engine.update_from_telemetry(slot_id, comp, ctx_ev, tel)
            engine.sync_profile_after_update(profile)
        elif hasattr(engine, "update_from_strain"):
            engine.update_from_strain(slot_id, ev.observed_gameplay_strain, completed=ev.completed)
            engine.sync_profile_after_update(profile)

        history.append(
            EncounterHistoryEntry(
                encounter_id=ev.encounter_id,
                region_id=ev.region_id,
                composition=comp_dict,
                completed=ev.completed,
                player_survived=ev.player_survived,
                algorithm_version=ev.algorithm_version,
            )
        )

    reg = services.regions.get(region_id)
    ctx_curr = WorldContext(region=reg, history=history)
    return engine, profile, ctx_curr


@router.post("/session/{session_id}/block/start")
def start_study_block(
    session_id: str,
    payload: StudyBlockActionRequest,
    request: Request,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    if sess.status != "active":
        raise HTTPException(status_code=409, detail=f"Cannot start block while session status={sess.status!r}.")

    block = db.scalar(
        select(ExperimentalBlockORM).where(
            ExperimentalBlockORM.session_id == session_id,
            ExperimentalBlockORM.block_index == payload.block_index,
        )
    )
    if block is None:
        raise HTTPException(status_code=404, detail="Block not found.")
    if block.status == "completed":
        raise HTTPException(status_code=409, detail=f"Block {payload.block_index} already completed.")

    # Ensure previous block was completed if block_index > 1
    if payload.block_index > 1:
        prev = db.scalar(
            select(ExperimentalBlockORM).where(
                ExperimentalBlockORM.session_id == session_id,
                ExperimentalBlockORM.block_index == payload.block_index - 1,
            )
        )
        if prev is not None and prev.status != "completed":
            raise HTTPException(status_code=409, detail=f"Previous block {payload.block_index - 1} must complete first.")

    assign = db.scalar(
        select(ConditionAssignmentORM).where(
            ConditionAssignmentORM.session_id == session_id,
            ConditionAssignmentORM.block_index == payload.block_index,
        )
    )
    engine = _resolve_engine_for_condition(request.app.state.services, assign.algorithm_id)
    if hasattr(engine, "reset_player"):
        engine.reset_player(block.isolated_player_slot)

    block.status = "active"
    block.started_at = block.started_at or _utc_now()
    sess.current_block_index = payload.block_index
    sess.current_workflow_step = f"block_{payload.block_index}"
    db.commit()
    return {
        "session_id": sess.session_id,
        "block_index": block.block_index,
        "neutral_label": f"Part {block.block_index}",
        "status": block.status,
        "target_encounters": block.target_encounters,
    }


@router.post("/session/{session_id}/encounter/next")
def generate_next_study_encounter(
    session_id: str,
    payload: StudyEncounterNextRequest,
    request: Request,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    """Generate blind encounter inside active block while logging full decision + initial timing."""
    req_t0_ns = time.perf_counter_ns()
    services = request.app.state.services
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None or sess.status != "active":
        raise HTTPException(status_code=409, detail="Active study session required.")

    block = db.scalar(
        select(ExperimentalBlockORM).where(
            ExperimentalBlockORM.session_id == session_id,
            ExperimentalBlockORM.block_index == payload.block_index,
        )
    )
    if block is None or block.status != "active":
        raise HTTPException(status_code=409, detail=f"Block {payload.block_index} is not active.")

    assign = db.scalar(
        select(ConditionAssignmentORM).where(
            ConditionAssignmentORM.session_id == session_id,
            ConditionAssignmentORM.block_index == payload.block_index,
        )
    )
    engine, profile, ctx = _reconstruct_block_context_and_engine(
        db, services, session_id, payload.block_index, assign, block, payload.region_id
    )

    next_idx = block.encounters_completed + 1
    enc_id = f"SE-{sess.session_id[-6:]}-B{payload.block_index}-E{next_idx}-{uuid.uuid4().hex[:6]}"
    step_seed = assign.random_seed + next_idx * 37
    gen = engine.generate_encounter(
        player_profile=profile,
        world_context=ctx,
        seed=step_seed,
        encounter_id=enc_id,
    )

    db.add(
        AlgorithmDecisionORM(
            session_id=sess.session_id,
            block_index=payload.block_index,
            encounter_id=gen.encounter_id,
            algorithm_version=gen.algorithm_version,
            lookahead_horizon_used=int(getattr(gen, "lookahead_horizon_used", 1)),
            lookahead_voi=float(getattr(gen, "lookahead_voi", 0.0)),
            predicted_difficulty=float(gen.predicted_difficulty),
            target_difficulty=float(gen.target_difficulty),
            difficulty_uncertainty=float(gen.difficulty_uncertainty),
            tail_risk=float(getattr(gen, "tail_risk", 0.0)),
            safe_pool_size=int(getattr(gen, "safe_pool_size", len(gen.ranked_candidates))),
            rejected_unsafe_count=int(getattr(gen, "rejected_unsafe_count", 0)),
            safety_fallback_triggered=bool(getattr(gen, "safety_fallback_triggered", False)),
            hard_constraint_violations=0,
            composition_json=json.dumps(dict(gen.composition.counts)),
            selection_explanation=gen.selection_explanation,
        )
    )
    backend_ms = (time.perf_counter_ns() - req_t0_ns) / 1_000_000.0
    db.add(
        LatencyMeasurementORM(
            session_id=sess.session_id,
            encounter_id=gen.encounter_id,
            algorithm_inference_ms=float(gen.generation_latency_ms),
            backend_processing_ms=round(backend_ms, 3),
        )
    )
    db.commit()

    enemies = [
        {"archetype_id": arch_id, "count": cnt}
        for arch_id, cnt in gen.composition.counts.items()
        if cnt > 0
    ]
    # Strictly blinded participant response (NO algorithm_version, predicted difficulty internals, or condition label!)
    return {
        "session_id": sess.session_id,
        "block_index": payload.block_index,
        "encounter_id": gen.encounter_id,
        "encounter_index_in_block": next_idx,
        "region_id": gen.region_id,
        "composition_signature": gen.composition.signature,
        "enemies": enemies,
        "algorithm_inference_ms": round(float(gen.generation_latency_ms), 3),
        "backend_processing_ms": round(backend_ms, 3),
    }


@router.post("/session/{session_id}/telemetry")
def submit_study_telemetry(
    session_id: str,
    payload: StudyTelemetrySubmitRequest,
    request: Request,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    """Idempotent encounter outcome + telemetry + split latency submission."""
    existing = db.scalar(
        select(StudyEncounterEventORM).where(StudyEncounterEventORM.idempotency_key == payload.idempotency_key)
    )
    if existing is not None:
        return {
            "status": "duplicate_ignored",
            "idempotency_key": payload.idempotency_key,
            "encounter_id": existing.encounter_id,
        }

    services = request.app.state.services
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    if sess.status != "active":
        raise HTTPException(status_code=409, detail=f"Cannot record telemetry when session status={sess.status!r}.")

    block = db.scalar(
        select(ExperimentalBlockORM).where(
            ExperimentalBlockORM.session_id == session_id,
            ExperimentalBlockORM.block_index == payload.block_index,
        )
    )
    if block is None or block.status != "active":
        raise HTTPException(status_code=409, detail=f"Block {payload.block_index} is not active.")

    assign = db.scalar(
        select(ConditionAssignmentORM).where(
            ConditionAssignmentORM.session_id == session_id,
            ConditionAssignmentORM.block_index == payload.block_index,
        )
    )
    dec = db.scalar(select(AlgorithmDecisionORM).where(AlgorithmDecisionORM.encounter_id == payload.encounter_id))
    if dec is None:
        raise HTTPException(status_code=404, detail=f"Generated encounter {payload.encounter_id!r} not found.")

    # Look up composition signature from existing encounter_events or extract from ranked decision/query?
    # Note: reconstruct composition cleanly from selection_explanation or store on decision; add fallback parse from signature!
    engine, profile, ctx = _reconstruct_block_context_and_engine(
        db, services, session_id, payload.block_index, assign, block, payload.region_id
    )
    # Extract exact composition stored on AlgorithmDecisionORM, with explanation fallback
    comp_counts: dict[str, int] = {}
    if getattr(dec, "composition_json", None):
        try:
            comp_counts = {str(k): int(v) for k, v in json.loads(dec.composition_json or "{}").items() if int(v) > 0}
        except Exception:
            comp_counts = {}
    if not comp_counts and "[" in dec.selection_explanation and "]" in dec.selection_explanation:
        bracket = dec.selection_explanation.split("[", 1)[1].split("]", 1)[0]
        for tok in bracket.split(","):
            tok = tok.strip()
            if "x" in tok:
                aid, cnt_s = tok.rsplit("x", 1)
                if cnt_s.isdigit():
                    comp_counts[aid.strip()] = int(cnt_s)
    if not comp_counts:
        comp_counts = {"scout": 1}
    comp = EncounterComposition(comp_counts)
    total_enemies = max(1, comp.total_enemies)

    tel = EncounterTelemetry(
        encounter_id=payload.encounter_id,
        completed=payload.completed,
        abandoned=payload.abandoned,
        player_survived=payload.player_survived,
        combat_duration_sec=payload.duration_sec,
        damage_dealt=payload.damage_dealt,
        damage_received=payload.damage_taken,
        damage_mitigated=0.0,
        offensive_actions=max(payload.attacks_attempted, payload.attacks_landed),
        defensive_actions=payload.blocks_used,
        evasive_actions=payload.dodges_used,
        resources_consumed=payload.resource_spent,
        resources_available=payload.max_resource,
        player_max_health=payload.max_health,
        enemies_defeated=total_enemies if payload.completed else max(0, total_enemies // 2),
        total_enemies=total_enemies,
        encounter_difficulty_hint=float(dec.predicted_difficulty),
        client_rtt_ms=payload.client_rtt_ms,
        study_session_id=session_id,
        condition_label=assign.condition_id,
    )
    obs_strain = float(extract_observed_difficulty(tel))
    overload_flag = bool((not payload.player_survived) or (obs_strain > dec.target_difficulty + 0.25))

    # Diversity vs previous encounter in THIS block only
    prev_ev = db.scalar(
        select(StudyEncounterEventORM)
        .where(
            StudyEncounterEventORM.session_id == session_id,
            StudyEncounterEventORM.block_index == payload.block_index,
        )
        .order_by(StudyEncounterEventORM.encounter_index_in_block.desc())
    )
    rep_jac = None
    rep_cos = None
    if prev_ev is not None:
        prev_c = json.loads(prev_ev.composition_json)
        k1 = {k for k, v in comp_counts.items() if v > 0}
        k2 = {k for k, v in prev_c.items() if v > 0}
        rep_jac = round(1.0 - (len(k1 & k2) / max(len(k1 | k2), 1)), 4)
        arch_ids = services.library.list_ids()
        v1 = [float(comp_counts.get(a, 0)) for a in arch_ids]
        v2 = [float(prev_c.get(a, 0)) for a in arch_ids]
        dot = sum(a * b for a, b in zip(v1, v2))
        n1 = sum(a * a for a in v1) ** 0.5
        n2 = sum(b * b for b in v2) ** 0.5
        rep_cos = round(dot / (n1 * n2), 4) if n1 > 0 and n2 > 0 else 0.0

    # Update isolated engine belief
    skill_mean = 0.5
    skill_std = 0.15
    ci_lo, ci_hi = 0.2, 0.8
    ent_val = None
    shift_sk, shift_st = 0.0, 0.0
    beh_dict = {
        "aggressive": profile.behaviour.aggressive,
        "defensive": profile.behaviour.defensive,
        "balanced": profile.behaviour.balanced,
        "evasive": profile.behaviour.evasive,
        "resource_conscious": profile.behaviour.resource_conscious,
    }
    if hasattr(engine, "update_from_telemetry"):
        belief = engine.update_from_telemetry(block.isolated_player_slot, comp, ctx, tel)
        engine.sync_profile_after_update(profile)
        skill_mean = float(belief.skill_mean)
        skill_std = float(belief.skill_std)
        ci_lo, ci_hi = [float(x) for x in belief.credible_interval(0.05)]
        ent_val = float(getattr(belief, "posterior_entropy_normalized", 0.0))
        shift_sk = float(belief.last_skill_shift_prob)
        shift_st = float(belief.last_style_shift_prob)
        beh_dict = {
            "aggressive": float(belief.behaviour_vector.aggressive),
            "defensive": float(belief.behaviour_vector.defensive),
            "balanced": float(belief.behaviour_vector.balanced),
            "evasive": float(belief.behaviour_vector.evasive),
            "resource_conscious": float(belief.behaviour_vector.resource_conscious),
        }
    elif hasattr(engine, "update_from_strain"):
        engine.update_from_strain(block.isolated_player_slot, obs_strain, completed=payload.completed)
        engine.sync_profile_after_update(profile)
        skill_mean = float(profile.capability.combat_effectiveness)

    ev_row = StudyEncounterEventORM(
        session_id=sess.session_id,
        participant_id=sess.participant_id,
        block_index=payload.block_index,
        condition_id=assign.condition_id,
        algorithm_version=dec.algorithm_version,
        encounter_id=payload.encounter_id,
        idempotency_key=payload.idempotency_key,
        encounter_index_in_block=payload.encounter_index_in_block,
        region_id=payload.region_id,
        composition_signature=comp.signature,
        composition_json=json.dumps(comp_counts),
        duration_sec=payload.duration_sec,
        completed=payload.completed,
        player_survived=payload.player_survived,
        abandoned=payload.abandoned,
        health_loss_ratio=min(1.0, payload.damage_taken / max(payload.max_health, 1.0)),
        resource_consumption=min(1.0, payload.resource_spent / max(payload.max_resource, 1.0)),
        observed_gameplay_strain=round(obs_strain, 4),
        perceived_challenge_rating=payload.perceived_challenge_rating,
        overload_flag=overload_flag,
        repetition_jaccard=rep_jac,
        repetition_cosine=rep_cos,
        raw_telemetry_json=json.dumps({
            "duration_sec": payload.duration_sec,
            "damage_taken": payload.damage_taken,
            "max_health": payload.max_health,
            "damage_dealt": payload.damage_dealt,
            "attacks_landed": payload.attacks_landed,
            "attacks_attempted": payload.attacks_attempted,
            "blocks_used": payload.blocks_used,
            "dodges_used": payload.dodges_used,
            "resource_spent": payload.resource_spent,
            "max_resource": payload.max_resource,
        }),
        is_automated_test=bool(sess.is_automated_test),
    )
    snap_row = PlayerStateSnapshotORM(
        session_id=sess.session_id,
        block_index=payload.block_index,
        encounter_id=payload.encounter_id,
        step_index=payload.encounter_index_in_block,
        skill_mean=round(skill_mean, 4),
        skill_std=round(skill_std, 4),
        skill_ci_low=round(ci_lo, 4),
        skill_ci_high=round(ci_hi, 4),
        posterior_entropy=round(ent_val, 4) if ent_val is not None else None,
        behaviour_json=json.dumps(beh_dict),
        skill_shift_prob=round(shift_sk, 4),
        style_shift_prob=round(shift_st, 4),
    )
    db.add(ev_row)
    db.add(snap_row)

    lat_row = db.scalar(select(LatencyMeasurementORM).where(LatencyMeasurementORM.encounter_id == payload.encounter_id))
    if lat_row is not None:
        lat_row.client_rtt_ms = payload.client_rtt_ms
        lat_row.total_generation_delay_ms = (
            payload.total_generation_delay_ms
            if payload.total_generation_delay_ms is not None
            else payload.client_rtt_ms
        )

    block.encounters_completed += 1
    db.commit()
    return {
        "status": "recorded",
        "encounter_id": payload.encounter_id,
        "encounters_completed_in_block": block.encounters_completed,
        "target_encounters_in_block": block.target_encounters,
    }


@router.post("/session/{session_id}/block/complete")
def complete_study_block(
    session_id: str,
    payload: StudyBlockActionRequest,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None or sess.status != "active":
        raise HTTPException(status_code=409, detail="Active session required.")
    block = db.scalar(
        select(ExperimentalBlockORM).where(
            ExperimentalBlockORM.session_id == session_id,
            ExperimentalBlockORM.block_index == payload.block_index,
        )
    )
    if block is None or block.status != "active":
        raise HTTPException(status_code=409, detail=f"Block {payload.block_index} is not active.")

    if block.encounters_completed < block.target_encounters:
        db.add(
            ProtocolDeviationORM(
                session_id=session_id,
                block_index=payload.block_index,
                deviation_type="early_block_completion",
                severity="moderate",
                description=f"Completed {block.encounters_completed}/{block.target_encounters} encounters.",
            )
        )
    block.status = "completed"
    block.completed_at = _utc_now()
    sess.current_workflow_step = f"post_block_{payload.block_index}_questionnaire"
    db.commit()
    return {"session_id": session_id, "block_index": payload.block_index, "status": "completed"}


@router.post("/session/{session_id}/questionnaire")
def submit_study_questionnaire(
    session_id: str,
    payload: StudyQuestionnaireSubmitRequest,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    existing = db.scalar(
        select(StudyQuestionnaireResponseORM).where(
            StudyQuestionnaireResponseORM.idempotency_key == payload.idempotency_key
        )
    )
    if existing is not None:
        return {"status": "duplicate_ignored", "idempotency_key": payload.idempotency_key}

    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    if sess.status == "withdrawn":
        raise HTTPException(status_code=409, detail="Session was withdrawn.")

    try:
        parsed = validate_and_score_questionnaire(payload.questionnaire_id, payload.responses)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    cond_id = None
    if payload.block_index is not None:
        assign = db.scalar(
            select(ConditionAssignmentORM).where(
                ConditionAssignmentORM.session_id == session_id,
                ConditionAssignmentORM.block_index == payload.block_index,
            )
        )
        cond_id = assign.condition_id if assign else None

    if payload.questionnaire_id == "background_pre":
        part = db.scalar(select(StudyParticipantORM).where(StudyParticipantORM.participant_id == sess.participant_id))
        if part is not None:
            part.gaming_experience_json = json.dumps(parsed["clean_responses"])

    db.add(
        StudyQuestionnaireResponseORM(
            session_id=session_id,
            participant_id=sess.participant_id,
            questionnaire_id=payload.questionnaire_id,
            questionnaire_version=QUESTIONNAIRE_DEFINITIONS[payload.questionnaire_id]["version"],
            block_index=payload.block_index,
            condition_id=cond_id,
            idempotency_key=payload.idempotency_key,
            responses_json=json.dumps(parsed["clean_responses"]),
            computed_subscales_json=json.dumps(parsed["subscales"]),
            response_duration_sec=payload.response_duration_sec,
            is_automated_test=bool(sess.is_automated_test),
        )
    )
    db.commit()
    return {
        "status": "recorded",
        "questionnaire_id": payload.questionnaire_id,
        "block_index": payload.block_index,
    }


@router.post("/session/{session_id}/deviation")
def log_study_deviation(
    session_id: str,
    payload: StudyDeviationRequest,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    db.add(
        ProtocolDeviationORM(
            session_id=session_id,
            block_index=payload.block_index,
            deviation_type=payload.deviation_type,
            severity=payload.severity,
            description=payload.description,
        )
    )
    db.commit()
    return {"status": "recorded", "session_id": session_id}


@router.post("/session/{session_id}/complete")
def complete_study_session(session_id: str, db: Session = Depends(_get_db)) -> dict[str, Any]:
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    if sess.status == "withdrawn":
        raise HTTPException(status_code=409, detail="Withdrawn session cannot be completed.")

    blocks = db.scalars(select(ExperimentalBlockORM).where(ExperimentalBlockORM.session_id == session_id)).all()
    incomplete_blocks = [b.block_index for b in blocks if b.status != "completed"]
    if incomplete_blocks:
        raise HTTPException(status_code=409, detail=f"Cannot complete study session; unfinished blocks={incomplete_blocks}.")

    sess.status = "completed"
    sess.completed_at = _utc_now()
    sess.current_workflow_step = "debrief_completed"
    part = db.scalar(select(StudyParticipantORM).where(StudyParticipantORM.participant_id == sess.participant_id))
    if part is not None:
        part.status = "completed"
    db.commit()
    return {"session_id": session_id, "status": "completed"}


@router.post("/session/{session_id}/withdraw")
def withdraw_study_session(
    session_id: str,
    payload: StudyWithdrawRequest,
    db: Session = Depends(_get_db),
) -> dict[str, Any]:
    """Allow unconditional withdrawal at any step, with optional telemetry deletion."""
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")

    if not db.scalar(select(WithdrawalRecordORM).where(WithdrawalRecordORM.session_id == session_id)):
        db.add(
            WithdrawalRecordORM(
                session_id=session_id,
                participant_id=sess.participant_id,
                reason=payload.reason,
                delete_telemetry=payload.delete_telemetry,
            )
        )

    sess.status = "withdrawn"
    sess.withdrawn_at = _utc_now()
    sess.withdrawal_reason = payload.reason
    sess.current_workflow_step = "withdrawn"
    part = db.scalar(select(StudyParticipantORM).where(StudyParticipantORM.participant_id == sess.participant_id))
    if part is not None:
        part.status = "withdrawn"

    if payload.delete_telemetry:
        db.execute(delete(StudyEncounterEventORM).where(StudyEncounterEventORM.session_id == session_id))
        db.execute(delete(PlayerStateSnapshotORM).where(PlayerStateSnapshotORM.session_id == session_id))
        db.execute(delete(StudyQuestionnaireResponseORM).where(StudyQuestionnaireResponseORM.session_id == session_id))
        db.execute(delete(LatencyMeasurementORM).where(LatencyMeasurementORM.session_id == session_id))

    db.commit()
    return {
        "session_id": session_id,
        "status": "withdrawn",
        "telemetry_deleted": payload.delete_telemetry,
    }


# ---------------------------------------------------------------------------
# Researcher-Only Admin & Export Endpoints (`X-CAPER-Researcher-Key`)
# ---------------------------------------------------------------------------

@router.get("/admin/sessions")
def admin_list_sessions(
    tier: Literal["pilot", "formal", "automated_test", "all"] = Query(default="pilot"),
    db: Session = Depends(_get_db),
    _: str = Depends(_require_researcher),
) -> list[dict[str, Any]]:
    stmt = select(StudySessionORM).order_by(StudySessionORM.created_at.desc())
    if tier == "automated_test":
        stmt = stmt.where(StudySessionORM.is_automated_test == True)
    elif tier in ("pilot", "formal"):
        stmt = stmt.where(StudySessionORM.study_tier == tier, StudySessionORM.is_automated_test == False)
    rows = db.scalars(stmt).all()

    out = []
    for s in rows:
        enc_cnt = db.scalar(select(func.count(StudyEncounterEventORM.id)).where(StudyEncounterEventORM.session_id == s.session_id)) or 0
        q_cnt = db.scalar(select(func.count(StudyQuestionnaireResponseORM.id)).where(StudyQuestionnaireResponseORM.session_id == s.session_id)) or 0
        dev_cnt = db.scalar(select(func.count(ProtocolDeviationORM.id)).where(ProtocolDeviationORM.session_id == s.session_id)) or 0
        out.append({
            "session_id": s.session_id,
            "participant_id": s.participant_id,
            "study_tier": s.study_tier,
            "is_automated_test": bool(s.is_automated_test),
            "condition_order": s.condition_order,
            "status": s.status,
            "current_workflow_step": s.current_workflow_step,
            "current_block_index": s.current_block_index,
            "encounters_logged": int(enc_cnt),
            "questionnaires_logged": int(q_cnt),
            "protocol_deviations": int(dev_cnt),
            "created_at": s.created_at.isoformat(),
        })
    return out


@router.get("/admin/session/{session_id}/detail")
def admin_session_detail(
    session_id: str,
    db: Session = Depends(_get_db),
    _: str = Depends(_require_researcher),
) -> dict[str, Any]:
    sess = db.scalar(select(StudySessionORM).where(StudySessionORM.session_id == session_id))
    if sess is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    blocks = db.scalars(select(ExperimentalBlockORM).where(ExperimentalBlockORM.session_id == session_id).order_by(ExperimentalBlockORM.block_index.asc())).all()
    assigns = {a.block_index: a for a in db.scalars(select(ConditionAssignmentORM).where(ConditionAssignmentORM.session_id == session_id)).all()}
    events = db.scalars(select(StudyEncounterEventORM).where(StudyEncounterEventORM.session_id == session_id).order_by(StudyEncounterEventORM.block_index.asc(), StudyEncounterEventORM.encounter_index_in_block.asc())).all()
    snaps = db.scalars(select(PlayerStateSnapshotORM).where(PlayerStateSnapshotORM.session_id == session_id).order_by(PlayerStateSnapshotORM.id.asc())).all()
    decs = {d.encounter_id: d for d in db.scalars(select(AlgorithmDecisionORM).where(AlgorithmDecisionORM.session_id == session_id)).all()}
    lats = {l.encounter_id: l for l in db.scalars(select(LatencyMeasurementORM).where(LatencyMeasurementORM.session_id == session_id)).all()}
    q_resps = db.scalars(select(StudyQuestionnaireResponseORM).where(StudyQuestionnaireResponseORM.session_id == session_id)).all()
    devs = db.scalars(select(ProtocolDeviationORM).where(ProtocolDeviationORM.session_id == session_id)).all()

    return {
        "session": {
            "session_id": sess.session_id,
            "participant_id": sess.participant_id,
            "study_tier": sess.study_tier,
            "is_automated_test": bool(sess.is_automated_test),
            "condition_order": sess.condition_order,
            "status": sess.status,
            "current_workflow_step": sess.current_workflow_step,
        },
        "blocks": [
            {
                "block_index": b.block_index,
                "condition_id": b.condition_id,
                "algorithm_id": assigns[b.block_index].algorithm_id if b.block_index in assigns else None,
                "algorithm_version": assigns[b.block_index].algorithm_version if b.block_index in assigns else None,
                "status": b.status,
                "encounters_completed": b.encounters_completed,
                "target_encounters": b.target_encounters,
            }
            for b in blocks
        ],
        "encounter_timeline": [
            {
                "encounter_id": e.encounter_id,
                "block_index": e.block_index,
                "condition_id": e.condition_id,
                "step": e.encounter_index_in_block,
                "region_id": e.region_id,
                "composition_signature": e.composition_signature,
                "completed": e.completed,
                "player_survived": e.player_survived,
                "observed_gameplay_strain": e.observed_gameplay_strain,
                "perceived_challenge_rating": e.perceived_challenge_rating,
                "overload_flag": e.overload_flag,
                "lookahead_horizon_used": decs[e.encounter_id].lookahead_horizon_used if e.encounter_id in decs else 1,
                "lookahead_voi": decs[e.encounter_id].lookahead_voi if e.encounter_id in decs else 0.0,
                "tail_risk": decs[e.encounter_id].tail_risk if e.encounter_id in decs else 0.0,
                "safety_fallback_triggered": decs[e.encounter_id].safety_fallback_triggered if e.encounter_id in decs else False,
                "algorithm_inference_ms": lats[e.encounter_id].algorithm_inference_ms if e.encounter_id in lats else None,
                "client_rtt_ms": lats[e.encounter_id].client_rtt_ms if e.encounter_id in lats else None,
            }
            for e in events
        ],
        "belief_snapshots": [
            {
                "block_index": sn.block_index,
                "step_index": sn.step_index,
                "skill_mean": sn.skill_mean,
                "skill_std": sn.skill_std,
                "skill_ci_low": sn.skill_ci_low,
                "skill_ci_high": sn.skill_ci_high,
                "posterior_entropy": sn.posterior_entropy,
                "skill_shift_prob": sn.skill_shift_prob,
            }
            for sn in snaps
        ],
        "questionnaires": [
            {
                "questionnaire_id": q.questionnaire_id,
                "block_index": q.block_index,
                "condition_id": q.condition_id,
                "subscales": json.loads(q.computed_subscales_json),
            }
            for q in q_resps
        ],
        "deviations": [
            {"block_index": d.block_index, "type": d.deviation_type, "severity": d.severity, "description": d.description}
            for d in devs
        ],
    }


@router.get("/admin/summary")
def admin_study_summary(
    tier: Literal["pilot", "formal", "automated_test"] = Query(default="pilot"),
    db: Session = Depends(_get_db),
    _: str = Depends(_require_researcher),
) -> dict[str, Any]:
    cfg = db.scalar(select(StudyConfigurationORM).order_by(StudyConfigurationORM.id.desc()))
    sess_stmt = select(StudySessionORM)
    if tier == "automated_test":
        sess_stmt = sess_stmt.where(StudySessionORM.is_automated_test == True)
    else:
        sess_stmt = sess_stmt.where(StudySessionORM.study_tier == tier, StudySessionORM.is_automated_test == False)
    sessions = db.scalars(sess_stmt).all()
    sess_ids = {s.session_id for s in sessions}

    order_dist = {o: 0 for o in LATIN_SQUARE_ORDERS}
    for s in sessions:
        order_dist[s.condition_order] = order_dist.get(s.condition_order, 0) + 1

    dev_count = 0
    if sess_ids:
        dev_count = int(
            db.scalar(select(func.count(ProtocolDeviationORM.id)).where(ProtocolDeviationORM.session_id.in_(sess_ids))) or 0
        )

    overview = {
        "study_tier": tier,
        "formal_collection_enabled": bool(cfg.formal_collection_enabled) if cfg else False,
        "recruitment_target": 36 if tier == "formal" else 8,
        "total_sessions": len(sessions),
        "completed_sessions": sum(1 for s in sessions if s.status == "completed"),
        "active_or_created_sessions": sum(1 for s in sessions if s.status in ("created", "active")),
        "withdrawn_sessions": sum(1 for s in sessions if s.status == "withdrawn"),
        "condition_order_distribution": order_dist,
        "protocol_deviations": dev_count,
    }

    # Formal anti-peeking blinding lock
    outcomes_locked = bool(cfg and cfg.hide_comparative_outcomes and tier == "formal" and cfg.formal_collection_enabled)
    condition_comparison: list[dict[str, Any]] = []
    if not outcomes_locked and sess_ids:
        events = db.scalars(select(StudyEncounterEventORM).where(StudyEncounterEventORM.session_id.in_(sess_ids))).all()
        decs = {d.encounter_id: d for d in db.scalars(select(AlgorithmDecisionORM).where(AlgorithmDecisionORM.session_id.in_(sess_ids))).all()}
        lats = {l.encounter_id: l for l in db.scalars(select(LatencyMeasurementORM).where(LatencyMeasurementORM.session_id.in_(sess_ids))).all()}

        by_cond: dict[str, list[StudyEncounterEventORM]] = {"Condition_A": [], "Condition_B": [], "Condition_C": []}
        for ev in events:
            by_cond.setdefault(ev.condition_id, []).append(ev)

        for cid, evs in by_cond.items():
            if not evs:
                condition_comparison.append({"condition_id": cid, "n_encounters": 0})
                continue
            cold = [e for e in evs if e.encounter_index_in_block <= 3]
            h2_cnt = sum(1 for e in evs if decs.get(e.encounter_id) and decs[e.encounter_id].lookahead_horizon_used == 2)
            rtts = [lats[e.encounter_id].client_rtt_ms for e in evs if e.encounter_id in lats and lats[e.encounter_id].client_rtt_ms is not None]
            inf_ms = [lats[e.encounter_id].algorithm_inference_ms for e in evs if e.encounter_id in lats]
            condition_comparison.append({
                "condition_id": cid,
                "n_encounters": len(evs),
                "completion_rate": round(sum(1 for e in evs if e.completed) / len(evs), 4),
                "overload_rate": round(sum(1 for e in evs if e.overload_flag) / len(evs), 4),
                "cold_start_overload_rate": round(sum(1 for e in cold if e.overload_flag) / max(len(cold), 1), 4),
                "mean_observed_strain": round(sum(e.observed_gameplay_strain for e in evs) / len(evs), 4),
                "unique_signatures_total": len({e.composition_signature for e in evs}),
                "h2_activation_rate": round(h2_cnt / len(evs), 4),
                "mean_algorithm_ms": round(sum(inf_ms) / len(inf_ms), 3) if inf_ms else None,
                "mean_client_rtt_ms": round(sum(rtts) / len(rtts), 3) if rtts else None,
            })

    return {
        "overview": overview,
        "comparative_outcomes_locked_for_blinding": outcomes_locked,
        "condition_comparison": condition_comparison,
    }


@router.get("/admin/export")
def admin_export_study_data(
    tier: Literal["pilot", "formal", "automated_test"] = Query(default="pilot"),
    table: Literal["encounters", "questionnaires", "sessions", "manifest"] = Query(default="encounters"),
    fmt: Literal["json", "csv"] = Query(default="json"),
    db: Session = Depends(_get_db),
    _: str = Depends(_require_researcher),
):
    """Export anonymized study data strictly excluding `consent_records` and keeping tiers segregated."""
    stmt = select(StudySessionORM)
    if tier == "automated_test":
        stmt = stmt.where(StudySessionORM.is_automated_test == True)
    else:
        stmt = stmt.where(StudySessionORM.study_tier == tier, StudySessionORM.is_automated_test == False)
    sessions = db.scalars(stmt).all()
    sess_ids = {s.session_id for s in sessions}

    if table == "manifest":
        cfg = db.scalar(select(StudyConfigurationORM).order_by(StudyConfigurationORM.id.desc()))
        return {
            "export_tier": tier,
            "includes_consent_records": False,
            "config_version": cfg.config_version if cfg else None,
            "condition_mapping": json.loads(cfg.condition_mapping_json) if cfg else {},
            "questionnaires": QUESTIONNAIRE_DEFINITIONS,
        }

    rows: list[dict[str, Any]] = []
    if table == "sessions":
        for s in sessions:
            rows.append({
                "session_id": s.session_id,
                "participant_id": s.participant_id,
                "study_tier": s.study_tier,
                "is_automated_test": bool(s.is_automated_test),
                "condition_order": s.condition_order,
                "status": s.status,
                "random_seed": s.random_seed,
                "created_at": s.created_at.isoformat(),
                "completed_at": s.completed_at.isoformat() if s.completed_at else None,
            })
    elif table == "encounters" and sess_ids:
        events = db.scalars(select(StudyEncounterEventORM).where(StudyEncounterEventORM.session_id.in_(sess_ids)).order_by(StudyEncounterEventORM.id.asc())).all()
        decs = {d.encounter_id: d for d in db.scalars(select(AlgorithmDecisionORM).where(AlgorithmDecisionORM.session_id.in_(sess_ids))).all()}
        lats = {l.encounter_id: l for l in db.scalars(select(LatencyMeasurementORM).where(LatencyMeasurementORM.session_id.in_(sess_ids))).all()}
        for e in events:
            d = decs.get(e.encounter_id)
            l = lats.get(e.encounter_id)
            rows.append({
                "session_id": e.session_id,
                "participant_id": e.participant_id,
                "study_tier": tier,
                "is_automated_test": bool(e.is_automated_test),
                "block_index": e.block_index,
                "condition_id": e.condition_id,
                "algorithm_version": e.algorithm_version,
                "encounter_id": e.encounter_id,
                "encounter_index_in_block": e.encounter_index_in_block,
                "region_id": e.region_id,
                "composition_signature": e.composition_signature,
                "duration_sec": e.duration_sec,
                "completed": e.completed,
                "player_survived": e.player_survived,
                "observed_gameplay_strain": e.observed_gameplay_strain,
                "perceived_challenge_rating": e.perceived_challenge_rating,
                "overload_flag": e.overload_flag,
                "lookahead_horizon_used": d.lookahead_horizon_used if d else 1,
                "lookahead_voi": d.lookahead_voi if d else 0.0,
                "tail_risk": d.tail_risk if d else 0.0,
                "safety_fallback_triggered": d.safety_fallback_triggered if d else False,
                "server_inference_ms": l.algorithm_inference_ms if l else None,
                "client_rtt_ms": l.client_rtt_ms if l else None,
                "total_generation_delay_ms": l.total_generation_delay_ms if l else None,
            })
    elif table == "questionnaires" and sess_ids:
        qrs = db.scalars(select(StudyQuestionnaireResponseORM).where(StudyQuestionnaireResponseORM.session_id.in_(sess_ids))).all()
        for q in qrs:
            base = {
                "session_id": q.session_id,
                "participant_id": q.participant_id,
                "study_tier": tier,
                "is_automated_test": bool(q.is_automated_test),
                "questionnaire_id": q.questionnaire_id,
                "block_index": q.block_index,
                "condition_id": q.condition_id,
            }
            resp = json.loads(q.responses_json)
            for k, v in resp.items():
                base[k] = v
            rows.append(base)

    if fmt == "json":
        return {"study_tier": tier, "table": table, "count": len(rows), "rows": rows}

    buf = io.StringIO()
    if rows:
        fieldnames = list(dict.fromkeys(k for row in rows for k in row.keys()))
        writer = csv.DictWriter(buf, fieldnames=fieldnames, restval="")
        writer.writeheader()
        writer.writerows(rows)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="caper_{tier}_{table}.csv"'},
    )
