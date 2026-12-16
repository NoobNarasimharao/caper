"""Player registration, telemetry ingestion, and profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.database import PlayerORM
from api.schemas import PlayerProfileResponse, PlayerRegisterRequest, TelemetrySubmitRequest
from api.state import AppServices

router = APIRouter(prefix="/api", tags=["player"])


def _get_services(request: Request) -> AppServices:
    return request.app.state.services


def _get_db(services: AppServices = Depends(_get_services)):
    db = services.session_factory()
    try:
        yield db
    finally:
        db.close()


@router.post("/player/register", response_model=PlayerProfileResponse)
def register_player(
    req: PlayerRegisterRequest,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> PlayerProfileResponse:
    profile = services.get_or_create_player(db, req.player_id, create_if_missing=True)
    return services.profile_to_response(profile)


@router.post("/player/telemetry", response_model=PlayerProfileResponse)
def submit_player_telemetry(
    req: TelemetrySubmitRequest,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> PlayerProfileResponse:
    profile = services.get_or_create_player(db, req.player_id, create_if_missing=True)
    belief_v2 = services.hydrate_brsec_belief(profile)
    belief_v2.update_playstyle(req.telemetry)
    belief_v3 = services.hydrate_v3_belief(profile, engine=services.bhbrs)
    belief_v3.update_playstyle(req.telemetry)
    profile.update(req.telemetry)
    services.persist_brsec_belief(profile)
    services.persist_v3_belief(profile, engine=services.bhbrs)
    services.save_player(db, profile)
    return services.profile_to_response(profile)


@router.get("/player/{player_id}/profile", response_model=PlayerProfileResponse)
def get_player_profile(
    player_id: str,
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> PlayerProfileResponse:
    profile = services.get_or_create_player(db, player_id, create_if_missing=False)
    return services.profile_to_response(profile)


@router.get("/players", response_model=list[PlayerProfileResponse])
def list_players(
    services: AppServices = Depends(_get_services),
    db: Session = Depends(_get_db),
) -> list[PlayerProfileResponse]:
    rows = db.scalars(select(PlayerORM).order_by(PlayerORM.updated_at.desc())).all()
    return [
        services.profile_to_response(services.get_or_create_player(db, r.player_id))
        for r in rows
    ]
