"""Encounter-design and contextual constraint validator (Module D + C bridge)."""

from __future__ import annotations

from dataclasses import dataclass, field

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.world_model.constraints import ConstraintCheckResult, WorldConstraintValidator
from algorithm.world_model.context import WorldContext


@dataclass(frozen=True)
class EncounterDesignRules:
    """Configurable encounter-design sanity rules independent of region bounds."""

    require_subordinate_for_commander: bool = True
    max_unique_archetypes: int = 4


class CompositionConstraintEngine:
    """Combines world-context hard/soft checks with encounter-design rules."""

    def __init__(
        self,
        library: ArchetypeLibrary,
        design_rules: EncounterDesignRules | None = None,
    ) -> None:
        self.library = library
        self.design_rules = design_rules or EncounterDesignRules()
        self._world_validator = WorldConstraintValidator()
        self._constraint_map = library.constraint_map()

    def refresh_library(self) -> None:
        self._constraint_map = self.library.constraint_map()

    def validate(
        self,
        composition: EncounterComposition,
        context: WorldContext,
    ) -> ConstraintCheckResult:
        """Validate world rules + encounter design rules."""
        chosen_factions = composition.faction_assignment if composition.faction_assignment else None
        world_res = self._world_validator.validate(
            composition=composition.counts,
            archetypes=self._constraint_map,
            context=context,
            chosen_factions=chosen_factions,
        )
        violations = list(world_res.violations)

        # Encounter-design check 1: Commander requires at least one non-commander unit.
        if (
            self.design_rules.require_subordinate_for_commander
            and composition.counts.get("commander", 0) > 0
            and composition.total_enemies <= composition.counts.get("commander", 0)
        ):
            violations.append("commander_without_subordinates")

        # Encounter-design check 2: Unique archetype cap.
        if composition.unique_archetypes > self.design_rules.max_unique_archetypes:
            violations.append(
                f"too_many_unique_archetypes:{composition.unique_archetypes}>{self.design_rules.max_unique_archetypes}"
            )

        if violations:
            return ConstraintCheckResult(
                is_valid=False,
                soft_affinity=0.0,
                violations=tuple(dict.fromkeys(violations)),
            )
        return world_res
