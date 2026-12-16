"""Unit tests for Modules D, E, and Core CAPER engine."""

from __future__ import annotations

import numpy as np
import pytest

from algorithm.caper import CaperAblationFlags, CaperEngine
from algorithm.generation.adaptive_weights import (
    ConfidenceAdaptiveWeightsPolicy,
    FixedWeightsPolicy,
)
from algorithm.generation.archetypes import build_default_archetype_library
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.candidate_generator import CandidateGenerator
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.difficulty_estimator import DifficultyEstimator, MLDifficultyModel
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.player_model.behaviour import BehaviourVector
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.world_model import EncounterHistoryEntry, WorldContext, build_default_region_registry


def test_candidate_generator_zero_violations_across_all_regions() -> None:
    lib = build_default_archetype_library()
    regions = build_default_region_registry()
    gen = CandidateGenerator(lib)

    for region in regions.all():
        ctx = WorldContext(region=region)
        pool = gen.generate(ctx, seed=42, include_known_invalid_probes=True)
        assert len(pool.valid) > 0
        for comp in pool.valid:
            check = gen.constraint_engine.validate(comp, ctx)
            assert check.is_valid
            assert check.violations == ()
            for arch_id in comp.counts:
                assert region.supports_archetype(arch_id)

        # Verify deterministic reproducibility with identical seed.
        pool_repeat = gen.generate(ctx, seed=42, include_known_invalid_probes=True)
        assert [c.signature for c in pool.valid] == [c.signature for c in pool_repeat.valid]


def test_ml_difficulty_models_train_and_predict_bounded() -> None:
    rng = np.random.default_rng(7)
    X = rng.uniform(0.0, 1.0, size=(60, 18))
    y = np.clip(0.35 * X[:, 0] + 0.25 * X[:, 5] - 0.20 * X[:, 9] + 0.30, 0.0, 1.0)

    for model_type in ("linear", "random_forest", "gradient_boosting"):
        model = MLDifficultyModel(model_type=model_type, random_state=7).fit(X, y)
        pred, std = model.predict_one(X[0].tolist())
        assert 0.0 <= pred <= 1.0
        assert std > 0.0


def test_novelty_evaluator_penalizes_repetition_for_cosine_and_jaccard() -> None:
    order = ("commander", "elite", "guard", "scout")
    comp_a = EncounterComposition({"guard": 2, "scout": 1})
    comp_b = EncounterComposition({"elite": 1, "scout": 2})

    for metric in ("cosine", "jaccard", "hybrid"):
        evaluator = NoveltyEvaluator(order, similarity_metric=metric, history_window=6)
        assert evaluator.evaluate(comp_a, []).novelty_score == 1.0

        history = [EncounterHistoryEntry("e0", "northern_forest", {"guard": 2, "scout": 1})]
        rep_same = evaluator.evaluate(comp_a, history)
        rep_diff = evaluator.evaluate(comp_b, history)

        assert rep_same.sequential_penalty > 0.0
        assert rep_diff.sequential_penalty == 0.0
        assert rep_diff.novelty_score > rep_same.novelty_score


def test_behavioural_suitability_bounded_and_meaningful() -> None:
    lib = build_default_archetype_library()
    evaluator = BehaviouralSuitabilityEvaluator(lib)
    mixed = EncounterComposition({"guard": 1, "scout": 2})
    heavy = EncounterComposition({"elite": 2})

    evasive_player = BehaviourVector(aggressive=0.2, defensive=0.2, balanced=0.3, evasive=0.9, resource_conscious=0.6)
    assert 0.0 <= evaluator.evaluate(mixed, evasive_player) <= 1.0
    assert evaluator.evaluate(mixed, evasive_player) > evaluator.evaluate(heavy, evasive_player)


def test_adaptive_weights_shift_from_cold_start_to_confident() -> None:
    policy = ConfidenceAdaptiveWeightsPolicy()
    cold = policy.compute(capability_confidence=0.05, behaviour_confidence=0.05, history_count=0, history_window=10)
    warm = policy.compute(capability_confidence=0.90, behaviour_confidence=0.90, history_count=8, history_window=10)

    assert pytest.approx(cold.lambda_d + cold.lambda_b + cold.lambda_n + cold.lambda_c, abs=1e-6) == 1.0
    assert pytest.approx(warm.lambda_d + warm.lambda_b + warm.lambda_n + warm.lambda_c, abs=1e-6) == 1.0
    assert warm.lambda_b > cold.lambda_b
    assert warm.lambda_d > cold.lambda_d
    assert cold.risk_beta > warm.risk_beta


def test_caper_engine_end_to_end_and_avoids_immediate_repetition() -> None:
    regions = build_default_region_registry()
    engine = CaperEngine()
    profile = PlayerProfile("tester_01")
    ctx = WorldContext(region=regions.get("rocky_mountains"), spawn_zone_id="rm_ridge_pass")

    signatures: list[str] = []
    for step in range(4):
        enc = engine.generate_encounter(profile, ctx, seed=100 + step, include_invalid_probes=True)
        assert enc.region_id == "rocky_mountains"
        assert len(enc.ranked_candidates) > 0
        assert len(enc.rejected_candidates) > 0
        assert 0.0 <= enc.predicted_difficulty <= 1.0
        assert 0.0 <= enc.novelty_score <= 1.0
        assert "Selected" in enc.selection_explanation
        signatures.append(enc.composition.signature)

        tel = EncounterTelemetry(
            encounter_id=enc.encounter_id,
            completed=True,
            player_survived=True,
            combat_duration_sec=32.0,
            damage_dealt=260.0,
            damage_received=35.0,
            damage_mitigated=50.0,
            offensive_actions=16,
            defensive_actions=8,
            evasive_actions=4,
            resources_consumed=30.0,
            resources_available=100.0,
            enemies_defeated=enc.composition.total_enemies,
            total_enemies=enc.composition.total_enemies,
            encounter_difficulty_hint=enc.predicted_difficulty,
        )
        engine.record_outcome_and_update(profile, ctx, enc, tel)

    # With history novelty enabled, consecutive identical signatures should not lock in.
    assert len(set(signatures)) >= 2
    assert len(ctx.history) == 4
    assert profile.stats.total_encounters == 4


def test_caper_ablation_flags_disable_components_cleanly() -> None:
    regions = build_default_region_registry()
    ctx = WorldContext(region=regions.get("northern_forest"))
    profile = PlayerProfile("ablation_tester")

    no_beh = CaperEngine(ablation=CaperAblationFlags(enable_behavioural_model=False))
    enc = no_beh.generate_encounter(profile, ctx, seed=11)
    assert enc.behavioural_suitability == 0.5

    fixed = CaperEngine(
        ablation=CaperAblationFlags(enable_confidence_gating=False, enable_adaptive_weights=False),
        weight_policy=FixedWeightsPolicy(0.4, 0.2, 0.2, 0.2),
    )
    enc_fixed = fixed.generate_encounter(profile, ctx, seed=11)
    assert enc_fixed.weights_used.risk_beta == 0.0
    assert pytest.approx(enc_fixed.weights_used.lambda_d, abs=1e-6) == 0.4
