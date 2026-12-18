"""Human playtest study block rating and telemetry aggregation endpoints."""

from __future__ import annotations

import json
import numpy as np
from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.database import EncounterORM, PlaytestRatingORM
from api.schemas import (
    PlaytestConditionSummary,
    PlaytestRatingSubmitRequest,
    PlaytestStudySummaryResponse,
)
from api.state import AppServices

router = APIRouter(prefix="/api/playtest", tags=["playtest"])


def _get_services(request: Request) -> AppServices:
    return request.app.state.services


def _get_db(services: AppServices = Depends(_get_services)):
    db = services.session_factory()
    try:
        yield db
    finally:
        db.close()


@router.post("/submit")
def submit_playtest_rating(
    req: PlaytestRatingSubmitRequest,
    db: Session = Depends(_get_db),
) -> dict[str, object]:
    """Persist post-block human psychometric rating linked to SQLite encounter telemetry."""
    stmt = select(EncounterORM).where(EncounterORM.player_id == req.participant_id)
    player_encounters = db.scalars(stmt).all()

    matched_rows = []
    rtts = []
    fallbacks = []
    for row in player_encounters:
        diag = {}
        if getattr(row, "diagnostics_json", None):
            try:
                diag = json.loads(row.diagnostics_json or "{}")
            except Exception:
                diag = {}
        row_sess = diag.get("study_session_id")
        row_cond = diag.get("condition_label")
        # Match by session_id+condition if stamped, or fallback to player's algorithm_version
        cond_match = (row_cond == req.condition_label) or (req.algorithm_version in row.algorithm_version)
        sess_match = (row_sess == req.session_id) if row_sess is not None else True
        if cond_match and sess_match:
            matched_rows.append(row)
            if diag.get("client_rtt_ms") is not None:
                rtts.append(float(diag["client_rtt_ms"]))
            fallbacks.append(1.0 if diag.get("safety_fallback_triggered") else 0.0)

    enc_count = len(matched_rows)
    completed_vals = [1.0 if r.completed else 0.0 for r in matched_rows if r.completed is not None]
    comp_rate = round(float(np.mean(completed_vals)), 4) if completed_vals else None
    srv_lat = round(float(np.mean([r.generation_latency_ms for r in matched_rows])), 3) if matched_rows else None
    cli_rtt = round(float(np.mean(rtts)), 3) if rtts else None
    fb_rate = round(float(np.mean(fallbacks)), 4) if fallbacks else None

    orm = PlaytestRatingORM(
        participant_id=req.participant_id,
        session_id=req.session_id,
        condition_label=req.condition_label,
        algorithm_version=req.algorithm_version,
        block_order=req.block_order,
        perceived_challenge_fit=req.perceived_challenge_fit,
        perceived_flow=req.perceived_flow,
        perceived_variety=req.perceived_variety,
        perceived_fairness=req.perceived_fairness,
        notes=req.notes,
        encounter_count=enc_count,
        completion_rate=comp_rate,
        server_latency_mean_ms=srv_lat,
        client_rtt_mean_ms=cli_rtt,
        fallback_rate=fb_rate,
    )
    db.add(orm)
    db.commit()
    db.refresh(orm)
    return {
        "recorded": True,
        "id": orm.id,
        "participant_id": orm.participant_id,
        "condition_label": orm.condition_label,
        "matched_encounters": enc_count,
        "client_rtt_mean_ms": cli_rtt,
        "server_latency_mean_ms": srv_lat,
    }


@router.get("/summary", response_model=PlaytestStudySummaryResponse)
def get_playtest_summary(db: Session = Depends(_get_db)) -> PlaytestStudySummaryResponse:
    """Return real human playtest aggregations grouped by study condition."""
    rows = db.scalars(select(PlaytestRatingORM).order_by(PlaytestRatingORM.created_at.desc())).all()
    if not rows:
        return PlaytestStudySummaryResponse(
            has_data=False,
            total_submissions=0,
            unique_participants=0,
            conditions=[],
            recent_submissions=[],
        )

    by_cond: dict[str, list[PlaytestRatingORM]] = {}
    for r in rows:
        by_cond.setdefault(r.condition_label, []).append(r)

    cond_summaries = []
    for cond, items in sorted(by_cond.items()):
        comp_vals = [i.completion_rate for i in items if i.completion_rate is not None]
        srv_vals = [i.server_latency_mean_ms for i in items if i.server_latency_mean_ms is not None]
        rtt_vals = [i.client_rtt_mean_ms for i in items if i.client_rtt_mean_ms is not None]
        cond_summaries.append(
            PlaytestConditionSummary(
                condition_label=cond,
                n_blocks=len(items),
                n_unique_participants=len({i.participant_id for i in items}),
                mean_challenge_fit=round(float(np.mean([i.perceived_challenge_fit for i in items])), 2),
                mean_flow=round(float(np.mean([i.perceived_flow for i in items])), 2),
                mean_variety=round(float(np.mean([i.perceived_variety for i in items])), 2),
                mean_fairness=round(float(np.mean([i.perceived_fairness for i in items])), 2),
                total_logged_encounters=int(sum(i.encounter_count for i in items)),
                mean_completion_rate=round(float(np.mean(comp_vals)), 4) if comp_vals else None,
                mean_server_latency_ms=round(float(np.mean(srv_vals)), 3) if srv_vals else None,
                mean_client_rtt_ms=round(float(np.mean(rtt_vals)), 3) if rtt_vals else None,
            )
        )

    recent = [
        {
            "id": r.id,
            "participant_id": r.participant_id,
            "session_id": r.session_id,
            "condition_label": r.condition_label,
            "algorithm_version": r.algorithm_version,
            "block_order": r.block_order,
            "perceived_challenge_fit": r.perceived_challenge_fit,
            "perceived_flow": r.perceived_flow,
            "perceived_variety": r.perceived_variety,
            "perceived_fairness": r.perceived_fairness,
            "encounter_count": r.encounter_count,
            "client_rtt_mean_ms": r.client_rtt_mean_ms,
            "server_latency_mean_ms": r.server_latency_mean_ms,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows[:25]
    ]
    return PlaytestStudySummaryResponse(
        has_data=True,
        total_submissions=len(rows),
        unique_participants=len({r.participant_id for r in rows}),
        conditions=cond_summaries,
        recent_submissions=recent,
    )
