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
    """Return executed v3 and legacy experiment summaries from disk, or clean empty state."""
    v3_summary_file = (
        services.results_v3_dir / "experiment_summary_v3.json"
        if services.results_v3_dir is not None
        else None
    )
    if v3_summary_file is not None and v3_summary_file.exists():
        v3_data = json.loads(v3_summary_file.read_text(encoding="utf-8"))
        em_irt_data = {}
        if services.em_irt_metrics_path.exists():
            em_irt_data = json.loads(services.em_irt_metrics_path.read_text(encoding="utf-8"))
        return {
            "has_results": True,
            "version": "v0.3.0",
            "seed": v3_data.get("provenance", {}).get("seeds", [1000])[0],
            "provenance": v3_data.get("provenance", {}),
            "baselines": v3_data.get("exp_d_baselines", []),
            "ablations": v3_data.get("exp_e_ablations", []),
            "wilcoxon_vs_bhbrs": v3_data.get("exp_d_wilcoxon_vs_bhbrs", {}),
            "ablation_wilcoxon": v3_data.get("exp_e_wilcoxon_vs_full", {}),
            "regime_switching": v3_data.get("exp_c_regime_switching", {}),
            "generalization": v3_data.get("exp_fg_generalization_and_risk", {}),
            "performance": v3_data.get("exp_ij_performance_and_identifiability", {}),
            "em_irt_calibration": em_irt_data,
        }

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
