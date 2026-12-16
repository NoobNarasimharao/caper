"""Configurable enemy archetype library (Module D)."""

from __future__ import annotations

from dataclasses import dataclass, field

from algorithm.world_model.constraints import ArchetypeConstraintInfo


@dataclass(frozen=True)
class EnemyArchetype:
    """Configurable definition of an enemy archetype."""

    archetype_id: str
    display_name: str
    difficulty_weight: float
    combat_role: str
    max_health: float
    attack_damage: float
    movement_speed: float
    attack_range: float
    allowed_regions: tuple[str, ...]
    factions: tuple[str, ...]
    behaviour_config: dict[str, float] = field(default_factory=dict)
    unity_prefab: str = ""
    preferred_terrain: str = "any"
    mobility: float = 0.5

    def __post_init__(self) -> None:
        if not self.archetype_id.strip():
            raise ValueError("archetype_id must be non-empty.")
        if self.difficulty_weight <= 0.0:
            raise ValueError("difficulty_weight must be positive.")
        if self.max_health <= 0.0 or self.attack_damage < 0.0 or self.movement_speed <= 0.0:
            raise ValueError("Invalid health, damage, or movement_speed for EnemyArchetype.")

    def to_constraint_info(self) -> ArchetypeConstraintInfo:
        return ArchetypeConstraintInfo(
            archetype_id=self.archetype_id,
            difficulty_weight=self.difficulty_weight,
            combat_role=self.combat_role,
            allowed_regions=self.allowed_regions,
            factions=self.factions,
            preferred_terrain=self.preferred_terrain,
            mobility=self.mobility,
        )

    def to_dict(self) -> dict[str, object]:
        return {
            "archetype_id": self.archetype_id,
            "display_name": self.display_name,
            "difficulty_weight": self.difficulty_weight,
            "combat_role": self.combat_role,
            "max_health": self.max_health,
            "attack_damage": self.attack_damage,
            "movement_speed": self.movement_speed,
            "attack_range": self.attack_range,
            "allowed_regions": list(self.allowed_regions),
            "factions": list(self.factions),
            "behaviour_config": dict(self.behaviour_config),
            "unity_prefab": self.unity_prefab,
            "preferred_terrain": self.preferred_terrain,
            "mobility": self.mobility,
        }


class ArchetypeLibrary:
    """Registry of configurable enemy archetypes."""

    def __init__(self, archetypes: dict[str, EnemyArchetype] | None = None) -> None:
        self._archetypes: dict[str, EnemyArchetype] = dict(archetypes or {})

    def register(self, archetype: EnemyArchetype) -> None:
        self._archetypes[archetype.archetype_id] = archetype

    def get(self, archetype_id: str) -> EnemyArchetype:
        if archetype_id not in self._archetypes:
            raise KeyError(f"Unknown archetype_id: {archetype_id!r}")
        return self._archetypes[archetype_id]

    def list_ids(self) -> list[str]:
        return sorted(self._archetypes.keys())

    def all(self) -> list[EnemyArchetype]:
        return [self._archetypes[k] for k in self.list_ids()]

    def constraint_map(self) -> dict[str, ArchetypeConstraintInfo]:
        return {k: v.to_constraint_info() for k, v in self._archetypes.items()}

    def __contains__(self, archetype_id: str) -> bool:
        return archetype_id in self._archetypes


def build_default_archetype_library() -> ArchetypeLibrary:
    """Create the four canonical fictional enemy archetypes for CAPER."""
    archetypes = {
        "scout": EnemyArchetype(
            archetype_id="scout",
            display_name="Outrider Scout",
            difficulty_weight=0.18,
            combat_role="skirmisher_flanker",
            max_health=70.0,
            attack_damage=11.0,
            movement_speed=5.4,
            attack_range=2.2,
            allowed_regions=("northern_forest", "rocky_mountains", "village_outskirts"),
            factions=("forest_raiders", "wild_stalkers", "iron_clans", "militia_deserters"),
            behaviour_config={
                "aggression": 0.72,
                "flank_tendency": 0.85,
                "guard_tendency": 0.15,
                "dodge_tendency": 0.65,
            },
            unity_prefab="Prefabs/Enemies/Enemy_Scout",
            preferred_terrain="temperate_forest",
            mobility=0.90,
        ),
        "guard": EnemyArchetype(
            archetype_id="guard",
            display_name="Vanguard Guard",
            difficulty_weight=0.28,
            combat_role="frontline_guard",
            max_health=115.0,
            attack_damage=15.0,
            movement_speed=3.8,
            attack_range=2.4,
            allowed_regions=("northern_forest", "rocky_mountains", "ancient_ruins", "village_outskirts"),
            factions=(
                "forest_raiders",
                "iron_clans",
                "mountain_watch",
                "ruin_sentinels",
                "militia_deserters",
            ),
            behaviour_config={
                "aggression": 0.45,
                "flank_tendency": 0.25,
                "guard_tendency": 0.80,
                "dodge_tendency": 0.20,
            },
            unity_prefab="Prefabs/Enemies/Enemy_Guard",
            preferred_terrain="alpine_highland",
            mobility=0.50,
        ),
        "elite": EnemyArchetype(
            archetype_id="elite",
            display_name="Oathbreaker Elite",
            difficulty_weight=0.42,
            combat_role="heavy_tank",
            max_health=185.0,
            attack_damage=24.0,
            movement_speed=3.5,
            attack_range=2.8,
            allowed_regions=("northern_forest", "rocky_mountains", "ancient_ruins"),
            factions=("wild_stalkers", "iron_clans", "ruin_sentinels", "oathbound_order"),
            behaviour_config={
                "aggression": 0.70,
                "flank_tendency": 0.30,
                "guard_tendency": 0.60,
                "dodge_tendency": 0.35,
            },
            unity_prefab="Prefabs/Enemies/Enemy_Elite",
            preferred_terrain="monolithic_ruins",
            mobility=0.45,
        ),
        "commander": EnemyArchetype(
            archetype_id="commander",
            display_name="Warband Commander",
            difficulty_weight=0.56,
            combat_role="tactical_commander",
            max_health=240.0,
            attack_damage=28.0,
            movement_speed=4.1,
            attack_range=3.0,
            allowed_regions=("rocky_mountains", "ancient_ruins"),
            factions=("iron_clans", "oathbound_order"),
            behaviour_config={
                "aggression": 0.62,
                "flank_tendency": 0.40,
                "guard_tendency": 0.65,
                "dodge_tendency": 0.45,
                "command_aura": 0.85,
            },
            unity_prefab="Prefabs/Enemies/Enemy_Commander",
            preferred_terrain="alpine_highland",
            mobility=0.55,
        ),
    }
    return ArchetypeLibrary(archetypes)
