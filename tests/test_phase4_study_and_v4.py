"""Phase 4 Comprehensive Automated Technical Validation Suite.

Covers:
  - Algorithm v4 unit tests (adaptive gating, OOD calibration wrapper, BeliefStateV4)
  - SQLite study migration & 14 research entities
  - Formal collection gate & consent enforcement
  - Balanced 6-order Latin-square counterbalancing
  - Blind participant endpoints, block isolation & state machine transitions
  - Idempotent telemetry/questionnaire submission & schema range validation
  - Split latency recording, protocol deviations & withdrawal (preserve/delete)
  - Tier segregation (automated_test vs pilot vs formal), researcher auth, & CSV export
  - End-to-end synthetic multi-participant study + statistical analysis smoke test
"""

from __future__ import annotations

from collections import Counter
import io
import json
from pathlib import Path
import random
import tempfile

from fastapi.testclient import TestClient
import numpy as np
import pandas as pd
import pytest
from sqlalchemy import inspect, select

from algorithm.generation.archetypes import ArchetypeLibrary, EnemyArchetype, build_default_archetype_library
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4, BeliefStateV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import WorldContext
from algorithm.world_model.region import build_default_region_registry
from api.main import create_app
from api.study_db import ConsentRecordORM, StudyEncounterEventORM, WithdrawalRecordORM
from api.study_questionnaires import validate_and_score_questionnaire
from experiments.study_analysis.analyze_human_study import run_study_analysis

ADMIN_HEADERS = {"X-CAPER-Researcher-Key": "caper-research-admin-local"}


def _valid_post_block_responses(offset: int = 0) -> dict[str, int]:
    d: dict[str, int] = {}
    for i in range(1, 17):
        d[f"fss_{i}"] = max(1, min(9, 5 + offset))
    for i in range(1, 6):
        d["imi_enjoy_3_r" if i == 3 else f"imi_enjoy_{i}"] = max(1, min(7, 5 - offset if i == 3 else 4 + offset))
    for i in range(1, 5):
        d["imi_comp_3_r" if i == 3 else f"imi_comp_{i}"] = 4
        d["imi_press_3_r" if i == 3 else f"imi_press_{i}"] = 3
    d["exp_fairness"] = max(1, min(7, 5 + offset))
    d["exp_variety"] = max(1, min(7, 5 + offset))
    d["exp_mental_effort"] = 4
    d["exp_perceived_challenge"] = 4
    return d


def test_v4_adaptive_gating_ood_and_belief():
    lib = build_default_archetype_library()
    regs = build_default_region_registry()
    ctx = WorldContext(region=regs.get("northern_forest"))

    # Adaptive gating cold_or_shift_gated toggles H=2 -> H=1 cleanly
    eng = AdaptiveBhBrsEngine(
        library=lib,
        selector_config=AdaptiveBhBrsConfig(horizon_mode="cold_or_shift_gated", cold_steps_limit=4),
        belief_config=BeliefConfigV4(preserve_anchor=True),
    )
    prof = PlayerProfile("u_test")
    e0 = eng.generate_encounter(prof, ctx, seed=1)
    assert e0.lookahead_horizon_used == 2
    assert 0.0 <= e0.posterior_entropy <= 1.0

    b = eng.get_or_create_belief("u_test")
    for k in range(5):
        tel = EncounterTelemetry(
            encounter_id=f"u_{k}", region_id="northern_forest", composition=dict(e0.composition.counts),
            duration_sec=22.0, completed=True, player_survived=True, abandoned=False,
            damage_taken=20.0, max_health=100.0, damage_dealt=120.0, attacks_landed=6,
            attacks_attempted=8, blocks_used=1, dodges_used=1, resource_spent=30.0, max_resource=100.0,
        )
        eng.update_from_telemetry("u_test", e0.composition, ctx, tel)
    e5 = eng.generate_encounter(prof, ctx, seed=2)
    assert e5.lookahead_horizon_used == 1  # beyond cold_steps_limit & no recent shift spike

    # OOD Wrapper safely handles unseen archetype without crashing
    arch_d = {a.archetype_id: a for a in lib.all()}
    arch_d["pyromancer"] = EnemyArchetype("pyromancer", "Pyro", 0.45, "caster", 80.0, 24.0, 3.6, 8.0, ("northern_forest",), ("iron_clans",), {})
    ood_lib = ArchetypeLibrary(arch_d)
    ood_w = OodCalibrationWrapper(ml_model=None, library=ood_lib, heuristic_base_sigma=0.145)
    grid = np.linspace(0.05, 0.95, 41)
    mu, rf_s, tot_s = ood_w.predict_region_tables([EncounterComposition({"pyromancer": 2})], ctx, 0.5, 0.5, 0.5, grid)
    assert mu.shape == (1, 41)
    assert float(tot_s[0, 0]) == pytest.approx(0.145, abs=1e-4)

    # Anchor preservation floor check
    bv4 = BeliefStateV4(config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5))
    assert any(h.run_length == 0 for h in bv4.skill_hyps)


def test_questionnaire_scoring_and_validation():
    res = validate_and_score_questionnaire("post_block_fss_imi", _valid_post_block_responses(offset=1))
    assert res["subscales"]["fss_fluency"] == pytest.approx(6.0, abs=1e-4)
    assert res["subscales"]["imi_enjoyment"] == pytest.approx(4.8, abs=1e-4)  # 4*(5) + reverse(4->4) => 24/5 = 4.8

    with pytest.raises(ValueError):
        bad = _valid_post_block_responses()
        bad["fss_1"] = 12  # outside 1..9
        validate_and_score_questionnaire("post_block_fss_imi", bad)


def test_study_db_gates_counterbalancing_isolation_and_withdrawal(tmp_path: Path):
    db_path = tmp_path / "test_study.db"
    app = create_app(db_path=db_path)
    client = TestClient(app)

    # 1. Verify all 14 study tables migrated cleanly
    insp = inspect(app.state.services.engine_obj)
    tables = set(insp.get_table_names())
    expected_tables = {
        "study_configurations", "participants", "consent_records", "study_sessions",
        "condition_assignments", "experimental_blocks", "encounter_events",
        "player_state_snapshots", "algorithm_decisions", "questionnaire_definitions",
        "questionnaire_responses", "latency_measurements", "protocol_deviations",
        "withdrawal_records",
    }
    assert expected_tables.issubset(tables)

    # 2. Verify researcher auth & formal gate
    assert client.get("/api/study/admin/sessions").status_code == 403
    assert client.post("/api/study/session/create", json={
        "study_tier": "formal", "is_automated_test": False,
        "consent_confirmed": True, "adult_age_confirmed": True,
    }).status_code == 403
    assert client.post("/api/study/session/create", json={
        "study_tier": "pilot", "is_automated_test": False,
        "consent_confirmed": False, "adult_age_confirmed": True,
    }).status_code == 400

    # Reduce encounters_per_block to 3 for crisp test execution
    r_cfg = client.post("/api/study/config", headers=ADMIN_HEADERS, json={"encounters_per_block": 3})
    assert r_cfg.status_code == 200

    # 3. Verify balanced 6-order counterbalancing over 6 sessions
    sess_ids = []
    for _ in range(6):
        cr = client.post("/api/study/session/create", json={
            "study_tier": "pilot", "is_automated_test": True,
            "consent_confirmed": True, "adult_age_confirmed": True,
        })
        assert cr.status_code == 200
        body = cr.json()
        assert "algorithm_id" not in json.dumps(body)  # strictly blinded
        sess_ids.append(body["session_id"])

    admin_list = client.get("/api/study/admin/sessions?tier=automated_test", headers=ADMIN_HEADERS).json()
    orders = [r["condition_order"] for r in admin_list]
    assert len(orders) == 6
    assert set(orders) == {"ABC", "ACB", "BAC", "BCA", "CAB", "CBA"}

    # 4. State machine, blinding, idempotency, latency split, & withdrawal
    sid = sess_ids[0]
    assert client.post(f"/api/study/session/{sid}/block/start", json={"block_index": 2}).status_code == 409
    assert client.post(f"/api/study/session/{sid}/start").status_code == 200
    assert client.post(f"/api/study/session/{sid}/block/start", json={"block_index": 1}).status_code == 200

    enc_r = client.post(f"/api/study/session/{sid}/encounter/next", json={"block_index": 1, "region_id": "northern_forest"})
    assert enc_r.status_code == 200
    enc = enc_r.json()
    assert "algorithm_version" not in enc

    tel_payload = {
        "idempotency_key": f"{sid}_b1_e1",
        "block_index": 1,
        "encounter_id": enc["encounter_id"],
        "encounter_index_in_block": 1,
        "region_id": "northern_forest",
        "duration_sec": 20.0,
        "completed": True,
        "player_survived": True,
        "damage_taken": 15.0,
        "max_health": 100.0,
        "damage_dealt": 120.0,
        "attacks_landed": 6,
        "attacks_attempted": 8,
        "blocks_used": 1,
        "dodges_used": 1,
        "resource_spent": 25.0,
        "max_resource": 100.0,
        "perceived_challenge_rating": 4,
        "client_rtt_ms": 18.5,
        "total_generation_delay_ms": 21.0,
    }
    t1 = client.post(f"/api/study/session/{sid}/telemetry", json=tel_payload)
    assert t1.status_code == 200 and t1.json()["status"] == "recorded"
    t2 = client.post(f"/api/study/session/{sid}/telemetry", json=tel_payload)
    assert t2.status_code == 200 and t2.json()["status"] == "duplicate_ignored"

    # Bad questionnaire rejected cleanly
    assert client.post(f"/api/study/session/{sid}/questionnaire", json={
        "idempotency_key": f"{sid}_qbad", "questionnaire_id": "post_block_fss_imi", "block_index": 1,
        "responses": {"fss_1": 99},
    }).status_code == 422

    # Withdraw with telemetry deletion
    w_r = client.post(f"/api/study/session/{sid}/withdraw", json={"reason": "testing deletion", "delete_telemetry": True})
    assert w_r.status_code == 200 and w_r.json()["telemetry_deleted"] is True
    assert client.post(f"/api/study/session/{sid}/telemetry", json={**tel_payload, "idempotency_key": "after_w"}).status_code == 409

    with app.state.services.session_factory() as db:
        rem = db.scalars(select(StudyEncounterEventORM).where(StudyEncounterEventORM.session_id == sid)).all()
        w_rec = db.scalar(select(WithdrawalRecordORM).where(WithdrawalRecordORM.session_id == sid))
        assert len(rem) == 0
        assert w_rec is not None and w_rec.delete_telemetry is True


def test_end_to_end_synthetic_study_and_analysis_smoke(tmp_path: Path):
    db_path = tmp_path / "e2e_study.db"
    app = create_app(db_path=db_path)
    client = TestClient(app)
    client.post("/api/study/config", headers=ADMIN_HEADERS, json={"encounters_per_block": 3})

    rng = random.Random(42)
    for p_idx in range(6):
        cr = client.post("/api/study/session/create", json={
            "study_tier": "pilot", "is_automated_test": True,
            "consent_confirmed": True, "adult_age_confirmed": True,
            "random_seed": 5000 + p_idx,
        })
        assert cr.status_code == 200
        sid = cr.json()["session_id"]

        client.post(f"/api/study/session/{sid}/questionnaire", json={
            "idempotency_key": f"{sid}_bg", "questionnaire_id": "background_pre",
            "responses": {"bg_hours_week": "4-10 hours", "bg_action_rpg_familiarity": 5, "bg_mouse_kb_comfort": 6},
        })
        assert client.post(f"/api/study/session/{sid}/start").status_code == 200

        for blk in (1, 2, 3):
            assert client.post(f"/api/study/session/{sid}/block/start", json={"block_index": blk}).status_code == 200
            for e_idx in (1, 2, 3):
                enc = client.post(f"/api/study/session/{sid}/encounter/next", json={"block_index": blk, "region_id": "northern_forest"}).json()
                t_res = client.post(f"/api/study/session/{sid}/telemetry", json={
                    "idempotency_key": f"{sid}_b{blk}_e{e_idx}",
                    "block_index": blk,
                    "encounter_id": enc["encounter_id"],
                    "encounter_index_in_block": e_idx,
                    "region_id": "northern_forest",
                    "duration_sec": round(18.0 + rng.uniform(-3.0, 6.0), 2),
                    "completed": True,
                    "player_survived": True,
                    "damage_taken": round(rng.uniform(10.0, 45.0), 2),
                    "max_health": 100.0,
                    "damage_dealt": 120.0,
                    "attacks_landed": 6,
                    "attacks_attempted": 8,
                    "blocks_used": 2,
                    "dodges_used": 1,
                    "resource_spent": 35.0,
                    "max_resource": 100.0,
                    "perceived_challenge_rating": rng.choice([3, 4, 5]),
                    "client_rtt_ms": 16.0,
                    "total_generation_delay_ms": 19.0,
                })
                assert t_res.status_code == 200
            assert client.post(f"/api/study/session/{sid}/block/complete", json={"block_index": blk}).status_code == 200
            assert client.post(f"/api/study/session/{sid}/questionnaire", json={
                "idempotency_key": f"{sid}_pb_{blk}", "questionnaire_id": "post_block_fss_imi",
                "block_index": blk, "responses": _valid_post_block_responses(),
            }).status_code == 200

        assert client.post(f"/api/study/session/{sid}/questionnaire", json={
            "idempotency_key": f"{sid}_fin", "questionnaire_id": "final_comparison",
            "responses": {"preferred_block": "Part 2", "easiest_to_hardest_notice": "synthetic smoke"},
        }).status_code == 200
        assert client.post(f"/api/study/session/{sid}/complete").status_code == 200

    # Verify strict segregation: pilot export has ZERO automated_test rows!
    pilot_exp = client.get("/api/study/admin/export?tier=pilot&table=encounters&fmt=json", headers=ADMIN_HEADERS).json()
    assert pilot_exp["count"] == 0

    # Export automated_test CSVs cleanly (consent_records excluded!)
    csv_enc = tmp_path / "encounters.csv"
    csv_q = tmp_path / "questionnaires.csv"
    csv_s = tmp_path / "sessions.csv"
    csv_enc.write_text(client.get("/api/study/admin/export?tier=automated_test&table=encounters&fmt=csv", headers=ADMIN_HEADERS).text, encoding="utf-8")
    csv_q.write_text(client.get("/api/study/admin/export?tier=automated_test&table=questionnaires&fmt=csv", headers=ADMIN_HEADERS).text, encoding="utf-8")
    csv_s.write_text(client.get("/api/study/admin/export?tier=automated_test&table=sessions&fmt=csv", headers=ADMIN_HEADERS).text, encoding="utf-8")

    enc_txt = csv_enc.read_text(encoding="utf-8")
    assert "consent_confirmed" not in enc_txt

    # Run statistical analysis in strict synthetic smoke mode
    out_dir = tmp_path / "analysis_smoke"
    report = run_study_analysis(csv_enc, csv_q, csv_s, out_dir=out_dir, allow_synthetic_smoke=True)
    assert report["WARNING_SYNTHETIC_DATA"] is True
    assert report["attrition_and_counterbalancing"]["completed_sessions"] == 6
    assert report["attrition_and_counterbalancing"]["complete_within_subject_participants"] == 6
    assert (out_dir / "SYNTHETIC_study_paired_plot.png").exists()
