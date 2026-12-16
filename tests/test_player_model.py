"""Unit tests for Module A and Module B (player capability, confidence, behaviour, profile)."""

from __future__ import annotations

import math

import numpy as np
import pytest

from algorithm.config import CapabilityConfig, CaperConfig, ConfidenceConfig
from algorithm.player_model import (
    BehaviourClusterer,
    BehaviourModel,
    CapabilityModel,
    ConfidenceEstimator,
    EncounterTelemetry,
    PlayerProfile,
    extract_behaviour_features,
    extract_capability_features,
)


def _make_telemetry(**overrides: object) -> EncounterTelemetry:
    base = {
        "encounter_id": "enc_001",
        "completed": True,
        "abandoned": False,
        "player_survived": True,
        "combat_duration_sec": 35.0,
        "damage_dealt": 240.0,
        "damage_received": 40.0,
        "damage_mitigated": 60.0,
        "offensive_actions": 18,
        "defensive_actions": 8,
        "evasive_actions": 4,
        "resources_consumed": 25.0,
        "resources_available": 100.0,
        "player_max_health": 100.0,
        "enemies_defeated": 3,
        "total_enemies": 3,
        "encounter_difficulty_hint": 0.5,
    }
    base.update(overrides)
    return EncounterTelemetry(**base)


def test_degenerate_telemetry_never_raises_or_produces_nan() -> None:
    zero_tel = EncounterTelemetry(
        encounter_id="enc_zero",
        completed=False,
        abandoned=True,
        player_survived=False,
        combat_duration_sec=0.0,
        damage_dealt=0.0,
        damage_received=0.0,
        damage_mitigated=0.0,
        offensive_actions=0,
        defensive_actions=0,
        evasive_actions=0,
        resources_consumed=0.0,
        resources_available=0.0,
        player_max_health=100.0,
        enemies_defeated=0,
        total_enemies=0,
        encounter_difficulty_hint=0.0,
    )
    cap_feats = extract_capability_features(zero_tel)
    beh_feats = extract_behaviour_features(zero_tel)

    for val in cap_feats.as_tuple() + beh_feats.as_tuple():
        assert math.isfinite(val)
        assert 0.0 <= val <= 1.0


def test_capability_ewma_updates_and_decouples_defensive_skill() -> None:
    # Skilled defensive player: wins cleanly, high mitigation/blocks, modest offensive tempo.
    tel_def_skilled = _make_telemetry(
        combat_duration_sec=50.0,
        damage_dealt=200.0,
        damage_received=10.0,
        damage_mitigated=140.0,
        offensive_actions=8,
        defensive_actions=20,
        evasive_actions=4,
        resources_consumed=15.0,
        resources_available=100.0,
    )
    # Low-skill aggressive player: spams attacks, takes heavy damage, fails encounter.
    tel_agg_unskilled = _make_telemetry(
        completed=False,
        player_survived=False,
        combat_duration_sec=20.0,
        damage_dealt=90.0,
        damage_received=110.0,
        damage_mitigated=0.0,
        offensive_actions=25,
        defensive_actions=1,
        evasive_actions=1,
        resources_consumed=95.0,
        resources_available=100.0,
        enemies_defeated=1,
        total_enemies=3,
    )

    cfg = CapabilityConfig(alpha_combat=0.5, alpha_aggression=0.5, alpha_defense=0.5, alpha_resource=0.5)
    skilled_model = CapabilityModel(config=cfg)
    unskilled_model = CapabilityModel(config=cfg)

    for i in range(5):
        skilled_model.update_from_telemetry(_make_telemetry(**{**tel_def_skilled.model_dump(), "encounter_id": f"s_{i}"}))
        unskilled_model.update_from_telemetry(_make_telemetry(**{**tel_agg_unskilled.model_dump(), "encounter_id": f"u_{i}"}))

    assert skilled_model.vector.combat_effectiveness > unskilled_model.vector.combat_effectiveness
    assert skilled_model.vector.defensive_tendency > unskilled_model.vector.defensive_tendency
    assert unskilled_model.vector.aggression_tendency > skilled_model.vector.aggression_tendency
    assert skilled_model.vector.resource_management > unskilled_model.vector.resource_management


def test_confidence_grows_with_consistency_and_drops_on_shift() -> None:
    est = ConfidenceEstimator(dimensions=4, config=ConfidenceConfig(saturation_tau=3.5))
    assert est.mean_confidence == 0.0

    # Consistent observations near 0.75 build confidence monotonically.
    prev = [0.75, 0.75, 0.75, 0.75]
    confs = []
    for _ in range(8):
        c = est.update([0.75, 0.75, 0.75, 0.75], prev)
        confs.append(c[0])
    assert confs == sorted(confs)
    assert confs[-1] > 0.75

    # Sudden playstyle / performance shift drops confidence due to volatility residual.
    shifted = est.update([0.05, 0.10, 0.95, 0.05], prev)
    assert shifted[0] < confs[-1]


def test_behaviour_model_supports_simultaneous_tendencies_and_balance() -> None:
    # Equal offensive, defensive, and evasive actions -> balanced should be near 1.0.
    balanced_tel = _make_telemetry(
        offensive_actions=10,
        defensive_actions=10,
        evasive_actions=10,
        damage_mitigated=40.0,
        damage_received=40.0,
    )
    beh_bal = extract_behaviour_features(balanced_tel)
    assert beh_bal.balanced > 0.95

    # Aggressive AND resource-conscious player -> both tendencies high simultaneously.
    agg_thrifty_tel = _make_telemetry(
        combat_duration_sec=25.0,
        offensive_actions=22,
        defensive_actions=2,
        evasive_actions=2,
        resources_consumed=10.0,
        resources_available=100.0,
    )
    model = BehaviourModel()
    for i in range(6):
        model.update_from_telemetry(_make_telemetry(**{**agg_thrifty_tel.model_dump(), "encounter_id": f"b_{i}"}))

    active = model.vector.active_tendencies(threshold=0.60)
    assert "aggressive" in active
    assert "resource_conscious" in active


def test_behaviour_clusterer_kmeans_and_gmm_deterministic() -> None:
    rng = np.random.default_rng(42)
    c1 = rng.normal(loc=[0.85, 0.15, 0.25, 0.20, 0.40], scale=0.05, size=(15, 5))
    c2 = rng.normal(loc=[0.20, 0.85, 0.30, 0.25, 0.80], scale=0.05, size=(15, 5))
    c3 = rng.normal(loc=[0.30, 0.20, 0.35, 0.85, 0.55], scale=0.05, size=(15, 5))
    data = np.clip(np.vstack([c1, c2, c3]), 0.0, 1.0).tolist()

    for method in ("kmeans", "gmm"):
        clusterer = BehaviourClusterer(method=method, n_clusters=3, random_state=42).fit(data)
        labels = clusterer.predict(data)
        probs = clusterer.predict_proba(data)
        sil = clusterer.silhouette(data)

        assert len(labels) == 45
        assert probs.shape == (45, 3)
        assert np.allclose(probs.sum(axis=1), 1.0, atol=1e-6)
        assert sil > 0.5


def test_player_profile_shrinkage_and_serialization() -> None:
    cfg = CaperConfig()
    profile = PlayerProfile(player_id="player_alpha", config=cfg)

    # Cold start: confidence is 0 -> shrunk estimates equal neutral prior.
    assert profile.overall_confidence == 0.0
    assert profile.shrunk_capability() == profile.capability

    strong_tel = _make_telemetry(
        damage_dealt=350.0,
        damage_received=15.0,
        offensive_actions=24,
        defensive_actions=6,
        evasive_actions=4,
        resources_consumed=10.0,
    )
    profile.update(strong_tel)
    assert profile.stats.total_encounters == 1
    assert profile.stats.completed_encounters == 1

    # After 1 encounter, shrunk capability stays closer to prior (0.5) than raw EWMA estimate.
    raw_c = profile.capability.combat_effectiveness
    shrunk_c = profile.shrunk_capability((0.5, 0.5, 0.5, 0.5)).combat_effectiveness
    assert abs(shrunk_c - 0.5) < abs(raw_c - 0.5) + 1e-9

    # Roundtrip serialization preserves state identically.
    payload = profile.to_dict()
    restored = PlayerProfile.from_dict(payload, config=cfg)
    assert restored.player_id == profile.player_id
    assert restored.stats.total_encounters == profile.stats.total_encounters
    assert restored.capability == profile.capability
    assert restored.behaviour == profile.behaviour
    assert restored.capability_confidence == profile.capability_confidence
