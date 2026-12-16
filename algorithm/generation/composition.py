"""Encounter composition data structure and vector conversions."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Sequence

from algorithm.generation.archetypes import ArchetypeLibrary


@dataclass(frozen=True)
class EncounterComposition:
    """Canonical immutable representation of an enemy group composition."""

    counts: dict[str, int]
    faction_assignment: dict[str, str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        cleaned = {k: int(v) for k, v in sorted(self.counts.items()) if int(v) > 0}
        object.__setattr__(self, "counts", cleaned)
        cleaned_factions = {k: str(v) for k, v in sorted(self.faction_assignment.items()) if k in cleaned}
        object.__setattr__(self, "faction_assignment", cleaned_factions)

    @property
    def total_enemies(self) -> int:
        return sum(self.counts.values())

    @property
    def unique_archetypes(self) -> int:
        return len(self.counts)

    @property
    def signature(self) -> str:
        """Deterministic canonical identifier string, e.g. 'elite:1|guard:2'."""
        if not self.counts:
            return "empty"
        return "|".join(f"{k}:{self.counts[k]}" for k in sorted(self.counts))

    def to_count_vector(self, archetype_order: Sequence[str]) -> list[float]:
        """Return ordered count vector aligned to `archetype_order`."""
        return [float(self.counts.get(arch_id, 0)) for arch_id in archetype_order]

    def base_difficulty_sum(self, library: ArchetypeLibrary) -> float:
        """Raw sum of archetype difficulty weights."""
        return sum(library.get(arch_id).difficulty_weight * cnt for arch_id, cnt in self.counts.items())

    def role_distribution(self, library: ArchetypeLibrary) -> dict[str, int]:
        """Count enemies grouped by combat_role."""
        roles: dict[str, int] = {}
        for arch_id, cnt in self.counts.items():
            role = library.get(arch_id).combat_role
            roles[role] = roles.get(role, 0) + cnt
        return roles

    @classmethod
    def from_mapping(
        cls,
        counts: Mapping[str, int],
        faction_assignment: Mapping[str, str] | None = None,
    ) -> EncounterComposition:
        return cls(
            counts=dict(counts),
            faction_assignment=dict(faction_assignment or {}),
        )
