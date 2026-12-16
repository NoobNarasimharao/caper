"""Unit tests for Module C (regions, WorldContext, hard/soft constraints)."""

from __future__ import annotations

import pytest

from algorithm.world_model import (
    ArchetypeConstraintInfo,
    EncounterHistoryEntry,
    WorldConstraintValidator,
    WorldContext,
    build_default_region_registry,
)


def _archetype_catalog() -> dict[str, ArchetypeConstraintInfo]:
    return {
        "scout": ArchetypeConstraintInfo(
            archetype_id="scout",
            difficulty_weight=0.20,
            combat_role="skirmisher_flanker",
            allowed_regions=("northern_forest", "rocky_mountains", "village_outskirts"),
            factions=("forest_raiders", "wild_stalkers", "iron_clans", "militia_deserters"),
            preferred_terrain="temperate_forest",
            mobility=0.90,
        ),
        "guard": ArchetypeConstraintInfo(
            archetype_id="guard",
            difficulty_weight=0.30,
            combat_role="frontline_guard",
            allowed_regions=("northern_forest", "rocky_mountains", "ancient_ruins", "village_outskirts"),
            factions=("forest_raiders", "iron_clans", "mountain_watch", "ruin_sentinels", "militia_deserters"),
            preferred_terrain="alpine_highland",
            mobility=0.50,
        ),
        "elite": ArchetypeConstraintInfo(
            archetype_id="elite",
            difficulty_weight=0.45,
            combat_role="heavy_tank",
            allowed_regions=("northern_forest", "rocky_mountains", "ancient_ruins"),
            factions=("wild_stalkers", "iron_clans", "ruin_sentinels", "oathbound_order"),
            preferred_terrain="monolithic_ruins",
            mobility=0.45,
        ),
        "commander": ArchetypeConstraintInfo(
            archetype_id="commander",
            difficulty_weight=0.60,
            combat_role="tactical_commander",
            allowed_regions=("rocky_mountains", "ancient_ruins"),
            factions=("iron_clans", "oathbound_order"),
            preferred_terrain="alpine_highland",
            mobility=0.55,
        ),
    }


def test_default_regions_configured_cleanly() -> None:
    registry = build_default_region_registry()
    ids = set(registry.list_ids())
    assert ids == {"northern_forest", "rocky_mountains", "ancient_ruins", "village_outskirts"}

    for region in registry.all():
        assert len(region.spawn_zones) >= 2
        assert region.min_enemies >= 1
        assert region.max_enemies >= region.min_enemies


def test_world_context_history_and_spawn_zone_validation() -> None:
    registry = build_default_region_registry()
    forest = registry.get("northern_forest")
    ruins = registry.get("ancient_ruins")

    with pytest.raises(ValueError):
        WorldContext(region=forest, spawn_zone_id="nonexistent_zone")

    with pytest.raises(ValueError):
        WorldContext(region=forest, active_factions_override=("ruin_sentinels",))

    ctx = WorldContext(region=forest, spawn_zone_id="nf_trail_north")
    ctx.record_encounter(EncounterHistoryEntry("e1", ruins.region_id, {"guard": 2}))
    ctx.record_encounter(EncounterHistoryEntry("e2", forest.region_id, {"scout": 2, "guard": 1}))

    assert len(ctx.recent_history(window=10, region_only=False)) == 2
    forest_only = ctx.recent_history(window=10, region_only=True)
    assert len(forest_only) == 1
    assert forest_only[0].encounter_id == "e2"


def test_hard_constraints_reject_invalid_archetypes_counts_caps_and_factions() -> None:
    registry = build_default_region_registry()
    catalog = _archetype_catalog()
    validator = WorldConstraintValidator()

    forest_ctx = WorldContext(region=registry.get("northern_forest"))
    # Commander is unavailable in northern_forest.
    res_cmd = validator.validate({"commander": 1, "scout": 1}, catalog, forest_ctx)
    assert not res_cmd.is_valid
    assert any("commander" in v for v in res_cmd.violations)

    # Below min_enemies (2).
    res_small = validator.validate({"scout": 1}, catalog, forest_ctx)
    assert not res_small.is_valid
    assert any("below_min_enemies" in v for v in res_small.violations)

    # Exceeds archetype cap (elite cap=1 in northern_forest).
    res_cap = validator.validate({"elite": 2}, catalog, forest_ctx)
    assert not res_cap.is_valid
    assert any("archetype_cap_exceeded:elite" in v for v in res_cap.violations)

    # Incompatible mixed factions when explicitly chosen in non-mixed region.
    res_fac = validator.validate(
        {"scout": 1, "elite": 1},
        catalog,
        forest_ctx,
        chosen_factions={"scout": "forest_raiders", "elite": "wild_stalkers"},
    )
    assert not res_fac.is_valid
    assert any("incompatible_factions" in v for v in res_fac.violations)


def test_valid_compositions_pass_and_score_terrain_affinity() -> None:
    registry = build_default_region_registry()
    catalog = _archetype_catalog()
    validator = WorldConstraintValidator()

    forest_ctx = WorldContext(region=registry.get("northern_forest"))
    valid_forest = validator.validate(
        {"scout": 2, "guard": 1},
        catalog,
        forest_ctx,
        chosen_factions={"scout": "forest_raiders", "guard": "forest_raiders"},
    )
    assert valid_forest.is_valid
    assert valid_forest.violations == ()
    assert 0.0 <= valid_forest.soft_affinity <= 1.0

    # Ancient ruins permits compatible mixed factions (ruin_sentinels + oathbound_order).
    ruins_ctx = WorldContext(region=registry.get("ancient_ruins"))
    valid_ruins = validator.validate(
        {"guard": 1, "elite": 1, "commander": 1},
        catalog,
        ruins_ctx,
        chosen_factions={"guard": "ruin_sentinels", "elite": "ruin_sentinels", "commander": "oathbound_order"},
    )
    assert valid_ruins.is_valid
    assert 0.0 <= valid_ruins.soft_affinity <= 1.0
