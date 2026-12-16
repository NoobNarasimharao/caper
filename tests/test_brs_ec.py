"""Unit and property tests for BRS-EC Bayesian belief filters and posterior-safe selector."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest

from algorithm.brs_ec import BrsecAblationFlags, BrsecEngine
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.player_model.bayesian_belief import BayesianBeliefConfig, BayesianPlayerBelief
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry, extract_observed_difficulty
from algorithm.world_model import WorldContext, build_default_region_registry
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent


def _load_rf() -> MLDifficultyModel | None:
    p = Path("e:/CAPER/models/difficulty_model/difficulty_regressor.pkl")
    return MLDifficultyModel.load(p) if p.exists() else None


def test_bayesian_belief_normalization_and_roundtrip() -> None:
    belief = BayesianPlayerBelief()
    assert pytest.approx(float(np.sum(belief.p_skill)), abs=1e-9) == 1.0
    lo, hi = belief.credible_interval()
    assert 0.0 <= lo < hi <= 1.0
    assert belief.behaviour_uncertainty == pytest.approx(1.0, abs=1e-6)

    tel = EncounterTelemetry(
        encounter_id="e_1",
        completed=True,
        player_survived=True,
        combat_duration_sec=28.0,
        damage_dealt=180.0,
        damage_received=25.0,
        damage_mitigated=30.0,
        offensive_actions=16,
        defensive_actions=4,
        evasive_actions=3,
        resources_consumed=20.0,
        resources_available=100.0,
        enemies_defeated=2,
        total_enemies=2,
    )
    belief.update_playstyle(tel)
    mu = np.linspace(0.65, 0.15, len(belief.grid_c))
    sig = np.full_like(mu, 0.07)
    belief.update_skill(tel, mu, sig)

    assert pytest.approx(float(np.sum(belief.p_skill)), abs=1e-9) == 1.0
    assert belief.behaviour_uncertainty < 1.0

    restored = BayesianPlayerBelief.from_dict(belief.to_dict())
    assert np.allclose(restored.p_skill, belief.p_skill)
    assert np.allclose(restored.alpha_b, belief.alpha_b)
    assert restored.observation_count == belief.observation_count


def test_observed_difficulty_and_zero_action_edge_cases() -> None:
    tel_zero = EncounterTelemetry(
        encounter_id="e_zero",
        completed=False,
        player_survived=False,
        combat_duration_sec=0.0,
        damage_dealt=0.0,
        damage_received=100.0,
        resources_consumed=0.0,
        resources_available=0.0,
        offensive_actions=0,
        defensive_actions=0,
        evasive_actions=0,
    )
    y_diff = extract_observed_difficulty(tel_zero)
    assert 0.0 <= y_diff <= 1.0
    assert y_diff > 0.5

    belief = BayesianPlayerBelief()
    h_b = belief.update_playstyle(tel_zero)
    assert 0.0 <= h_b <= 1.0
    assert np.all(np.isfinite(belief.alpha_b))


def test_brsec_easy_win_does_not_inflate_low_skill() -> None:
    rf = _load_rf()
    engine = BrsecEngine(ml_difficulty_model=rf)
    regions = build_default_region_registry()
    ctx = WorldContext(region=regions.get("village_outskirts"))
    outcome_model = ProbabilisticOutcomeModel(engine.library)

    low_agent = SyntheticPlayerAgent(
        agent_id="low_test",
        archetype_label="low_skill",
        params=LatentPlayerParams(0.25, 0.45, 0.45, 0.40, 0.40, telemetry_noise_std=0.03),
    )
    profile = PlayerProfile(low_agent.agent_id)
    easy_comp = EncounterComposition({"scout": 1})

    for step in range(8):
        out = outcome_model.simulate(f"easy_{step}", easy_comp, low_agent, ctx, seed=500 + step)
        engine.update_from_telemetry(low_agent.agent_id, easy_comp, ctx, out.telemetry)

    belief = engine.get_or_create_belief(low_agent.agent_id)
    assert belief.skill_mean < 0.48


def test_brsec_playstyle_shift_resets_style_without_corrupting_skill() -> None:
    rf = _load_rf()
    engine = BrsecEngine(ml_difficulty_model=rf)
    regions = build_default_region_registry()
    ctx = WorldContext(region=regions.get("rocky_mountains"))
    outcome_model = ProbabilisticOutcomeModel(engine.library)

    agent = SyntheticPlayerAgent(
        agent_id="shift_test",
        archetype_label="shift",
        params=LatentPlayerParams(0.80, 0.88, 0.16, 0.22, 0.65, telemetry_noise_std=0.03),
        shift_at_step=10,
        shifted_params=LatentPlayerParams(0.80, 0.18, 0.88, 0.25, 0.85, telemetry_noise_std=0.03),
    )
    profile = PlayerProfile(agent.agent_id)

    pre_shift_skill = 0.5
    max_style_shift_prob = 0.0
    for step in range(16):
        enc = engine.generate_encounter(profile, ctx, seed=100 + step)
        out = outcome_model.simulate(enc.encounter_id, enc.composition, agent, ctx, seed=1000 + step)
        engine.observe_outcome(enc, out, profile, ctx)
        engine.sync_profile_after_update(profile)
        agent.advance_step()
        belief = engine.get_or_create_belief(agent.agent_id)
        if step == 9:
            pre_shift_skill = belief.skill_mean
        if step >= 10:
            max_style_shift_prob = max(max_style_shift_prob, belief.last_style_shift_prob)

    belief = engine.get_or_create_belief(agent.agent_id)
    assert max_style_shift_prob > 0.50
    assert belief.behaviour_vector.defensive > belief.behaviour_vector.aggressive
    assert abs(belief.skill_mean - pre_shift_skill) < 0.18


def test_brsec_end_to_end_across_all_regions_and_ablations() -> None:
    rf = _load_rf()
    regions = build_default_region_registry()
    engine = BrsecEngine(ml_difficulty_model=rf)
    profile = PlayerProfile("brsec_tester")

    for rid in regions.list_ids():
        ctx = WorldContext(region=regions.get(rid))
        enc = engine.generate_encounter(profile, ctx, seed=42, include_invalid_probes=True)
        assert enc.context_score > 0.0
        assert 0.0 <= enc.predicted_difficulty <= 1.0
        assert 0.0 <= enc.tail_risk <= 1.0
        assert enc.safe_pool_size >= 1
        assert enc.algorithm_version == "caper-brsec-v0.2.0"

    # Verify ablations execute cleanly without error.
    for flags in (
        BrsecAblationFlags(use_forward_inverse=False),
        BrsecAblationFlags(use_regime_switching=False),
        BrsecAblationFlags(use_posterior_propagation=False),
        BrsecAblationFlags(use_playstyle_uncertainty=False),
        BrsecAblationFlags(use_history_novelty=False),
        BrsecAblationFlags(use_information_ratio=True),
    ):
        eng = BrsecEngine(ml_difficulty_model=rf, ablation=flags)
        ctx = WorldContext(region=regions.get("northern_forest"))
        enc = eng.generate_encounter(PlayerProfile("abl_p"), ctx, seed=7)
        assert enc.composition.total_enemies >= 1
