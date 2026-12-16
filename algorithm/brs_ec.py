"""BRS-EC Engine: Bayesian Regime-Switching Forward-Inverse Encounter Control."""

from __future__ import annotations

from dataclasses import dataclass
import time
import uuid

import numpy as np

from algorithm.config import CaperConfig
from algorithm.generation.adaptive_weights import ObjectiveWeights
from algorithm.generation.archetypes import ArchetypeLibrary, build_default_archetype_library
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.candidate_generator import CandidateGenerator, RejectedCandidate
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.context_evaluator import ContextEvaluator
from algorithm.generation.difficulty_estimator import (
    DifficultyEstimator,
    MLDifficultyModel,
    build_difficulty_features,
)
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.generation.objective_evaluator import CandidateEvaluation
from algorithm.generation.posterior_selector import PosteriorSafeSelector, PosteriorSelectorConfig
from algorithm.player_model.bayesian_belief import BayesianBeliefConfig, BayesianPlayerBelief
from algorithm.player_model.capability import CapabilityVector
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext


@dataclass(frozen=True)
class BrsecAblationFlags:
    """Controlled ablation switches for BRS-EC components (Experiment 7)."""

    use_forward_inverse: bool = True
    use_regime_switching: bool = True
    use_posterior_propagation: bool = True
    use_playstyle_uncertainty: bool = True
    use_behavioural_model: bool = True
    use_history_novelty: bool = True
    use_information_ratio: bool = False


@dataclass(frozen=True)
class BrsecGeneratedEncounter:
    """Encounter generation response matching GeneratedEncounter plus Bayesian diagnostics."""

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
    skill_uncertainty_std: float
    skill_ci_low: float
    skill_ci_high: float
    tail_risk: float
    safe_pool_size: int
    skill_shift_prob: float
    style_shift_prob: float


class BrsecEngine:
    """Implements BRS-EC (caper-brsec-v0.2.0) conforming to EncounterGeneratorProtocol."""

    algorithm_version = "caper-brsec-v0.2.0"

    def __init__(
        self,
        config: CaperConfig | None = None,
        library: ArchetypeLibrary | None = None,
        ml_difficulty_model: MLDifficultyModel | None = None,
        belief_config: BayesianBeliefConfig | None = None,
        selector_config: PosteriorSelectorConfig | None = None,
        ablation: BrsecAblationFlags | None = None,
    ) -> None:
        self.config = config or CaperConfig()
        self.library = library or build_default_archetype_library()
        self.belief_config = belief_config or BayesianBeliefConfig()
        self.ablation = ablation or BrsecAblationFlags()

        self.constraint_engine = CompositionConstraintEngine(self.library)
        self.candidate_generator = CandidateGenerator(self.library, self.constraint_engine)
        self.difficulty_estimator = DifficultyEstimator(self.library, ml_model=ml_difficulty_model)
        self.behaviour_evaluator = BehaviouralSuitabilityEvaluator(self.library)
        self.novelty_evaluator = NoveltyEvaluator(
            archetype_order=self.library.list_ids(),
            similarity_metric="hybrid",
            history_window=self.config.world.history_window,
            smooth_exponential=True,
        )
        self.context_evaluator = ContextEvaluator(self.constraint_engine)
        self.selector = PosteriorSafeSelector(
            library=self.library,
            difficulty_estimator=self.difficulty_estimator,
            behaviour_evaluator=self.behaviour_evaluator,
            novelty_evaluator=self.novelty_evaluator,
            context_evaluator=self.context_evaluator,
            config=selector_config,
        )
        self._beliefs: dict[str, BayesianPlayerBelief] = {}

    def get_or_create_belief(self, player_id: str) -> BayesianPlayerBelief:
        if player_id not in self._beliefs:
            self._beliefs[player_id] = BayesianPlayerBelief(config=self.belief_config)
        return self._beliefs[player_id]

    def set_belief(self, player_id: str, belief: BayesianPlayerBelief) -> None:
        self._beliefs[player_id] = belief

    def reset_player(self, player_id: str) -> None:
        self._beliefs[player_id] = BayesianPlayerBelief(config=self.belief_config)

    def _effective_belief_for_profile(self, player_profile: PlayerProfile) -> BayesianPlayerBelief:
        belief = self.get_or_create_belief(player_profile.player_id)
        if not self.ablation.use_forward_inverse:
            # Ablation mode: replace Bayesian skill posterior with EWMA point estimate.
            ewma_c = player_profile.capability.combat_effectiveness
            idx = int(np.argmin(np.abs(belief.grid_c - ewma_c)))
            belief.p_skill = np.zeros_like(belief.grid_c)
            belief.p_skill[idx] = 1.0
        return belief

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
        include_invalid_probes: bool = False,
    ) -> BrsecGeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(
            context=world_context,
            seed=seed,
            include_known_invalid_probes=include_invalid_probes,
        )
        if not pool.valid:
            raise RuntimeError(
                f"No valid enemy compositions available for region {world_context.region_id!r}."
            )

        belief = self._effective_belief_for_profile(player_profile)
        sel = self.selector.select(
            valid_candidates=pool.valid,
            rejected=pool.rejected,
            belief=belief,
            context=world_context,
            seed=seed,
            use_posterior_propagation=self.ablation.use_posterior_propagation,
            use_playstyle_uncertainty=self.ablation.use_playstyle_uncertainty,
            use_behavioural_model=self.ablation.use_behavioural_model,
            use_history_novelty=self.ablation.use_history_novelty,
            use_information_ratio=self.ablation.use_information_ratio,
        )

        elapsed_ms = (time.perf_counter_ns() - start_ns) / 1_000_000.0
        enc_id = encounter_id or f"enc_{uuid.uuid4().hex[:12]}"
        chosen = sel.selected
        ci_low, ci_high = belief.credible_interval(alpha=0.05)

        return BrsecGeneratedEncounter(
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
            weights_used=sel.weights,
            capability_confidence_mean=belief.skill_confidence,
            behaviour_confidence_mean=1.0 - belief.behaviour_uncertainty,
            selection_explanation=sel.explanation,
            ranked_candidates=sel.ranked_candidates,
            rejected_candidates=sel.rejected_candidates,
            generation_latency_ms=elapsed_ms,
            algorithm_version=self.algorithm_version,
            skill_uncertainty_std=belief.skill_std,
            skill_ci_low=ci_low,
            skill_ci_high=ci_high,
            tail_risk=sel.selected_tail_risk,
            safe_pool_size=sel.safe_pool_size,
            skill_shift_prob=belief.last_skill_shift_prob,
            style_shift_prob=belief.last_style_shift_prob,
        )

    def update_from_telemetry(
        self,
        player_id: str,
        composition: EncounterComposition,
        world_context: WorldContext,
        telemetry: EncounterTelemetry,
    ) -> BayesianPlayerBelief:
        """Update decoupled Bayesian playstyle and forward-inverse skill beliefs."""
        belief = self.get_or_create_belief(player_id)
        belief.update_playstyle(
            telemetry=telemetry,
            use_regime_switching=self.ablation.use_regime_switching,
        )
        b_vec = belief.behaviour_vector

        ml_model = self.difficulty_estimator.ml_model
        if ml_model is not None and ml_model.is_fitted:
            rows = [
                build_difficulty_features(
                    composition=composition,
                    library=self.library,
                    capability=CapabilityVector(
                        combat_effectiveness=float(g_m),
                        aggression_tendency=b_vec.aggressive,
                        defensive_tendency=b_vec.defensive,
                        resource_management=b_vec.resource_conscious,
                    ),
                    context=world_context,
                    archetype_order=ml_model.archetype_order,
                )
                for g_m in belief.grid_c
            ]
            mu_grid, sig_grid = ml_model.predict_batch_with_uncertainty(np.asarray(rows, dtype=np.float32))
        else:
            base_d = self.difficulty_estimator.baseline_difficulty(composition, world_context)
            mu_grid = np.clip(base_d * (1.25 - 0.55 * belief.grid_c), 0.05, 0.95)
            sig_grid = np.full_like(belief.grid_c, 0.10)

        belief.update_skill(
            telemetry=telemetry,
            predicted_mu_grid=mu_grid,
            predicted_sigma_grid=sig_grid,
            use_regime_switching=self.ablation.use_regime_switching,
        )
        return belief

    def observe_outcome(
        self,
        generated: BrsecGeneratedEncounter,
        outcome: object,
        profile: PlayerProfile,
        context: WorldContext,
    ) -> None:
        telemetry = getattr(outcome, "telemetry", None)
        if telemetry is None:
            return
        if not self.ablation.use_forward_inverse:
            # Update EWMA capability first so ablation can read it, while still updating playstyle belief.
            profile.update(telemetry)
        self.update_from_telemetry(
            player_id=profile.player_id,
            composition=generated.composition,
            world_context=context,
            telemetry=telemetry,
        )

    def sync_profile_after_update(self, profile: PlayerProfile) -> None:
        """Project BRS-EC posterior summaries onto PlayerProfile for logging & API compatibility."""
        belief = self.get_or_create_belief(profile.player_id)
        b_vec = belief.behaviour_vector
        if self.ablation.use_forward_inverse:
            profile.capability_model._values = [
                belief.skill_mean,
                b_vec.aggressive,
                b_vec.defensive,
                b_vec.resource_conscious,
            ]
            profile.capability_model._confidence._state.confidence = [belief.skill_confidence] * 4
            profile.capability_model._confidence._state.observation_count = belief.observation_count
            profile.behaviour_model._values = list(b_vec.as_tuple())
            b_conf = 1.0 - belief.behaviour_uncertainty
            profile.behaviour_model._confidence._state.confidence = [b_conf] * 5
            profile.behaviour_model._confidence._state.observation_count = belief.observation_count
            profile.stats.total_encounters = max(profile.stats.total_encounters, belief.observation_count)

    def record_outcome_and_update(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        generated: BrsecGeneratedEncounter,
        telemetry: EncounterTelemetry,
    ) -> None:
        """API helper: update belief + profile + world history."""
        if self.ablation.use_forward_inverse:
            player_profile.stats.total_encounters += 1
            if telemetry.abandoned:
                player_profile.stats.abandoned_encounters += 1
            elif telemetry.completed and telemetry.player_survived:
                player_profile.stats.completed_encounters += 1
            else:
                player_profile.stats.failed_encounters += 1
        else:
            player_profile.update(telemetry)

        self.update_from_telemetry(
            player_id=player_profile.player_id,
            composition=generated.composition,
            world_context=world_context,
            telemetry=telemetry,
        )
        self.sync_profile_after_update(player_profile)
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
