"""Experiment results and overview metrics endpoints."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Request

from api.state import AppServices

router = APIRouter(prefix="/api", tags=["experiments"])


def _get_services(request: Request) -> AppServices:
    return request.app.state.services


@router.get("/experiments")
def get_experiments(services: AppServices = Depends(_get_services)) -> dict[str, object]:
    """Return executed experiment summaries from disk, or clean empty state."""
    results_dir = services.results_dir
    summary_file = results_dir / "experiment_summary.json"
    if not summary_file.exists():
        return {
            "has_results": False,
            "message": "No experiments have been executed yet.",
            "baselines": [],
            "ablations": [],
            "experiments": {},
        }

    data = json.loads(summary_file.read_text(encoding="utf-8"))
    data["has_results"] = True
    return data
