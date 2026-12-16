"""Unit, mathematical-stability, identifiability, and fallback tests for CAPER v3 (BH-BRS)."""

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
import pytest

from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v3.belief_v3 import BeliefConfigV3, BeliefStateV3
from algorithm.v3.bh_brs import BhBrsAblationFlags, BhBrsEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.world_model import WorldContext, build_default_region_registry
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent


def _load_em_irt() -> CalibratedDifficultyModelV3 | None:
    p = Path("e:/CAPER/models/difficulty_model_v3/difficulty_em_irt_v3.pkl")
    return CalibratedDifficultyModelV3.load(p) if p.exists() else None


def test_v3_belief_logspace_normalization_and_roundtrip() -> None:
    belief = BeliefStateV3()
    assert pytest.approx(float(np.sum(belief.p_skill)), abs=1e-9) == 1.0
    assert pytest.approx(sum(math.exp(h.log_weight) for h in belief.skill_hyps), abs=1e-9) == 1.0
    assert pytest.approx(sum(math.exp(h.log_weight) for h in belief.style_hyps), abs=1e-9) == 1.0

    # Extreme observation stability check (0.0 and 1.0 strain)
    mu = np.linspace(0.70, 0.15, len(belief.grid_c))
    sig = np.full_like(mu, 0.05)
    for idx, dmg in enumerate((0.0, 140.0, 25.0)):
        tel = EncounterTelemetry(
            encounter_id=f"e_{idx}",
            completed=(dmg < 100.0),
            player_survived=(dmg < 100.0),
            combat_duration_sec=22.0,
            damage_dealt=150.0,
            damage_received=dmg,
            damage_mitigated=20.0,
            offensive_actions=14,
            defensive_actions=4,
            evasive_actions=2,
            resources_consumed=25.0,
            resources_available=100.0,
            enemies_defeated=2 if dmg < 100.0 else 0,
            total_enemies=2,
        )
        belief.update_playstyle(tel)
        belief.update_skill(tel, mu, sig)
        assert np.all(np.isfinite(belief.p_skill))
        assert pytest.approx(float(np.sum(belief.p_skill)), abs=1e-8) == 1.0
        assert pytest.approx(sum(math.exp(h.log_weight) for h in belief.skill_hyps), abs=1e-8) == 1.0
        assert len(belief.skill_hyps) <= belief.config.max_hypotheses

    restored = BeliefStateV3.from_dict(belief.to_dict())
    assert np.allclose(restored.p_skill, belief.p_skill)
    assert np.allclose(restored.marginal_alpha_b, belief.marginal_alpha_b)
    assert restored.observation_count == belief.observation_count


def test_v3_transient_outlier_recovery_via_k_hypothesis_bocpd() -> None:
    """K-hypothesis BOCPD must survive a 1-step transient slump without forgetting true skill."""
    belief = BeliefStateV3()
    mu = np.linspace(0.80, 0.20, len(belief.grid_c))
    sig = np.full_like(mu, 0.055)

    def _make_tel(eid: str, dmg: float, res: float, ok: bool) -> EncounterTelemetry:
        return EncounterTelemetry(
            encounter_id=eid,
            completed=ok,
            player_survived=ok,
            combat_duration_sec=20.0,
            damage_dealt=200.0,
            damage_received=dmg,
            damage_mitigated=25.0,
            offensive_actions=15,
            defensive_actions=5,
            evasive_actions=3,
            resources_consumed=res,
            resources_available=100.0,
            enemies_defeated=2 if ok else 0,
            total_enemies=2,
        )

    # 5 clean low-strain steps for high-skill player (~0.80)
    for t in range(5):
        belief.update_skill(_make_tel(f"c_{t}", 15.0, 12.0, True), mu, sig)
    pre_mean = belief.skill_mean
    assert pre_mean > 0.72

    # 1 extreme outlier failure
    belief.update_skill(_make_tel("slump", 100.0, 90.0, False), mu, sig)
    # Next step normal again: continuing hypothesis recovers immediately
    belief.update_skill(_make_tel("recover", 15.0, 12.0, True), mu, sig)
    assert belief.skill_mean > 0.70
    assert abs(belief.skill_mean - pre_mean) < 0.12


def test_v3_asymmetric_safety_fallback_transparency() -> None:
    """When safe pool is empty, safety_fallback_triggered must be True and safe_pool_size == 0."""
    model = _load_em_irt()
    if model is None:
        pytest.skip("EM-IRT v3 model not trained yet.")
    regions = build_default_region_registry()
    engine = BhBrsEngine(ml_model_v3=model)
    ctx = WorldContext(region=regions.get("ancient_ruins"))

    # Inject tight extreme low-skill point belief (0.08) where ancient_ruins exceeds overload bound
    belief = engine.get_or_create_belief("novice_in_ruins")
    belief.point_skill_override = 0.08

    enc = engine.generate_encounter(PlayerProfile("novice_in_ruins"), ctx, seed=42)
    assert enc.safe_pool_size >= 0
    if enc.safe_pool_size == 0:
        assert enc.safety_fallback_triggered is True
    else:
        assert enc.safety_fallback_triggered is False
        assert enc.tail_risk <= engine.selector.config.alpha_overload + 1e-6


def test_v3_lookahead_and_matched_control_execution() -> None:
    model = _load_em_irt()
    if model is None:
        pytest.skip("EM-IRT v3 model not trained yet.")
    regions = build_default_region_registry()
    outcome_model = ProbabilisticOutcomeModel(build_default_region_registry().get("rocky_mountains") and BhBrsEngine().library)

    bhbrs = BhBrsEngine(ml_model_v3=model, ablation=BhBrsAblationFlags(enable_lookahead=True))
    ctrl_h1 = BhBrsEngine(ml_model_v3=model, ablation=BhBrsAblationFlags(enable_lookahead=False))
    assert bhbrs.algorithm_version == "caper-bhbrs-v0.3.0"
    assert ctrl_h1.algorithm_version == "caper-brsec-cal-v0.3.0"

    ctx = WorldContext(region=regions.get("rocky_mountains"))
    agent = SyntheticPlayerAgent(
        agent_id="v3_test",
        archetype_label="test",
        params=LatentPlayerParams(0.75, 0.80, 0.30, 0.35, 0.70, telemetry_noise_std=0.04),
    )
    p = PlayerProfile("v3_test")
    enc = bhbrs.generate_encounter(p, ctx, seed=9)
    assert enc.context_score > 0.0
    assert enc.generation_latency_ms < 100.0
    out = outcome_model.simulate(enc.encounter_id, enc.composition, agent, ctx, seed=99)
    bhbrs.observe_outcome(enc, out, p, ctx)
    bhbrs.sync_profile_after_update(p)
    assert bhbrs.get_or_create_belief("v3_test").observation_count == 1
