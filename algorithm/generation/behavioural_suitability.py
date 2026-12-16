"""Module E2: Behavioural suitability B(E, P) without simplistic playstyle punishment."""

from __future__ import annotations

from typing import Protocol

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.behaviour import BehaviourVector


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


class BehaviouralScorerProtocol(Protocol):
    """Extension interface for replacing the rule-based scorer with a learned model."""

    def score(self, composition: EncounterComposition, behaviour: BehaviourVector) -> float: ...


class BehaviouralSuitabilityEvaluator:
    """Evaluates whether an encounter offers engaging tactical fit for player behaviour.

    Avoids punitive hard-countering of preferred playstyles; instead balances
    complementary tactical interactions (e.g., flankers + anchors for aggressive
    players, steady shields + light flank probes for defensive players).
    """

    def __init__(
        self,
        library: ArchetypeLibrary,
        learned_scorer: BehaviouralScorerProtocol | None = None,
    ) -> None:
        self.library = library
        self.learned_scorer = learned_scorer

    def evaluate(
        self,
        composition: EncounterComposition,
        behaviour: BehaviourVector,
    ) -> float:
        if self.learned_scorer is not None:
            return _clamp01(self.learned_scorer.score(composition, behaviour))

        total = max(composition.total_enemies, 1)
        flank_share = 0.0
        guard_share = 0.0
        elite_share = 0.0
        commander_share = 0.0

        for arch_id, count in composition.counts.items():
            arch = self.library.get(arch_id)
            role = arch.combat_role.lower()
            frac = count / total
            if "scout" in role or "flanker" in role or "skirmish" in role:
                flank_share += frac
            elif "guard" in role or "frontline" in role:
                guard_share += frac
            elif "tank" in role or "heavy" in role or "elite" in role:
                elite_share += frac
            elif "commander" in role or "leader" in role:
                commander_share += frac

        # Diversity of roles inside the encounter itself (mixed squads read better tactically).
        active_role_buckets = sum(1 for s in (flank_share, guard_share, elite_share, commander_share) if s > 0.0)
        squad_synergy = min(1.0, active_role_buckets / 2.5)

        # Complementary tactical engagement scores per tendency:
        # 1. Aggressive players enjoy crisp guard+flank counterplay, not pure passive attrition walls.
        agg_fit = 0.50 * min(1.0, guard_share + 0.7 * flank_share) + 0.50 * (1.0 - max(0.0, elite_share - 0.6))

        # 2. Defensive players enjoy readable frontline duels (guards/elites) with moderate flank pressure.
        def_fit = 0.55 * min(1.0, guard_share + 0.8 * elite_share) + 0.45 * (1.0 - abs(flank_share - 0.25))

        # 3. Balanced players thrive on multi-role combined-arms squads.
        bal_fit = squad_synergy

        # 4. Evasive players thrive in dynamic mobile skirmishes rather than slow multi-tank corridors.
        eva_fit = 0.60 * min(1.0, flank_share + 0.6 * guard_share) + 0.40 * (1.0 - 0.6 * elite_share)

        # 5. Resource-conscious players benefit from compact, high-clarity encounters over huge attrition swarms.
        compactness = _clamp01(1.0 - max(0, total - 2) * 0.20)
        res_fit = 0.60 * compactness + 0.40 * (1.0 - 0.5 * elite_share)

        weights = (
            behaviour.aggressive,
            behaviour.defensive,
            behaviour.balanced,
            behaviour.evasive,
            behaviour.resource_conscious,
        )
        weight_sum = sum(weights)
        if weight_sum <= 1e-6:
            return _clamp01(0.5 * squad_synergy + 0.5)

        fits = (agg_fit, def_fit, bal_fit, eva_fit, res_fit)
        weighted_score = sum(w * f for w, f in zip(weights, fits)) / weight_sum
        return _clamp01(0.80 * weighted_score + 0.20 * squad_synergy)
