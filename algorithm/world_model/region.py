"""Region definitions, terrain profiles, spawn zones, and regional rules."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class TerrainCharacteristics:
    """Normalized [0, 1] environmental attributes of a region."""

    foliage_density: float
    elevation_variance: float
    chokepoint_factor: float
    visibility: float
    cover_density: float

    def __post_init__(self) -> None:
        for name in (
            "foliage_density",
            "elevation_variance",
            "chokepoint_factor",
            "visibility",
            "cover_density",
        ):
            val = getattr(self, name)
            if not 0.0 <= val <= 1.0:
                raise ValueError(f"Terrain attribute {name} must be in [0.0, 1.0], got {val}.")


@dataclass(frozen=True)
class SpawnZone:
    """Designated ambient encounter spawn zone inside a region."""

    zone_id: str
    label: str
    center: tuple[float, float, float]
    radius: float = 12.0
    max_spawn_points: int = 6

    def __post_init__(self) -> None:
        if not self.zone_id.strip():
            raise ValueError("zone_id must be non-empty.")
        if self.radius <= 0.0:
            raise ValueError("SpawnZone radius must be positive.")
        if self.max_spawn_points <= 0:
            raise ValueError("max_spawn_points must be positive.")


@dataclass(frozen=True)
class RegionConfig:
    """Complete contextual definition of an open-world game region."""

    region_id: str
    display_name: str
    environment_type: str
    terrain: TerrainCharacteristics
    available_factions: tuple[str, ...]
    allowed_archetypes: tuple[str, ...]
    min_enemies: int
    max_enemies: int
    min_difficulty: float
    max_difficulty: float
    spawn_zones: tuple[SpawnZone, ...]
    archetype_caps: dict[str, int] = field(default_factory=dict)
    preferred_archetypes: tuple[str, ...] = ()
    allow_mixed_factions: bool = False
    compatible_faction_pairs: tuple[tuple[str, str], ...] = ()
    default_prior_difficulty: float = 0.45

    def __post_init__(self) -> None:
        if not self.region_id.strip():
            raise ValueError("region_id must be non-empty.")
        if self.min_enemies < 1:
            raise ValueError("min_enemies must be >= 1.")
        if self.max_enemies < self.min_enemies:
            raise ValueError("max_enemies must be >= min_enemies.")
        if self.min_difficulty < 0.0 or self.max_difficulty < self.min_difficulty:
            raise ValueError("Invalid difficulty bounds for region.")
        if not self.allowed_archetypes:
            raise ValueError("Region must allow at least one enemy archetype.")
        if not self.available_factions:
            raise ValueError("Region must specify at least one available faction.")

    def supports_archetype(self, archetype_id: str) -> bool:
        return archetype_id in self.allowed_archetypes

    def supports_faction(self, faction_id: str) -> bool:
        return faction_id in self.available_factions

    def factions_compatible(self, faction_a: str, faction_b: str) -> bool:
        if faction_a == faction_b:
            return True
        if self.allow_mixed_factions:
            return True
        pair = (faction_a, faction_b)
        rev = (faction_b, faction_a)
        return pair in self.compatible_faction_pairs or rev in self.compatible_faction_pairs


class RegionRegistry:
    """In-memory configurable registry of open-world regions."""

    def __init__(self, regions: dict[str, RegionConfig] | None = None) -> None:
        self._regions: dict[str, RegionConfig] = dict(regions or {})

    def register(self, region: RegionConfig) -> None:
        self._regions[region.region_id] = region

    def get(self, region_id: str) -> RegionConfig:
        if region_id not in self._regions:
            raise KeyError(f"Unknown region_id: {region_id!r}")
        return self._regions[region_id]

    def list_ids(self) -> list[str]:
        return list(self._regions.keys())

    def all(self) -> list[RegionConfig]:
        return list(self._regions.values())

    def __contains__(self, region_id: str) -> bool:
        return region_id in self._regions


def build_default_region_registry() -> RegionRegistry:
    """Create the four canonical prototype open-world regions for CAPER."""
    regions = {
        "northern_forest": RegionConfig(
            region_id="northern_forest",
            display_name="Northern Forest",
            environment_type="temperate_forest",
            terrain=TerrainCharacteristics(
                foliage_density=0.85,
                elevation_variance=0.35,
                chokepoint_factor=0.45,
                visibility=0.45,
                cover_density=0.80,
            ),
            available_factions=("forest_raiders", "wild_stalkers"),
            allowed_archetypes=("scout", "guard", "elite"),
            min_enemies=2,
            max_enemies=4,
            min_difficulty=0.15,
            max_difficulty=0.75,
            spawn_zones=(
                SpawnZone("nf_trail_north", "North Trail Clearing", (18.0, 0.0, 42.0), radius=14.0, max_spawn_points=5),
                SpawnZone("nf_grove_east", "Mossy Grove", (46.0, 0.0, 12.0), radius=12.0, max_spawn_points=4),
            ),
            archetype_caps={"scout": 3, "guard": 2, "elite": 1},
            preferred_archetypes=("scout", "guard"),
            allow_mixed_factions=False,
            default_prior_difficulty=0.35,
        ),
        "rocky_mountains": RegionConfig(
            region_id="rocky_mountains",
            display_name="Rocky Mountains",
            environment_type="alpine_highland",
            terrain=TerrainCharacteristics(
                foliage_density=0.20,
                elevation_variance=0.90,
                chokepoint_factor=0.75,
                visibility=0.70,
                cover_density=0.55,
            ),
            available_factions=("iron_clans", "mountain_watch"),
            allowed_archetypes=("scout", "guard", "elite", "commander"),
            min_enemies=2,
            max_enemies=5,
            min_difficulty=0.30,
            max_difficulty=0.95,
            spawn_zones=(
                SpawnZone("rm_ridge_pass", "Highland Ridge Pass", (120.0, 8.0, 85.0), radius=15.0, max_spawn_points=6),
                SpawnZone("rm_crag_ledge", "Crag Outpost", (155.0, 12.0, 110.0), radius=13.0, max_spawn_points=5),
            ),
            archetype_caps={"scout": 3, "guard": 3, "elite": 2, "commander": 1},
            preferred_archetypes=("guard", "elite"),
            allow_mixed_factions=False,
            default_prior_difficulty=0.55,
        ),
        "ancient_ruins": RegionConfig(
            region_id="ancient_ruins",
            display_name="Ancient Ruins",
            environment_type="monolithic_ruins",
            terrain=TerrainCharacteristics(
                foliage_density=0.30,
                elevation_variance=0.50,
                chokepoint_factor=0.65,
                visibility=0.60,
                cover_density=0.75,
            ),
            available_factions=("ruin_sentinels", "oathbound_order"),
            allowed_archetypes=("guard", "elite", "commander"),
            min_enemies=2,
            max_enemies=4,
            min_difficulty=0.40,
            max_difficulty=1.00,
            spawn_zones=(
                SpawnZone("ar_courtyard", "Sunken Courtyard", (-75.0, 2.0, 95.0), radius=16.0, max_spawn_points=5),
                SpawnZone("ar_colonnade", "Broken Colonnade", (-102.0, 2.0, 130.0), radius=12.0, max_spawn_points=4),
            ),
            archetype_caps={"guard": 3, "elite": 2, "commander": 1},
            preferred_archetypes=("elite", "commander"),
            allow_mixed_factions=True,
            compatible_faction_pairs=(("ruin_sentinels", "oathbound_order"),),
            default_prior_difficulty=0.65,
        ),
        "village_outskirts": RegionConfig(
            region_id="village_outskirts",
            display_name="Village Outskirts",
            environment_type="rural_settlement_border",
            terrain=TerrainCharacteristics(
                foliage_density=0.40,
                elevation_variance=0.15,
                chokepoint_factor=0.30,
                visibility=0.85,
                cover_density=0.40,
            ),
            available_factions=("forest_raiders", "militia_deserters"),
            allowed_archetypes=("scout", "guard"),
            min_enemies=1,
            max_enemies=4,
            min_difficulty=0.10,
            max_difficulty=0.55,
            spawn_zones=(
                SpawnZone("vo_south_road", "South Road Crossing", (10.0, 0.0, -55.0), radius=14.0, max_spawn_points=4),
                SpawnZone("vo_mill_field", "Old Mill Perimeter", (-28.0, 0.0, -40.0), radius=14.0, max_spawn_points=4),
            ),
            archetype_caps={"scout": 3, "guard": 2},
            preferred_archetypes=("scout", "guard"),
            allow_mixed_factions=False,
            default_prior_difficulty=0.30,
        ),
    }
    return RegionRegistry(regions)
