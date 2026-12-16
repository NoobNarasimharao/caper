"""WorldContext W(t) = [G, T, F, H] and encounter history management."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone

from algorithm.world_model.region import RegionConfig, TerrainCharacteristics


@dataclass(frozen=True)
class EncounterHistoryEntry:
    """Immutable record of a previously generated/executed encounter."""

    encounter_id: str
    region_id: str
    composition: dict[str, int]
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    predicted_difficulty: float | None = None
    completed: bool | None = None
    player_survived: bool | None = None
    algorithm_version: str | None = None

    @property
    def total_enemies(self) -> int:
        return sum(self.composition.values())


class WorldContext:
    """Represents current world state W(t) = [G, T, F, H]."""

    def __init__(
        self,
        region: RegionConfig,
        history: list[EncounterHistoryEntry] | None = None,
        spawn_zone_id: str | None = None,
        active_factions_override: tuple[str, ...] | None = None,
    ) -> None:
        self.region = region
        self._history: list[EncounterHistoryEntry] = list(history or [])
        self.spawn_zone_id = spawn_zone_id
        if spawn_zone_id is not None:
            valid_zones = {z.zone_id for z in region.spawn_zones}
            if valid_zones and spawn_zone_id not in valid_zones:
                raise ValueError(
                    f"spawn_zone_id {spawn_zone_id!r} not found in region {region.region_id!r}."
                )
        if active_factions_override is not None:
            invalid = [f for f in active_factions_override if not region.supports_faction(f)]
            if invalid:
                raise ValueError(
                    f"Override factions {invalid} are not available in region {region.region_id!r}."
                )
            self.active_factions = active_factions_override
        else:
            self.active_factions = region.available_factions

    @property
    def region_id(self) -> str:
        """Geographical region identifier G."""
        return self.region.region_id

    @property
    def terrain(self) -> TerrainCharacteristics:
        """Terrain/environmental descriptors T."""
        return self.region.terrain

    @property
    def allowed_archetypes(self) -> tuple[str, ...]:
        """Available enemy archetypes F in current region."""
        return self.region.allowed_archetypes

    @property
    def history(self) -> list[EncounterHistoryEntry]:
        """Encounter history H (oldest to newest)."""
        return list(self._history)

    def recent_history(self, window: int = 10, region_only: bool = False) -> list[EncounterHistoryEntry]:
        """Return up to `window` most recent encounter entries."""
        if window <= 0:
            return []
        entries = (
            [h for h in self._history if h.region_id == self.region.region_id]
            if region_only
            else self._history
        )
        return entries[-window:]

    def record_encounter(self, entry: EncounterHistoryEntry) -> None:
        """Append an encounter record to W(t)'s history H."""
        self._history.append(entry)
