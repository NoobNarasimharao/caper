"""Integration tests for FastAPI backend, SQLite persistence, and API contracts."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from api.main import create_app


def _make_client(tmp_path: Path) -> TestClient:
    app = create_app(
        db_path=tmp_path / "test_caper.db",
        model_path=Path("e:/CAPER/models/difficulty_model/difficulty_regressor.pkl"),
        results_dir=tmp_path / "results",
    )
    return TestClient(app)


def test_health_world_and_archetypes_endpoints(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    health = client.get("/api/health")
    assert health.status_code == 200
    h_data = health.json()
    assert h_data["status"] == "ok"
    assert h_data["regions_count"] == 4
    assert h_data["archetypes_count"] == 4

    regions = client.get("/api/world/regions").json()
    assert {r["region_id"] for r in regions} == {
        "northern_forest",
        "rocky_mountains",
        "ancient_ruins",
        "village_outskirts",
    }

    archetypes = client.get("/api/enemies/archetypes").json()
    assert {a["archetype_id"] for a in archetypes} == {"scout", "guard", "elite", "commander"}


def test_player_register_telemetry_and_404_handling(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    missing = client.get("/api/player/unknown_user/profile")
    assert missing.status_code == 404

    reg = client.post("/api/player/register", json={"player_id": "unity_hero"})
    assert reg.status_code == 200
    assert reg.json()["total_encounters"] == 0

    tel_resp = client.post(
        "/api/player/telemetry",
        json={
            "player_id": "unity_hero",
            "telemetry": {
                "encounter_id": "manual_01",
                "completed": True,
                "player_survived": True,
                "combat_duration_sec": 28.0,
                "damage_dealt": 220.0,
                "damage_received": 30.0,
                "damage_mitigated": 45.0,
                "offensive_actions": 15,
                "defensive_actions": 7,
                "evasive_actions": 5,
                "resources_consumed": 25.0,
                "resources_available": 100.0,
                "enemies_defeated": 2,
                "total_enemies": 2,
            },
        },
    )
    assert tel_resp.status_code == 200
    assert tel_resp.json()["total_encounters"] == 1
    assert tel_resp.json()["overall_confidence"] > 0.0


def test_encounter_lifecycle_persistence_and_unity_contract(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    client.post("/api/player/register", json={"player_id": "p_unity_01"})

    # Invalid region returns clean 400 error.
    bad = client.post(
        "/api/encounter/generate",
        json={"player_id": "p_unity_01", "world_context": {"region_id": "volcano_unknown"}},
    )
    assert bad.status_code == 400

    # Generate valid encounter in northern_forest.
    gen_resp = client.post(
        "/api/encounter/generate",
        json={
            "player_id": "p_unity_01",
            "world_context": {"region_id": "northern_forest", "spawn_zone_id": "nf_trail_north"},
            "seed": 42,
        },
    )
    assert gen_resp.status_code == 200
    enc = gen_resp.json()
    assert enc["context_validity"] is True
    assert len(enc["enemies"]) >= 1
    assert len(enc["ranked_candidates"]) >= 1
    assert len(enc["rejected_candidates"]) >= 1  # commander rejected in northern_forest
    for spawn in enc["enemies"]:
        assert spawn["archetype_id"] in {"scout", "guard", "elite"}
        assert spawn["unity_prefab"].startswith("Prefabs/Enemies/")

    # Complete encounter with telemetry.
    total_enemies = sum(enc["composition"].values())
    comp_resp = client.post(
        "/api/encounter/complete",
        json={
            "player_id": "p_unity_01",
            "telemetry": {
                "encounter_id": enc["encounter_id"],
                "completed": True,
                "player_survived": True,
                "combat_duration_sec": 34.0,
                "damage_dealt": 250.0,
                "damage_received": 40.0,
                "damage_mitigated": 55.0,
                "offensive_actions": 18,
                "defensive_actions": 9,
                "evasive_actions": 4,
                "resources_consumed": 20.0,
                "resources_available": 100.0,
                "enemies_defeated": total_enemies,
                "total_enemies": total_enemies,
                "encounter_difficulty_hint": enc["predicted_difficulty"],
            },
        },
    )
    assert comp_resp.status_code == 200
    assert comp_resp.json()["recorded"] is True
    assert comp_resp.json()["updated_profile"]["completed_encounters"] == 1

    # Verify history persisted in SQLite.
    hist_resp = client.get("/api/encounter/history/p_unity_01")
    assert hist_resp.status_code == 200
    history = hist_resp.json()
    assert len(history) == 1
    assert history[0]["encounter_id"] == enc["encounter_id"]
    assert history[0]["completed"] is True


def test_experiments_empty_state_when_unrun(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    resp = client.get("/api/experiments")
    assert resp.status_code == 200
    data = resp.json()
    assert data["has_results"] is False
    assert data["baselines"] == []


def test_v3_and_legacy_versioned_algorithms_persistence(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    health = client.get("/api/health").json()
    assert health["algorithm_version"] == "caper-bhbrs-v0.3.0"

    gen1 = client.post(
        "/api/encounter/generate",
        json={"player_id": "v3_api_p1", "world_context": {"region_id": "northern_forest"}, "seed": 12},
    ).json()
    assert gen1["algorithm_version"] == "caper-bhbrs-v0.3.0"
    assert "safety_fallback_triggered" in gen1
    assert "safe_pool_size" in gen1

    total_n = sum(gen1["composition"].values())
    comp = client.post(
        "/api/encounter/complete",
        json={
            "player_id": "v3_api_p1",
            "telemetry": {
                "encounter_id": gen1["encounter_id"],
                "completed": True,
                "player_survived": True,
                "combat_duration_sec": 30.0,
                "damage_dealt": 210.0,
                "damage_received": 30.0,
                "damage_mitigated": 40.0,
                "offensive_actions": 15,
                "defensive_actions": 5,
                "evasive_actions": 4,
                "resources_consumed": 20.0,
                "resources_available": 100.0,
                "enemies_defeated": total_n,
                "total_enemies": total_n,
            },
        },
    ).json()
    up = comp["updated_profile"]
    assert up["completed_encounters"] == 1
    assert up["overall_confidence"] > 0.0
    assert len(up["skill_posterior_grid"]) >= 21

    # Matched H=1 Control (caper-brsec-cal-v0.3.0), Draft 2 BRS-EC, and Draft 1 CC-MOR remain callable.
    for alg, expected_ver in (
        ("brsec_cal", "caper-brsec-cal-v0.3.0"),
        ("brsec", "caper-brsec-v0.2.0"),
        ("ccmor", "caper-v0.1.0"),
    ):
        resp = client.post(
            "/api/encounter/generate",
            json={
                "player_id": "v3_api_p1",
                "world_context": {"region_id": "northern_forest"},
                "seed": 12,
                "algorithm": alg,
            },
        ).json()
        assert resp["algorithm_version"] == expected_ver
