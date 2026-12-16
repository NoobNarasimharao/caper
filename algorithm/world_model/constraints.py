"""Hard and soft contextual constraint validation for Module C."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping

from algorithm.world_model.context import WorldContext


@dataclass(frozen=True)
class ArchetypeConstraintInfo:
    """Minimal enemy-archetype metadata required for contextual validation."""

    archetype_id: str
    difficulty_weight: float
    combat_role: str
    allowed_regions: tuple[str, ...]
    factions: tuple[str, ...]
    preferred_terrain: str = "any"
    mobility: float = 0.5


@dataclass(frozen=True)
class ConstraintCheckResult:
    """Outcome of validating a candidate composition against W(t)."""

    is_valid: bool
    soft_affinity: float
    violations: tuple[str, ...] = field(default_factory=tuple)


class WorldConstraintValidator:
    """Validates candidate compositions against hard regional/faction/size rules."""

    def validate(
        self,
        composition: Mapping[str, int],
        archetypes: Mapping[str, ArchetypeConstraintInfo],
        context: WorldContext,
        chosen_factions: Mapping[str, str] | None = None,
    ) -> ConstraintCheckResult:
        """Check hard constraints and compute soft terrain/ecological affinity Qc in [0, 1]."""
        region = context.region
        violations: list[str] = []

        # 1. Non-negative counts and total enemy-count bounds.
        for arch_id, count in composition.items():
            if count < 0:
                violations.append(f"negative_count:{arch_id}")

        active_items = {k: v for k, v in composition.items() if v > 0}
        total_enemies = sum(active_items.values())
        if total_enemies < region.min_enemies:
            violations.append(f"below_min_enemies:{total_enemies}<{region.min_enemies}")
        if total_enemies > region.max_enemies:
            violations.append(f"above_max_enemies:{total_enemies}>{region.max_enemies}")

        if not active_items:
            violations.append("empty_composition")
            return ConstraintCheckResult(is_valid=False, soft_affinity=0.0, violations=tuple(violations))

        # 2. Archetype existence, region availability, caps, and difficulty sum.
        total_difficulty = 0.0
        selected_factions: set[str] = set()
        for arch_id, count in active_items.items():
            if arch_id not in archetypes:
                violations.append(f"unknown_archetype:{arch_id}")
                continue
            info = archetypes[arch_id]

            if not region.supports_archetype(arch_id):
                violations.append(f"region_disallows_archetype:{arch_id}")
            if info.allowed_regions and region.region_id not in info.allowed_regions:
                violations.append(f"archetype_disallows_region:{arch_id}@{region.region_id}")

            cap = region.archetype_caps.get(arch_id)
            if cap is not None and count > cap:
                violations.append(f"archetype_cap_exceeded:{arch_id}:{count}>{cap}")

            # Check faction intersection with context's active factions.
            valid_factions = [f for f in info.factions if f in context.active_factions]
            if not valid_factions:
                violations.append(f"no_valid_faction_in_region:{arch_id}")
            else:
                if chosen_factions and arch_id in chosen_factions:
                    chosen = chosen_factions[arch_id]
                    if chosen not in valid_factions:
                        violations.append(f"invalid_chosen_faction:{arch_id}:{chosen}")
                    else:
                        selected_factions.add(chosen)
                else:
                    # Pick the first compatible faction available in context.
                    selected_factions.add(valid_factions[0])

            total_difficulty += info.difficulty_weight * count

        # 3. Regional difficulty bounds (on normalized [0, 1] difficulty weight scale).
        # We evaluate raw weight sum against regional limits if max_difficulty > 1 or scaled.
        # Archetype weights typically live in [0.10, 0.45] so sums of 1..5 enemies lie in [0.1, ~1.8],
        # normalized cleanly by region max_possible_weight or direct weight bounds.
        # Keep raw weight check against normalized scale: scale = sum / max(region.max_enemies * 0.40, 1.0)
        normalized_diff = min(1.0, total_difficulty / max(region.max_enemies * 0.40, 1.0))
        if normalized_diff < region.min_difficulty - 1e-9:
            violations.append(
                f"below_min_difficulty:{normalized_diff:.3f}<{region.min_difficulty:.3f}"
            )
        if normalized_diff > region.max_difficulty + 1e-9:
            violations.append(
                f"above_max_difficulty:{normalized_diff:.3f}>{region.max_difficulty:.3f}"
            )

        # 4. Cross-faction compatibility check across chosen factions.
        # When explicit chosen_factions are not passed, verify at least one valid compatible
        # faction assignment exists across active archetypes.
        if chosen_factions is not None:
            faction_list = sorted(selected_factions)
            for i in range(len(faction_list)):
                for j in range(i + 1, len(faction_list)):
                    if not region.factions_compatible(faction_list[i], faction_list[j]):
                        violations.append(
                            f"incompatible_factions:{faction_list[i]}+{faction_list[j]}"
                        )
        else:
            if not self._exists_compatible_faction_assignment(
                active_items=active_items,
                archetypes=archetypes,
                context=context,
            ):
                violations.append("no_compatible_faction_assignment")

        if violations:
            return ConstraintCheckResult(
                is_valid=False,
                soft_affinity=0.0,
                violations=tuple(violations),
            )

        soft_affinity = self._compute_soft_affinity(active_items, archetypes, context)
        return ConstraintCheckResult(
            is_valid=True,
            soft_affinity=soft_affinity,
            violations=(),
        )

    @staticmethod
    def _exists_compatible_faction_assignment(
        active_items: Mapping[str, int],
        archetypes: Mapping[str, ArchetypeConstraintInfo],
        context: WorldContext,
    ) -> bool:
        region = context.region
        candidate_sets: list[list[str]] = []
        for arch_id in active_items:
            info = archetypes.get(arch_id)
            if info is None:
                return False
            valid = [f for f in info.factions if f in context.active_factions]
            if not valid:
                return False
            candidate_sets.append(valid)

        # Check if a single shared faction covers all archetypes (always compatible).
        common = set(candidate_sets[0])
        for s in candidate_sets[1:]:
            common &= set(s)
        if common:
            return True

        # Otherwise verify pairwise compatibility for at least one selection via DFS.
        def _backtrack(idx: int, picked: list[str]) -> bool:
            if idx == len(candidate_sets):
                return True
            for fac in candidate_sets[idx]:
                if all(region.factions_compatible(fac, prev) for prev in picked):
                    picked.append(fac)
                    if _backtrack(idx + 1, picked):
                        return True
                    picked.pop()
            return False

        return _backtrack(0, [])

    @staticmethod
    def _compute_soft_affinity(
        active_items: Mapping[str, int],
        archetypes: Mapping[str, ArchetypeConstraintInfo],
        context: WorldContext,
    ) -> float:
        """Score ecological/terrain fit Qc in [0, 1] for a valid composition."""
        region = context.region
        terrain = region.terrain
        total = max(sum(active_items.values()), 1)

        preferred_hits = sum(
            count for arch_id, count in active_items.items() if arch_id in region.preferred_archetypes
        )
        preferred_ratio = preferred_hits / total

        terrain_scores: list[float] = []
        for arch_id, count in active_items.items():
            info = archetypes[arch_id]
            # High mobility/flankers thrive in foliage & cover; heavy frontliners thrive in chokepoints.
            role = info.combat_role.lower()
            if "flanker" in role or "scout" in role or "skirmish" in role:
                fit = 0.55 * terrain.foliage_density + 0.45 * terrain.cover_density
            elif "tank" in role or "frontline" in role or "guard" in role:
                fit = 0.55 * terrain.chokepoint_factor + 0.45 * (1.0 - 0.5 * terrain.foliage_density)
            elif "leader" in role or "commander" in role:
                fit = 0.50 * terrain.visibility + 0.50 * terrain.elevation_variance
            else:
                fit = 0.65
            if info.preferred_terrain != "any" and info.preferred_terrain == region.environment_type:
                fit = min(1.0, fit + 0.20)
            terrain_scores.extend([fit] * count)

        mean_terrain_fit = sum(terrain_scores) / len(terrain_scores)
        affinity = 0.45 * preferred_ratio + 0.55 * mean_terrain_fit
        return max(0.0, min(1.0, affinity))
