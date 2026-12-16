"""Deterministic constrained combinatorial candidate generator (Module D)."""

from __future__ import annotations

from dataclasses import dataclass
import random

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.world_model.context import WorldContext


@dataclass(frozen=True)
class RejectedCandidate:
    """Record of an invalid candidate and the reasons it was rejected."""

    composition: EncounterComposition
    reasons: tuple[str, ...]


@dataclass(frozen=True)
class CandidatePool:
    """Valid and rejected candidates generated for a world context."""

    valid: tuple[EncounterComposition, ...]
    rejected: tuple[RejectedCandidate, ...]


class CandidateGenerator:
    """Enumerates candidate enemy compositions under regional & design constraints."""

    def __init__(
        self,
        library: ArchetypeLibrary,
        constraint_engine: CompositionConstraintEngine | None = None,
    ) -> None:
        self.library = library
        self.constraint_engine = constraint_engine or CompositionConstraintEngine(library)

    def generate(
        self,
        context: WorldContext,
        seed: int | None = None,
        max_candidates: int | None = None,
        include_known_invalid_probes: bool = False,
    ) -> CandidatePool:
        """Generate all valid compositions for `context`, tracking any rejected ones.

        Uses deterministic enumeration over allowed regional archetypes within
        [min_enemies, max_enemies], assigning compatible regional factions.
        """
        region = context.region
        arch_ids = sorted(
            arch_id for arch_id in region.allowed_archetypes if arch_id in self.library
        )

        raw_combinations: list[dict[str, int]] = []
        self._enumerate_counts(
            arch_ids=arch_ids,
            idx=0,
            current={},
            remaining_max=region.max_enemies,
            min_total=region.min_enemies,
            max_total=region.max_enemies,
            caps=region.archetype_caps,
            out=raw_combinations,
        )

        # Optionally include a small diagnostic sample of un-capped or out-of-region
        # probes if callers want explicit rejected-candidate traces (default False keeps
        # generation compact; design-rule/difficulty/faction rejections still populate).
        if include_known_invalid_probes:
            for arch_id in self.library.list_ids():
                if arch_id not in region.allowed_archetypes:
                    raw_combinations.append({arch_id: max(1, region.min_enemies)})

        valid_list: list[EncounterComposition] = []
        rejected_list: list[RejectedCandidate] = []

        for counts in raw_combinations:
            faction_assignment = self._assign_compatible_factions(counts, context)
            comp = EncounterComposition(counts=counts, faction_assignment=faction_assignment)
            check = self.constraint_engine.validate(comp, context)
            if check.is_valid:
                valid_list.append(comp)
            else:
                rejected_list.append(RejectedCandidate(composition=comp, reasons=check.violations))

        if seed is not None and len(valid_list) > 1:
            rng = random.Random(seed)
            rng.shuffle(valid_list)

        if max_candidates is not None and max_candidates > 0:
            valid_list = valid_list[:max_candidates]

        return CandidatePool(
            valid=tuple(valid_list),
            rejected=tuple(rejected_list),
        )

    def _enumerate_counts(
        self,
        arch_ids: list[str],
        idx: int,
        current: dict[str, int],
        remaining_max: int,
        min_total: int,
        max_total: int,
        caps: dict[str, int],
        out: list[dict[str, int]],
    ) -> None:
        if idx == len(arch_ids):
            total = sum(current.values())
            if min_total <= total <= max_total:
                out.append(dict(current))
            return

        arch_id = arch_ids[idx]
        # Allow enumerating up to min(remaining_max, cap + 1) so cap rejections are observable
        # when cap < max_total, or strictly cap if small. Using cap directly keeps combinatorial
        # search fast while design/difficulty/faction checks still populate rejected records.
        arch_cap = caps.get(arch_id, max_total)
        upper = min(remaining_max, arch_cap)
        for cnt in range(0, upper + 1):
            if cnt > 0:
                current[arch_id] = cnt
            self._enumerate_counts(
                arch_ids=arch_ids,
                idx=idx + 1,
                current=current,
                remaining_max=remaining_max - cnt,
                min_total=min_total,
                max_total=max_total,
                caps=caps,
                out=out,
            )
            current.pop(arch_id, None)

    def _assign_compatible_factions(
        self,
        counts: dict[str, int],
        context: WorldContext,
    ) -> dict[str, str]:
        """Assign a valid, mutually compatible faction to each active archetype."""
        region = context.region
        active = sorted(k for k, v in counts.items() if v > 0 and k in self.library)
        if not active:
            return {}

        valid_per_arch: dict[str, list[str]] = {
            arch_id: [f for f in self.library.get(arch_id).factions if f in context.active_factions]
            for arch_id in active
        }
        if any(not facs for facs in valid_per_arch.values()):
            return {}

        # Prefer a single unified faction if one supports all archetypes.
        common = set(valid_per_arch[active[0]])
        for arch_id in active[1:]:
            common &= set(valid_per_arch[arch_id])
        if common:
            chosen = sorted(common)[0]
            return {arch_id: chosen for arch_id in active}

        # Otherwise find first compatible pairwise assignment.
        picked: dict[str, str] = {}

        def _dfs(pos: int) -> bool:
            if pos == len(active):
                return True
            arch_id = active[pos]
            for fac in valid_per_arch[arch_id]:
                if all(region.factions_compatible(fac, prev_fac) for prev_fac in picked.values()):
                    picked[arch_id] = fac
                    if _dfs(pos + 1):
                        return True
                    picked.pop(arch_id, None)
            return False

        return picked if _dfs(0) else {}
