"""Phase 5 Mathematical Verification, Quadrature, Bayesian, VoI, Diversity, and Study API Tests."""

from __future__ import annotations

import math
from pathlib import Path

from fastapi.testclient import TestClient
import numpy as np
import pytest
from scipy import integrate
from scipy.special import roots_hermitenorm
from scipy.stats import t as student_t

from algorithm.generation.archetypes import build_default_archetype_library
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v3.belief_v3 import BeliefConfigV3, BeliefStateV3
from algorithm.v3.bh_brs import BhBrsAblationFlags, BhBrsEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v3.selector_v3 import PosteriorSelectorConfigV3, PosteriorSelectorV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine, _GH_NODES, _GH_WEIGHTS
from algorithm.v4.belief_v4 import BeliefConfigV4, BeliefStateV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model import WorldContext, build_default_region_registry
from api.main import create_app


def _load_em_irt() -> CalibratedDifficultyModelV3 | None:
    p = Path("e:/CAPER/models/difficulty_model_v3/difficulty_em_irt_v3.pkl")
    return CalibratedDifficultyModelV3.load(p) if p.exists() else None


def test_gh3_quadrature_moments_and_analytic_integration() -> None:
    """Verify exact probabilists' 3-point Gauss-Hermite nodes/weights for N(0, 1) moments 0..5."""
    nodes = np.asarray(_GH_NODES, dtype=np.float64)
    weights = np.asarray(_GH_WEIGHTS, dtype=np.float64)

    assert np.allclose(nodes, np.array([-math.sqrt(3.0), 0.0, math.sqrt(3.0)]), atol=1e-12)
    assert np.allclose(weights, np.array([1.0 / 6.0, 2.0 / 3.0, 1.0 / 6.0]), atol=1e-12)
    assert pytest.approx(float(np.sum(weights)), abs=1e-14) == 1.0

    # Moments 0..5 of N(0, 1): [1, 0, 1, 0, 3, 0]
    expected_moments = [1.0, 0.0, 1.0, 0.0, 3.0, 0.0]
    for r, exp_m in enumerate(expected_moments):
        gh_m = float(np.sum(weights * (nodes ** r)))
        quad_m, _ = integrate.quad(
            lambda z, p=r: (z ** p) * math.exp(-0.5 * z * z) / math.sqrt(2.0 * math.pi),
            -np.inf,
            np.inf,
        )
        assert gh_m == pytest.approx(exp_m, abs=1e-12)
        assert gh_m == pytest.approx(quad_m, abs=1e-10)

    # Verify against scipy.special.roots_hermitenorm(3)
    sc_nodes, sc_weights = roots_hermitenorm(3)
    sc_weights = sc_weights / np.sum(sc_weights)
    assert np.allclose(nodes, sc_nodes, atol=1e-12)
    assert np.allclose(weights, sc_weights, atol=1e-12)

    # Verify polynomial exactness up to degree 5 on shifted/scaled normal N(mu=0.45, sigma=0.14)
    mu, sig = 0.45, 0.14
    poly = lambda x: 1.2 - 0.7 * x + 2.5 * (x ** 2) - 1.1 * (x ** 3) + 0.8 * (x ** 4) - 0.3 * (x ** 5)
    gh_val = float(np.sum(weights * poly(mu + sig * nodes)))
    exact_val, _ = integrate.quad(
        lambda x: poly(x) * math.exp(-0.5 * ((x - mu) / sig) ** 2) / (sig * math.sqrt(2.0 * math.pi)),
        -np.inf,
        np.inf,
    )
    assert gh_val == pytest.approx(exact_val, abs=1e-10)


def test_bayesian_student_t_likelihood_and_no_double_counting() -> None:
    """Verify exact Student-t log-likelihood up to normalization constant and zero double-counting."""
    b4 = BeliefStateV4(config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5))
    mu = np.linspace(0.75, 0.15, len(b4.grid_c))
    sig = np.full_like(mu, 0.06)
    y = 0.42
    nu = b4.config.student_t_df

    ll_impl = b4.compute_skill_log_likelihood(y, mu, sig)
    ll_scipy = student_t.logpdf(y, df=nu, loc=mu, scale=sig)
    # Differences across grid must match scipy.stats.t.logpdf exactly up to additive constant
    diffs_impl = ll_impl - ll_impl[0]
    diffs_scipy = ll_scipy - ll_scipy[0]
    assert np.allclose(diffs_impl, diffs_scipy, atol=1e-12)

    # Verify read-only generate_encounter does NOT mutate belief state or observation_count
    model = _load_em_irt()
    eng = AdaptiveBhBrsEngine(
        ml_model_v3=model,
        belief_config=BeliefConfigV4(preserve_anchor=True),
        selector_config=AdaptiveBhBrsConfig.frozen_v4(),
    )
    ctx = WorldContext(region=build_default_region_registry().get("northern_forest"))
    prof = PlayerProfile("bayes_ro")
    _ = eng.generate_encounter(prof, ctx, seed=1)
    p_before = eng.get_or_create_belief("bayes_ro").p_skill.copy()
    _ = eng.generate_encounter(prof, ctx, seed=2)
    p_after = eng.get_or_create_belief("bayes_ro").p_skill.copy()
    assert np.allclose(p_before, p_after, atol=1e-15)
    assert eng.get_or_create_belief("bayes_ro").observation_count == 0

    # Verify BeliefStateV4 hypothetical posterior matches update_skill when simulating actual obs
    tel = EncounterTelemetry(
        encounter_id="sim_1",
        completed=True,
        player_survived=True,
        combat_duration_sec=20.0,
        damage_dealt=120.0,
        damage_received=25.0,
        damage_mitigated=10.0,
        offensive_actions=10,
        defensive_actions=4,
        evasive_actions=2,
        resources_consumed=30.0,
        resources_available=100.0,
        enemies_defeated=2,
        total_enemies=2,
    )
    b4.update_skill(tel, mu, sig, use_regime_switching=True)
    hyp_next = b4.simulate_hypothetical_skill_posterior(b4.last_observed_difficulty, mu, sig, use_regime_switching=True)
    b4_clone = BeliefStateV4.from_dict(b4.to_dict(), config=b4.config_v4)
    # Note: BeliefStateV4.from_dict restores BeliefStateV3 fields cleanly
    b4_copy = BeliefStateV4(config=b4.config_v4)
    b4_copy.skill_hyps = [h for h in b4.skill_hyps]
    b4_copy.observation_count = b4.observation_count
    b4_copy.update_skill(
        EncounterTelemetry(
            encounter_id="sim_2",
            completed=True,
            player_survived=True,
            combat_duration_sec=tel.combat_duration_sec,
            damage_dealt=tel.damage_dealt,
            damage_received=tel.damage_received,
            damage_mitigated=tel.damage_mitigated,
            offensive_actions=tel.offensive_actions,
            defensive_actions=tel.defensive_actions,
            evasive_actions=tel.evasive_actions,
            resources_consumed=tel.resources_consumed,
            resources_available=tel.resources_available,
            enemies_defeated=2,
            total_enemies=2,
        ),
        mu,
        sig,
        use_regime_switching=True,
    )
    assert np.allclose(hyp_next, b4_copy.p_skill, atol=1e-12)


def test_h2_with_zero_gamma_matches_h1_control_identically() -> None:
    """Verify H=2 and matched H=1 differ exclusively in the lookahead VoI term."""
    model = _load_em_irt()
    if model is None:
        pytest.skip("EM-IRT v3 model not found.")
    regs = build_default_region_registry()
    lib = build_default_archetype_library()
    ood = OodCalibrationWrapper.from_observable_csv(model, lib, regs)

    eng_h1 = AdaptiveBhBrsEngine(
        library=lib,
        ml_model_v3=model,
        ood_wrapper=ood,
        selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h1"),
    )
    eng_h2_zero = AdaptiveBhBrsEngine(
        library=lib,
        ml_model_v3=model,
        ood_wrapper=ood,
        selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h2", lookahead_gamma=0.0),
    )

    for rid in regs.list_ids():
        ctx = WorldContext(region=regs.get(rid))
        p = PlayerProfile("matched_ctrl")
        e1 = eng_h1.generate_encounter(p, ctx, seed=77)
        e2 = eng_h2_zero.generate_encounter(p, ctx, seed=77)
        assert e1.composition.signature == e2.composition.signature
        assert e1.total_score == pytest.approx(e2.total_score, abs=1e-12)


def test_concave_coverage_diversity_properties() -> None:
    """Verify monotonicity and diminishing returns of Phi(h) = sum(sqrt(h_a)) and normalized bounds."""
    h_low = np.array([0.5, 0.0, 1.0, 0.0], dtype=np.float64)
    h_high = np.array([2.5, 1.0, 3.0, 1.0], dtype=np.float64)
    c = np.array([1.0, 1.0, 0.0, 0.0], dtype=np.float64)

    gain_low = float(np.sum(np.sqrt(h_low + c) - np.sqrt(h_low)))
    gain_high = float(np.sum(np.sqrt(h_high + c) - np.sqrt(h_high)))
    assert gain_low > 0.0
    assert gain_low >= gain_high  # diminishing returns

    score_low = AdaptiveBhBrsEngine._submodular_diversity(c, h_low)
    score_high = AdaptiveBhBrsEngine._submodular_diversity(c, h_high)
    score_empty = AdaptiveBhBrsEngine._submodular_diversity(c, np.zeros(4))
    assert 0.0 <= score_high <= score_low <= score_empty <= 1.0
    assert score_empty == pytest.approx(1.0, abs=1e-9)


def test_study_api_updates_condition_a_and_preserves_real_telemetry(tmp_path: Path) -> None:
    """Verify /api/study/* passes real telemetry fields and updates Condition A (Continuous DDA) + B + C."""
    app = create_app(db_path=tmp_path / "study_fix_test.db")
    client = TestClient(app)
    admin_hdr = {"X-CAPER-Researcher-Key": "caper-research-admin-local"}
    client.post("/api/study/config", headers=admin_hdr, json={"encounters_per_block": 3})

    cr = client.post("/api/study/session/create", json={
        "study_tier": "pilot",
        "is_automated_test": True,
        "consent_confirmed": True,
        "adult_age_confirmed": True,
        "random_seed": 4242,
    })
    assert cr.status_code == 200
    sid = cr.json()["session_id"]
    assert client.post(f"/api/study/session/{sid}/start").status_code == 200

    for blk in (1, 2, 3):
        assert client.post(f"/api/study/session/{sid}/block/start", json={"block_index": blk}).status_code == 200
        for e_idx in (1, 2, 3):
            enc = client.post(f"/api/study/session/{sid}/encounter/next", json={"block_index": blk, "region_id": "northern_forest"}).json()
            r = client.post(f"/api/study/session/{sid}/telemetry", json={
                "idempotency_key": f"{sid}_b{blk}_e{e_idx}",
                "block_index": blk,
                "encounter_id": enc["encounter_id"],
                "encounter_index_in_block": e_idx,
                "region_id": "northern_forest",
                "duration_sec": 35.0,
                "completed": True,
                "player_survived": True,
                "damage_taken": 60.0,
                "max_health": 100.0,
                "damage_dealt": 140.0,
                "attacks_landed": 8,
                "attacks_attempted": 10,
                "blocks_used": 4,
                "dodges_used": 3,
                "resource_spent": 70.0,
                "max_resource": 100.0,
                "perceived_challenge_rating": 5,
            })
            assert r.status_code == 200
        assert client.post(f"/api/study/session/{sid}/block/complete", json={"block_index": blk}).status_code == 200

    detail = client.get(f"/api/study/admin/session/{sid}/detail", headers=admin_hdr).json()
    # Verify non-zero real strain was computed (0.42*0.6 + 0.28*0.7 + 0.25*(35/65) = 0.5826)
    strains = [e["observed_gameplay_strain"] for e in detail["encounter_timeline"]]
    assert all(s > 0.50 for s in strains), f"Expected real non-zero strain, got {strains}"

    # Verify Condition A (Continuous DDA) actually adapted target/skill away from initial 0.50!
    cond_a_blk = next(b["block_index"] for b in detail["blocks"] if b["condition_id"] == "Condition_A")
    a_snaps = [sn["skill_mean"] for sn in detail["belief_snapshots"] if sn["block_index"] == cond_a_blk]
    assert len(a_snaps) == 3
    assert any(abs(v - 0.50) > 0.02 for v in a_snaps), f"Condition A did not adapt: {a_snaps}"
