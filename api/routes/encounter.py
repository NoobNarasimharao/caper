"""Encounter generation, completion, and history endpoints."""

from __future__ import annotations

from datetime import datetime, timezone
import json

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.behaviour import BehaviourVector
from algorithm.player_model.capability import CapabilityVector
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
import numpy as np
from api.database import EncounterORM
from api.schemas import (
    CandidateCandidateSummary,
    EncounterCompleteRequest,
    EncounterCompleteResponse,
    EncounterGenerateRequest,
    EncounterGenerateResponse,
    EncounterHistoryItem,
    EnemySpawnItem,
    RejectedCandidateSummary,
)
from api.state import AppServices

router = APIRouter(prefix="/api/encounter", tags=["encounter"])


def _get_services(request: Request) -> AppServices:
    return request.app.state.services


def _get_db(services: AppServices = Depends(_get_services)):
    db = services.session_factory()
    try:
        yield db
    finally:
        db.close()


@router.post("/generate", response_model=EncounterGenerateResponse)
def generate_encounter(
    req: EncounterGenerateRequest,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> EncounterGenerateResponse:
    # Auto-register if player doesn't exist yet so Unity/simulation clients remain resilient.
    profile = services.get_or_create_player(db, req.player_id, create_if_missing=True)

    # Validate region and optional spawn zone / faction override.
    try:
        region = services.regions.get(req.world_context.region_id)
    except KeyError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if req.history_override is not None:
        history = [
            EncounterHistoryEntry(
                encounter_id=h.encounter_id,
                region_id=h.region_id,
                composition=dict(h.composition),
                predicted_difficulty=h.predicted_difficulty,
                completed=h.completed,
                player_survived=h.player_survived,
            )
            for h in req.history_override
        ]
    else:
        history = services.load_player_history(db, req.player_id)

    try:
        factions_override = (
            tuple(req.world_context.active_factions_override)
            if req.world_context.active_factions_override is not None
            else None
        )
        world_ctx = WorldContext(
            region=region,
            history=history,
            spawn_zone_id=req.world_context.spawn_zone_id,
            active_factions_override=factions_override,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # Optional ephemeral overrides & versioned algorithm routing.
    if req.algorithm == "ccmor":
        if req.capability_override is not None:
            c = req.capability_override
            profile.capability_model._values = [
                c.combat_effectiveness,
                c.aggression_tendency,
                c.defensive_tendency,
                c.resource_management,
            ]
        if req.behaviour_override is not None:
            b = req.behaviour_override
            profile.behaviour_model._values = [
                b.aggressive,
                b.defensive,
                b.balanced,
                b.evasive,
                b.resource_conscious,
            ]
        generated = services.caper.generate_encounter(
            player_profile=profile,
            world_context=world_ctx,
            seed=req.seed,
            include_invalid_probes=req.include_invalid_probes,
        )
    elif req.algorithm == "brsec":
        belief = services.hydrate_brsec_belief(profile)
        if req.capability_override is not None:
            c = req.capability_override
            idx = int(np.argmin(np.abs(belief.grid_c - c.combat_effectiveness)))
            belief.p_skill = np.zeros_like(belief.grid_c)
            belief.p_skill[idx] = 1.0
        if req.behaviour_override is not None:
            b = req.behaviour_override
            tot = max(b.aggressive + b.defensive + b.evasive, 1e-6)
            belief.alpha_b = np.array([b.aggressive / tot, b.defensive / tot, b.evasive / tot]) * 30.0
        generated = services.brsec.generate_encounter(
            player_profile=profile,
            world_context=world_ctx,
            seed=req.seed,
            include_invalid_probes=req.include_invalid_probes,
        )
    elif req.algorithm == "continuous_dda":
        generated = services.continuous_dda.generate_encounter(
            player_profile=profile,
            world_context=world_ctx,
            seed=req.seed,
        )
    else:
        v3_engine = services.brsec_cal if req.algorithm == "brsec_cal" else services.bhbrs
        belief3 = services.hydrate_v3_belief(profile, engine=v3_engine)
        if req.capability_override is not None:
            belief3.point_skill_override = float(req.capability_override.combat_effectiveness)
        if req.behaviour_override is not None:
            b = req.behaviour_override
            tot = max(b.aggressive + b.defensive + b.evasive, 1e-6)
            belief3.style_hyps[0].alpha_b = np.array([b.aggressive / tot, b.defensive / tot, b.evasive / tot]) * 30.0
        generated = v3_engine.generate_encounter(
            player_profile=profile,
            world_context=world_ctx,
            seed=req.seed,
            include_invalid_probes=req.include_invalid_probes,
        )

    ranked_summaries = [
        CandidateCandidateSummary(
            signature=ev.composition.signature,
            composition=dict(ev.composition.counts),
            total_enemies=ev.composition.total_enemies,
            qd=ev.qd,
            qb=ev.qb,
            qn=ev.qn,
            qc=ev.qc,
            predicted_difficulty=ev.predicted_difficulty,
            difficulty_uncertainty=ev.difficulty_uncertainty,
            total_score=ev.total_score,
        )
        for ev in generated.ranked_candidates
    ]
    rejected_summaries = [
        RejectedCandidateSummary(
            signature=rej.composition.signature,
            composition=dict(rej.composition.counts),
            reasons=list(rej.reasons),
        )
        for rej in generated.rejected_candidates
    ]
    confidence_summary = {
        "capability_mean": generated.capability_confidence_mean,
        "behaviour_mean": generated.behaviour_confidence_mean,
        "overall": 0.5 * (generated.capability_confidence_mean + generated.behaviour_confidence_mean),
    }

    diag_payload = {
        "tail_risk": float(getattr(generated, "tail_risk", 0.0)),
        "safe_pool_size": int(getattr(generated, "safe_pool_size", 0)),
        "rejected_unsafe_count": int(getattr(generated, "rejected_unsafe_count", 0)),
        "safety_fallback_triggered": bool(getattr(generated, "safety_fallback_triggered", False)),
        "lookahead_voi": float(getattr(generated, "lookahead_voi", 0.0)),
        "skill_shift_prob": float(getattr(generated, "skill_shift_prob", 0.0)),
        "style_shift_prob": float(getattr(generated, "style_shift_prob", 0.0)),
    }

    orm_row = EncounterORM(
        encounter_id=generated.encounter_id,
        player_id=req.player_id,
        region_id=generated.region_id,
        spawn_zone_id=generated.spawn_zone_id,
        composition_json=json.dumps(generated.composition.counts),
        composition_signature=generated.composition.signature,
        total_enemies=generated.composition.total_enemies,
        predicted_difficulty=generated.predicted_difficulty,
        baseline_difficulty=generated.baseline_difficulty,
        target_difficulty=generated.target_difficulty,
        difficulty_uncertainty=generated.difficulty_uncertainty,
        difficulty_suitability=generated.difficulty_suitability,
        behavioural_suitability=generated.behavioural_suitability,
        novelty_score=generated.novelty_score,
        context_score=generated.context_score,
        total_score=generated.total_score,
        weights_json=json.dumps(generated.weights_used.as_dict()),
        confidence_json=json.dumps(confidence_summary),
        selection_explanation=generated.selection_explanation,
        ranked_candidates_json=json.dumps([c.model_dump() for c in ranked_summaries]),
        rejected_candidates_json=json.dumps([r.model_dump() for r in rejected_summaries]),
        generation_latency_ms=generated.generation_latency_ms,
        algorithm_version=generated.algorithm_version,
        diagnostics_json=json.dumps(diag_payload),
    )
    db.add(orm_row)
    db.commit()

    enemies = []
    for arch_id, count in generated.composition.counts.items():
        arch = services.library.get(arch_id)
        enemies.append(
            EnemySpawnItem(
                archetype_id=arch.archetype_id,
                count=count,
                unity_prefab=arch.unity_prefab,
                combat_role=arch.combat_role,
                max_health=arch.max_health,
                attack_damage=arch.attack_damage,
                movement_speed=arch.movement_speed,
            )
        )

    return EncounterGenerateResponse(
        encounter_id=generated.encounter_id,
        player_id=req.player_id,
        region_id=generated.region_id,
        spawn_zone_id=generated.spawn_zone_id,
        composition=dict(generated.composition.counts),
        composition_signature=generated.composition.signature,
        enemies=enemies,
        predicted_difficulty=generated.predicted_difficulty,
        baseline_difficulty=generated.baseline_difficulty,
        target_difficulty=generated.target_difficulty,
        difficulty_uncertainty=generated.difficulty_uncertainty,
        difficulty_suitability=generated.difficulty_suitability,
        behavioural_suitability=generated.behavioural_suitability,
        novelty_score=generated.novelty_score,
        context_validity=True,
        context_score=generated.context_score,
        total_score=generated.total_score,
        weights_used=generated.weights_used.as_dict(),
        confidence_summary=confidence_summary,
        selection_explanation=generated.selection_explanation,
        ranked_candidates=ranked_summaries,
        rejected_candidates=rejected_summaries,
        generation_latency_ms=generated.generation_latency_ms,
        algorithm_version=generated.algorithm_version,
        tail_risk=diag_payload["tail_risk"],
        safe_pool_size=diag_payload["safe_pool_size"],
        rejected_unsafe_count=diag_payload["rejected_unsafe_count"],
        safety_fallback_triggered=diag_payload["safety_fallback_triggered"],
        lookahead_voi=diag_payload["lookahead_voi"],
        skill_shift_prob=diag_payload["skill_shift_prob"],
        style_shift_prob=diag_payload["style_shift_prob"],
    )


@router.post("/complete", response_model=EncounterCompleteResponse)
def complete_encounter(
    req: EncounterCompleteRequest,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> EncounterCompleteResponse:
    profile = services.get_or_create_player(db, req.player_id, create_if_missing=True)
    enc_row = db.get(EncounterORM, req.telemetry.encounter_id)
    if enc_row is None:
        raise HTTPException(
            status_code=404,
            detail=f"Encounter {req.telemetry.encounter_id!r} not found.",
        )
    if enc_row.player_id != req.player_id:
        raise HTTPException(
            status_code=400,
            detail="Encounter belongs to a different player_id.",
        )

    enc_row.completed = req.telemetry.completed
    enc_row.player_survived = req.telemetry.player_survived
    enc_row.telemetry_json = req.telemetry.model_dump_json()
    enc_row.completed_at = datetime.now(timezone.utc)
    if req.telemetry.client_rtt_ms is not None or req.telemetry.study_session_id is not None or req.telemetry.condition_label is not None:
        diag = {}
        if getattr(enc_row, "diagnostics_json", None):
            try:
                diag = json.loads(enc_row.diagnostics_json or "{}")
            except Exception:
                diag = {}
        if req.telemetry.client_rtt_ms is not None:
            diag["client_rtt_ms"] = float(req.telemetry.client_rtt_ms)
        if req.telemetry.study_session_id is not None:
            diag["study_session_id"] = req.telemetry.study_session_id
        if req.telemetry.condition_label is not None:
            diag["condition_label"] = req.telemetry.condition_label
        enc_row.diagnostics_json = json.dumps(diag)
    db.commit()

    if enc_row.algorithm_version in (services.bhbrs.algorithm_version, services.brsec_cal.algorithm_version):
        v3_engine = (
            services.brsec_cal
            if enc_row.algorithm_version == services.brsec_cal.algorithm_version
            else services.bhbrs
        )
        services.hydrate_v3_belief(profile, engine=v3_engine)
        comp = EncounterComposition(json.loads(enc_row.composition_json))
        region = services.regions.get(enc_row.region_id)
        world_ctx = WorldContext(region=region)
        profile.stats.total_encounters += 1
        if req.telemetry.abandoned:
            profile.stats.abandoned_encounters += 1
        elif req.telemetry.completed and req.telemetry.player_survived:
            profile.stats.completed_encounters += 1
        else:
            profile.stats.failed_encounters += 1
        v3_engine.update_from_telemetry(
            player_id=req.player_id,
            composition=comp,
            world_context=world_ctx,
            telemetry=req.telemetry,
        )
        services.persist_v3_belief(profile, engine=v3_engine)
    elif enc_row.algorithm_version == services.brsec.algorithm_version:
        services.hydrate_brsec_belief(profile)
        comp = EncounterComposition(json.loads(enc_row.composition_json))
        region = services.regions.get(enc_row.region_id)
        world_ctx = WorldContext(region=region)
        profile.stats.total_encounters += 1
        if req.telemetry.abandoned:
            profile.stats.abandoned_encounters += 1
        elif req.telemetry.completed and req.telemetry.player_survived:
            profile.stats.completed_encounters += 1
        else:
            profile.stats.failed_encounters += 1
        services.brsec.update_from_telemetry(
            player_id=req.player_id,
            composition=comp,
            world_context=world_ctx,
            telemetry=req.telemetry,
        )
        services.persist_brsec_belief(profile)
    elif enc_row.algorithm_version == services.continuous_dda.algorithm_version:
        profile.update(req.telemetry)
        comp = EncounterComposition(json.loads(enc_row.composition_json))
        region = services.regions.get(enc_row.region_id)
        world_ctx = WorldContext(region=region)
        dummy_gen = services.continuous_dda.generate_encounter(profile, world_ctx)
        services.continuous_dda.observe_outcome(dummy_gen, type("_O", (), {"telemetry": req.telemetry})(), profile, world_ctx)
    else:
        profile.update(req.telemetry)
    services.save_player(db, profile)

    return EncounterCompleteResponse(
        encounter_id=req.telemetry.encounter_id,
        player_id=req.player_id,
        recorded=True,
        updated_profile=services.profile_to_response(profile),
    )


@router.get("/history/{player_id}", response_model=list[EncounterHistoryItem])
def get_encounter_history(
    player_id: str,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> list[EncounterHistoryItem]:
    stmt = (
        select(EncounterORM)
        .where(EncounterORM.player_id == player_id)
        .order_by(EncounterORM.created_at.desc())
    )
    rows = db.scalars(stmt).all()
    return [services.encounter_orm_to_history_item(r) for r in rows]


@router.get("/recent", response_model=list[EncounterHistoryItem])
def get_recent_encounters(
    limit: int = 50,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> list[EncounterHistoryItem]:
    safe_limit = max(1, min(200, limit))
    stmt = select(EncounterORM).order_by(EncounterORM.created_at.desc()).limit(safe_limit)
    rows = db.scalars(stmt).all()
    return [services.encounter_orm_to_history_item(r) for r in rows]
