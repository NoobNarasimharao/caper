"""FastAPI application entrypoint for CAPER."""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import encounter, experiments, player, playtest, study, world
from api.schemas import HealthResponse
from api.state import AppServices

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("caper.api")


def create_app(
    db_path: Path | str = Path("e:/CAPER/caper.db"),
    model_path: Path | str = Path("e:/CAPER/models/difficulty_model/difficulty_regressor.pkl"),
    results_dir: Path | str = Path("e:/CAPER/experiments/results"),
) -> FastAPI:
    app = FastAPI(
        title="CAPER Encounter Recomposition API",
        description=(
            "Context-Aware Player-Experience-Based Encounter Recomposition REST API "
            "serving Unity 3D, simulation runners, and the research dashboard."
        ),
        version="0.1.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    services = AppServices(
        db_path=db_path,
        model_path=model_path,
        results_dir=results_dir,
    )
    app.state.services = services

    app.include_router(player.router)
    app.include_router(encounter.router)
    app.include_router(world.router)
    app.include_router(experiments.router)
    app.include_router(playtest.router)
    app.include_router(study.router)

    @app.get("/api/health", response_model=HealthResponse, tags=["system"])
    def health_check() -> HealthResponse:
        return HealthResponse(
            status="ok",
            algorithm_version=services.active_algorithm_version,
            ml_difficulty_loaded=(
                services.bhbrs.ml_model_v3 is not None
                or services.brsec.difficulty_estimator.ml_model is not None
            ),
            regions_count=len(services.regions.list_ids()),
            archetypes_count=len(services.library.list_ids()),
        )

    logger.info(
        "CAPER API initialized (version=%s, ml_model=%s)",
        services.active_algorithm_version,
        services.brsec.difficulty_estimator.ml_model is not None,
    )
    return app


app = create_app()
