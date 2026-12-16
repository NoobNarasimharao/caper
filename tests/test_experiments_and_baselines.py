"""Tests for baseline generators, generated experiment artifacts, and API serving."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from algorithm.brs_ec import BrsecEngine
from algorithm.player_model.profile import PlayerProfile
from algorithm.world_model import WorldContext, build_default_region_registry
from api.main import create_app
from experiments.baselines.generators import (
    ContinuousDDABaseline,
    ConventionalDDABaseline,
    DLinUCBBaseline,
    FBCABaseline,
    FeatureSharedLinUCB,
    FixedEncounterBaseline,
    FixedWeightMOOBaseline,
    LinUCBBaseline,
    ParetoKneeBaseline,
    UniformRandomBaseline,
)


def test_baselines_produce_valid_encounters() -> None:
    regions = build_default_region_registry()
    profile = PlayerProfile("baseline_test_player")

    for gen in (
        FixedEncounterBaseline(),
        UniformRandomBaseline(),
        ConventionalDDABaseline(),
        ContinuousDDABaseline(),
        LinUCBBaseline(),
        FeatureSharedLinUCB(),
        DLinUCBBaseline(),
        FixedWeightMOOBaseline(),
        FBCABaseline(),
        ParetoKneeBaseline(),
        BrsecEngine(),
    ):
        for region in regions.all():
            ctx = WorldContext(region=region)
            enc = gen.generate_encounter(profile, ctx, seed=42)
            assert enc.region_id == region.region_id
            assert enc.context_score > 0.0
            assert enc.composition.total_enemies >= region.min_enemies
            assert enc.composition.total_enemies <= region.max_enemies


def test_experiment_artifacts_and_api_endpoint(tmp_path: Path) -> None:
    results_dir = Path("e:/CAPER/experiments/results")
    summary_file = results_dir / "experiment_summary.json"
    plots_dir = results_dir / "plots"

    assert summary_file.exists()
    assert (results_dir / "baseline_simulation_logs.csv").exists()
    for plot_name in (
        "fig1_architecture.png",
        "fig2_caper_pipeline.png",
        "fig3_baseline_comparison.png",
        "fig4_playstyle_shift.png",
        "fig5_ablation_study.png",
        "fig6_ml_difficulty_comparison.png",
    ):
        plot_path = plots_dir / plot_name
        assert plot_path.exists()
        assert plot_path.stat().st_size > 1000

    app = create_app(
        db_path=tmp_path / "exp_api_test.db",
        model_path=Path("e:/CAPER/models/difficulty_model/difficulty_regressor.pkl"),
        results_dir=results_dir,
    )
    client = TestClient(app)
    resp = client.get("/api/experiments")
    assert resp.status_code == 200
    payload = resp.json()
    assert payload["has_results"] is True
    assert len(payload["baselines"]) >= 5
    assert len(payload["ablations"]) >= 5
