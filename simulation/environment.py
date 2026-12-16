"""Simulation world environment managing regions, archetypes, and transitions."""

from __future__ import annotations

import random
from typing import Sequence

from algorithm.generation.archetypes import ArchetypeLibrary, build_default_archetype_library
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from algorithm.world_model.region import RegionRegistry, build_default_region_registry


class SimulationEnvironment:
    """Manages regions, archetype specs, and per-player encounter histories."""

    def __init__(
        self,
        region_registry: RegionRegistry | None = None,
        archetype_library: ArchetypeLibrary | None = None,
    ) -> None:
        self.regions = region_registry or build_default_region_registry()
        self.library = archetype_library or build_default_archetype_library()

    def create_context(
        self,
        region_id: str,
        history: Sequence[EncounterHistoryEntry] | None = None,
        spawn_zone_id: str | None = None,
    ) -> WorldContext:
        region = self.regions.get(region_id)
        zone = spawn_zone_id or (region.spawn_zones[0].zone_id if region.spawn_zones else None)
        return WorldContext(region=region, history=list(history or []), spawn_zone_id=zone)

    def sample_region_sequence(
        self,
        n_steps: int,
        seed: int = 42,
        regions_subset: Sequence[str] | None = None,
        dwell_steps: int = 4,
    ) -> list[str]:
        """Generate a deterministic region traversal schedule simulating exploration."""
        available = list(regions_subset) if regions_subset else self.regions.list_ids()
        if not available:
            raise ValueError("No regions available for simulation.")
        rng = random.Random(seed)
        seq: list[str] = []
        current = rng.choice(available)
        for step in range(n_steps):
            if step > 0 and step % max(1, dwell_steps) == 0:
                choices = [r for r in available if r != current] or available
                current = rng.choice(choices)
            seq.append(current)
        return seq
