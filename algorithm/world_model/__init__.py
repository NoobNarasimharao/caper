"""World-context modelling and contextual constraint validation (Module C)."""

from algorithm.world_model.constraints import (
    ArchetypeConstraintInfo,
    ConstraintCheckResult,
    WorldConstraintValidator,
)
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from algorithm.world_model.region import (
    RegionConfig,
    RegionRegistry,
    SpawnZone,
    TerrainCharacteristics,
    build_default_region_registry,
)

__all__ = [
    "ArchetypeConstraintInfo",
    "ConstraintCheckResult",
    "EncounterHistoryEntry",
    "RegionConfig",
    "RegionRegistry",
    "SpawnZone",
    "TerrainCharacteristics",
    "WorldConstraintValidator",
    "WorldContext",
    "build_default_region_registry",
]
