"""Core CAPER Encounter-Recomposition Engine (CC-MOR pipeline)."""

from __future__ import annotations

from dataclasses import dataclass
import time
from typing import Literal
import uuid

from algorithm.config import CaperConfig
from algorithm.generation.adaptive_weights import (
    ConfidenceAdaptiveWeightsPolicy,
    FixedWeightsPolicy,
    ObjectiveWeights,
    WeightPolicy,
)
from algorithm.generation.archetypes import ArchetypeLibrary, build_default_archetype_library
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.candidate_generator import CandidateGenerator, RejectedCandidate
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.context_evaluator import ContextEvaluator
from algorithm.generation.difficulty_estimator import DifficultyEstimator, MLDifficultyModel
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.generation.objective_evaluator import CandidateEvaluation, ObjectiveEvaluator
from algorithm.generation.selector import EncounterSelector, SelectionResult
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext


@dataclass(frozen=True)
class CaperAblationFlags:
    """Switches enabling controlled experimental ablation of CAPER components."""

    enable_behavioural_model: bool = True
    enable_history_novelty: bool = True
    enable_confidence_gating: bool = True
    enable_adaptive_weights: bool = True


@dataclass(frozen=True)
class GeneratedEncounter:
    """Complete encounter generation response including explainability metadata."""

    encounter_id: str
    region_id: str
    spawn_zone_id: str | None
    composition: EncounterComposition
    predicted_difficulty: float
    baseline_difficulty: float
    target_difficulty: float
    difficulty_uncertainty: float
    difficulty_suitability: float
    behavioural_suitability: float
    novelty_score: float
    context_score: float
    total_score: float
    weights_used: ObjectiveWeights
    capability_confidence_mean: float
    behaviour_confidence_mean: float
    selection_explanation: str
    ranked_candidates: tuple[CandidateEvaluation, ...]
    rejected_candidates: tuple[RejectedCandidate, ...]
    generation_latency_ms: float
    algorithm_version: str


class CaperEngine:
    """Implements CAPER's 15-step confidence-aware encounter-generation pipeline."""

    def __init__(
        self,
        config: CaperConfig | None = None,
        library: ArchetypeLibrary | None = None,
        ml_difficulty_model: MLDifficultyModel | None = None,
        novelty_metric: Literal["cosine", "jaccard", "hybrid"] = "hybrid",
        ablation: CaperAblationFlags | None = None,
        weight_policy: WeightPolicy | None = None,
    ) -> None:
        self.config = config or CaperConfig()
        self.library = library or build_default_archetype_library()
        self.ablation = ablation or CaperAblationFlags()

        self.constraint_engine = CompositionConstraintEngine(self.library)
        self.candidate_generator = CandidateGenerator(self.library, self.constraint_engine)
        self.difficulty_estimator = DifficultyEstimator(
            self.library,
            ml_model=ml_difficulty_model,
        )
        self.behaviour_evaluator = BehaviouralSuitabilityEvaluator(self.library)
        self.novelty_evaluator = NoveltyEvaluator(
            archetype_order=self.library.list_ids(),
            similarity_metric=novelty_metric,
            history_window=self.config.world.history_window,
        )
        self.context_evaluator = ContextEvaluator(self.constraint_engine)
        self.objective_evaluator = ObjectiveEvaluator(
            difficulty_estimator=self.difficulty_estimator,
            behaviour_evaluator=self.behaviour_evaluator,
            novelty_evaluator=self.novelty_evaluator,
            context_evaluator=self.context_evaluator,
        )
        self.selector = EncounterSelector()

        if weight_policy is not None:
            self.weight_policy: WeightPolicy = weight_policy
        elif self.ablation.enable_adaptive_weights:
            self.weight_policy = ConfidenceAdaptiveWeightsPolicy()
        else:
            self.weight_policy = FixedWeightsPolicy()

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
        include_invalid_probes: bool = False,
    ) -> GeneratedEncounter:
        """Execute steps 1–14 of the CAPER generation pipeline."""
        start_ns = time.perf_counter_ns()

        # Steps 1–3: Player profile, world context, and history received.
        # Steps 4–5: Generate candidates and filter hard constraint violations.
        pool = self.candidate_generator.generate(
            context=world_context,
            seed=seed,
            include_known_invalid_probes=include_invalid_probes,
        )
        if not pool.valid:
            raise RuntimeError(
                f"No valid enemy compositions available for region {world_context.region_id!r}."
            )

        # Step 10: Calculate confidence values and apply confidence-gated prior shrinkage.
        if self.ablation.enable_confidence_gating:
            cap_conf = player_profile.capability_model.mean_confidence
            beh_conf = player_profile.behaviour_model.mean_confidence
            prior_d = world_context.region.default_prior_difficulty
            cap_prior = (prior_d, 0.5, 0.5, 0.5)
            eff_capability = player_profile.shrunk_capability(prior=cap_prior)
            eff_behaviour = player_profile.shrunk_behaviour()
        else:
            cap_conf = 1.0
            beh_conf = 1.0
            eff_capability = player_profile.capability
            eff_behaviour = player_profile.behaviour

        weights = self.weight_policy.compute(
            capability_confidence=cap_conf,
            behaviour_confidence=beh_conf,
            history_count=len(world_context.history),
            history_window=self.config.world.history_window,
        )
        if not self.ablation.enable_confidence_gating:
            weights = ObjectiveWeights(
                lambda_d=weights.lambda_d,
                lambda_b=weights.lambda_b,
                lambda_n=weights.lambda_n,
                lambda_c=weights.lambda_c,
                risk_beta=0.0,
            )

        # Steps 6–11: Batch-predict difficulty and evaluate all valid candidates across Qd, Qb, Qn, Qc.
        diff_preds = self.difficulty_estimator.predict_many(
            compositions=pool.valid,
            capability=eff_capability,
            context=world_context,
        )
        evaluated: list[CandidateEvaluation] = []
        for comp, d_pred in zip(pool.valid, diff_preds):
            ev = self.objective_evaluator.evaluate_candidate(
                composition=comp,
                capability=eff_capability,
                behaviour=eff_behaviour,
                context=world_context,
                weights=weights,
                enable_behaviour=self.ablation.enable_behavioural_model,
                enable_novelty=self.ablation.enable_history_novelty,
                precomputed_difficulty=d_pred,
            )
            if ev is not None:
                evaluated.append(ev)

        # Steps 12–14: Select best valid candidate and prepare explainability log.
        sel: SelectionResult = self.selector.select(
            evaluated=evaluated,
            rejected=pool.rejected,
            weights=weights,
            seed=seed,
        )

        elapsed_ms = (time.perf_counter_ns() - start_ns) / 1_000_000.0
        enc_id = encounter_id or f"enc_{uuid.uuid4().hex[:12]}"
        chosen = sel.selected

        return GeneratedEncounter(
            encounter_id=enc_id,
            region_id=world_context.region_id,
            spawn_zone_id=world_context.spawn_zone_id,
            composition=chosen.composition,
            predicted_difficulty=chosen.predicted_difficulty,
            baseline_difficulty=chosen.baseline_difficulty,
            target_difficulty=chosen.target_difficulty,
            difficulty_uncertainty=chosen.difficulty_uncertainty,
            difficulty_suitability=chosen.qd,
            behavioural_suitability=chosen.qb,
            novelty_score=chosen.qn,
            context_score=chosen.qc,
            total_score=chosen.total_score,
            weights_used=weights,
            capability_confidence_mean=player_profile.capability_model.mean_confidence,
            behaviour_confidence_mean=player_profile.behaviour_model.mean_confidence,
            selection_explanation=sel.explanation,
            ranked_candidates=sel.ranked_candidates,
            rejected_candidates=sel.rejected_candidates,
            generation_latency_ms=elapsed_ms,
            algorithm_version=self.config.algorithm_version,
        )

    def record_outcome_and_update(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        generated: GeneratedEncounter,
        telemetry: EncounterTelemetry,
    ) -> None:
        """Step 15: Update player model and append encounter to world history."""
        player_profile.update(telemetry)
        world_context.record_encounter(
            EncounterHistoryEntry(
                encounter_id=generated.encounter_id,
                region_id=generated.region_id,
                composition=dict(generated.composition.counts),
                predicted_difficulty=generated.predicted_difficulty,
                completed=telemetry.completed,
                player_survived=telemetry.player_survived,
                algorithm_version=generated.algorithm_version,
            )
        )
