"""Encounter runner and multi-session batch simulator."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from algorithm.caper import GeneratedEncounter
from algorithm.player_model.profile import PlayerProfile
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from simulation.outcome_model import ProbabilisticOutcomeModel, SimulatedOutcome
from simulation.player_agents import SyntheticPlayerAgent


class EncounterGeneratorProtocol(Protocol):
    """Common interface allowing CAPER, BRS-EC, and baseline generators to run in the simulator."""

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter: ...


@dataclass(frozen=True)
class EncounterStepLog:
    """Full record of a single simulated encounter step."""

    step_index: int
    agent_id: str
    agent_label: str
    region_id: str
    encounter_id: str
    composition_signature: str
    composition_counts: dict[str, int]
    total_enemies: int
    predicted_difficulty: float
    actual_difficulty: float
    target_difficulty: float
    true_ideal_difficulty: float
    global_ideal_difficulty: float
    difficulty_suitability: float
    behavioural_suitability: float
    novelty_score: float
    context_score: float
    completed: bool
    player_survived: bool
    combat_duration_sec: float
    damage_dealt: float
    damage_received: float
    resources_consumed: float
    satisfaction_proxy: float
    tactical_engagement_proxy: float
    estimated_capability: tuple[float, float, float, float]
    true_capability: tuple[float, float, float, float]
    estimated_behaviour: tuple[float, float, float, float, float]
    true_behaviour: tuple[float, float, float, float, float]
    capability_confidence_mean: float
    behaviour_confidence_mean: float
    skill_std: float
    skill_ci_low: float
    skill_ci_high: float
    tail_risk: float
    generation_latency_ms: float
    algorithm_version: str
    safe_pool_size: int = 0
    rejected_unsafe_count: int = 0
    safety_fallback_triggered: bool = False
    lookahead_voi: float = 0.0
    skill_shift_prob: float = 0.0
    style_shift_prob: float = 0.0


class EncounterRunner:
    """Executes one encounter step and updates generator + profile + history."""

    def __init__(
        self,
        generator: EncounterGeneratorProtocol,
        outcome_model: ProbabilisticOutcomeModel,
    ) -> None:
        self.generator = generator
        self.outcome_model = outcome_model

    def run_step(
        self,
        step_index: int,
        agent: SyntheticPlayerAgent,
        profile: PlayerProfile,
        context: WorldContext,
        seed: int,
    ) -> tuple[GeneratedEncounter, SimulatedOutcome, EncounterStepLog]:
        gen = self.generator.generate_encounter(
            player_profile=profile,
            world_context=context,
            seed=seed,
            encounter_id=f"{agent.agent_id}_s{step_index:03d}",
        )
        outcome = self.outcome_model.simulate(
            encounter_id=gen.encounter_id,
            composition=gen.composition,
            agent=agent,
            context=context,
            seed=seed + 10_000,
            predicted_difficulty_hint=gen.predicted_difficulty,
        )

        # Let custom generators (e.g., BRS-EC, LinUCB, D-LinUCB, FBCA) observe the full step outcome.
        if hasattr(self.generator, "observe_outcome"):
            self.generator.observe_outcome(gen, outcome, profile, context)

        # Update shared PlayerProfile unless the generator exclusively manages its own internal belief
        # AND syncs summary snapshots back into profile.
        if hasattr(self.generator, "sync_profile_after_update"):
            self.generator.sync_profile_after_update(profile)
        else:
            profile.update(outcome.telemetry)

        context.record_encounter(
            EncounterHistoryEntry(
                encounter_id=gen.encounter_id,
                region_id=gen.region_id,
                composition=dict(gen.composition.counts),
                predicted_difficulty=gen.predicted_difficulty,
                completed=outcome.telemetry.completed,
                player_survived=outcome.telemetry.player_survived,
                algorithm_version=gen.algorithm_version,
            )
        )

        # Extract posterior diagnostic intervals if generator provides them.
        skill_std = float(getattr(gen, "skill_uncertainty_std", 0.15))
        ci_low = float(getattr(gen, "skill_ci_low", max(0.0, profile.capability.combat_effectiveness - 1.96 * skill_std)))
        ci_high = float(getattr(gen, "skill_ci_high", min(1.0, profile.capability.combat_effectiveness + 1.96 * skill_std)))
        tail_risk = float(getattr(gen, "tail_risk", 0.0))
        safe_pool_size = int(getattr(gen, "safe_pool_size", 0))
        rejected_unsafe_count = int(getattr(gen, "rejected_unsafe_count", 0))
        safety_fallback_triggered = bool(getattr(gen, "safety_fallback_triggered", False))
        lookahead_voi = float(getattr(gen, "lookahead_voi", 0.0))
        skill_shift_prob = float(getattr(gen, "skill_shift_prob", 0.0))
        style_shift_prob = float(getattr(gen, "style_shift_prob", 0.0))

        # Capture true latent vectors before advancing step counter.
        true_cap = agent.current_params.true_capability
        true_beh = agent.current_params.true_behaviour
        agent.advance_step()

        log = EncounterStepLog(
            step_index=step_index,
            agent_id=agent.agent_id,
            agent_label=agent.archetype_label,
            region_id=gen.region_id,
            encounter_id=gen.encounter_id,
            composition_signature=gen.composition.signature,
            composition_counts=dict(gen.composition.counts),
            total_enemies=gen.composition.total_enemies,
            predicted_difficulty=gen.predicted_difficulty,
            actual_difficulty=outcome.actual_experienced_difficulty,
            target_difficulty=gen.target_difficulty,
            true_ideal_difficulty=outcome.true_ideal_difficulty,
            global_ideal_difficulty=outcome.global_ideal_difficulty,
            difficulty_suitability=gen.difficulty_suitability,
            behavioural_suitability=gen.behavioural_suitability,
            novelty_score=gen.novelty_score,
            context_score=gen.context_score,
            completed=outcome.telemetry.completed,
            player_survived=outcome.telemetry.player_survived,
            combat_duration_sec=outcome.telemetry.combat_duration_sec,
            damage_dealt=outcome.telemetry.damage_dealt,
            damage_received=outcome.telemetry.damage_received,
            resources_consumed=outcome.telemetry.resources_consumed,
            satisfaction_proxy=outcome.synthetic_satisfaction_proxy,
            tactical_engagement_proxy=outcome.tactical_engagement_proxy,
            estimated_capability=profile.capability.as_tuple(),
            true_capability=true_cap,
            estimated_behaviour=profile.behaviour.as_tuple(),
            true_behaviour=true_beh,
            capability_confidence_mean=profile.capability_model.mean_confidence,
            behaviour_confidence_mean=profile.behaviour_model.mean_confidence,
            skill_std=skill_std,
            skill_ci_low=ci_low,
            skill_ci_high=ci_high,
            tail_risk=tail_risk,
            generation_latency_ms=gen.generation_latency_ms,
            algorithm_version=gen.algorithm_version,
            safe_pool_size=safe_pool_size,
            rejected_unsafe_count=rejected_unsafe_count,
            safety_fallback_triggered=safety_fallback_triggered,
            lookahead_voi=lookahead_voi,
            skill_shift_prob=skill_shift_prob,
            style_shift_prob=style_shift_prob,
        )
        return gen, outcome, log
