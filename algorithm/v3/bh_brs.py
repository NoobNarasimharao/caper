"""BH-BRS Engine (caper-bhbrs-v0.3.0) & Matched Single-Step Control (caper-brsec-cal-v0.3.0)."""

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
from algorithm.generation.difficulty_estimator import DifficultyEstimator
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.generation.objective_evaluator import CandidateEvaluation
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v3.belief_v3 import BeliefConfigV3, BeliefStateV3
from algorithm.v3.difficulty_model_v3 import (
    CalibratedDifficultyModelV3,
    build_v3_difficulty_features,
)
from algorithm.v3.selector_v3 import PosteriorSelectorConfigV3, PosteriorSelectorV3
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext


@dataclass(frozen=True)
class BhBrsAblationFlags:
    """Ablation controls isolating H=2 lookahead, BOCPD, asymmetric safety, conformal cal, and EM-IRT."""

    enable_lookahead: bool = True
    use_regime_switching: bool = True
    use_posterior_propagation: bool = True
    use_playstyle_uncertainty: bool = True
    use_behavioural_model: bool = True
    use_submodular_diversity: bool = True
    use_asymmetric_safety: bool = True


@dataclass(frozen=True)
class BhBrsGeneratedEncounter:
    """Versioned v0.3.0 encounter response with full safety fallback and regime-shift provenance."""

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
    rejected_unsafe_count: int
    safety_fallback_triggered: bool
    lookahead_voi: float
    skill_shift_prob: float
    style_shift_prob: float


class BhBrsEngine:
    """Implements BH-BRS (H=2) and matched BRS-EC-Cal (H=1 when enable_lookahead=False)."""

    def __init__(
        self,
        config: CaperConfig | None = None,
        library: ArchetypeLibrary | None = None,
        ml_model_v3: CalibratedDifficultyModelV3 | None = None,
        belief_config: BeliefConfigV3 | None = None,
        selector_config: PosteriorSelectorConfigV3 | None = None,
        ablation: BhBrsAblationFlags | None = None,
    ) -> None:
        self.config = config or CaperConfig()
        self.library = library or build_default_archetype_library()
        self.belief_config = belief_config or BeliefConfigV3()
        self.ablation = ablation or BhBrsAblationFlags()
        self.ml_model_v3 = ml_model_v3
        self.algorithm_version = (
            "caper-bhbrs-v0.3.0" if self.ablation.enable_lookahead else "caper-brsec-cal-v0.3.0"
        )

        self.constraint_engine = CompositionConstraintEngine(self.library)
        self.candidate_generator = CandidateGenerator(self.library, self.constraint_engine)
        self.difficulty_estimator = DifficultyEstimator(self.library)
        self.behaviour_evaluator = BehaviouralSuitabilityEvaluator(self.library)
        self.novelty_evaluator = NoveltyEvaluator(
            archetype_order=self.library.list_ids(),
            similarity_metric="hybrid",
            history_window=self.config.world.history_window,
            smooth_exponential=True,
        )
        self.context_evaluator = ContextEvaluator(self.constraint_engine)
        self.selector = PosteriorSelectorV3(
            library=self.library,
            difficulty_estimator=self.difficulty_estimator,
            behaviour_evaluator=self.behaviour_evaluator,
            novelty_evaluator=self.novelty_evaluator,
            context_evaluator=self.context_evaluator,
            ml_model_v3=ml_model_v3,
            config=selector_config,
        )
        self._beliefs: dict[str, BeliefStateV3] = {}

    def get_or_create_belief(self, player_id: str) -> BeliefStateV3:
        if player_id not in self._beliefs:
            self._beliefs[player_id] = BeliefStateV3(config=self.belief_config)
        return self._beliefs[player_id]

    def set_belief(self, player_id: str, belief: BeliefStateV3) -> None:
        self._beliefs[player_id] = belief

    def reset_player(self, player_id: str) -> None:
        self._beliefs[player_id] = BeliefStateV3(config=self.belief_config)

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
        include_invalid_probes: bool = False,
    ) -> BhBrsGeneratedEncounter:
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

        belief = self.get_or_create_belief(player_profile.player_id)
        sel = self.selector.select(
            valid_candidates=pool.valid,
            rejected=pool.rejected,
            belief=belief,
            context=world_context,
            seed=seed,
            enable_lookahead=self.ablation.enable_lookahead,
            use_posterior_propagation=self.ablation.use_posterior_propagation,
            use_playstyle_uncertainty=self.ablation.use_playstyle_uncertainty,
            use_behavioural_model=self.ablation.use_behavioural_model,
            use_submodular_diversity=self.ablation.use_submodular_diversity,
            use_asymmetric_safety=self.ablation.use_asymmetric_safety,
            use_regime_switching=self.ablation.use_regime_switching,
        )
        elapsed_ms = (time.perf_counter_ns() - start_ns) / 1_000_000.0
        enc_id = encounter_id or f"enc_{uuid.uuid4().hex[:12]}"
        chosen = sel.selected
        ci_low, ci_high = belief.credible_interval(alpha=0.05)

        return BhBrsGeneratedEncounter(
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
            tail_risk=sel.selected_overload_risk,
            safe_pool_size=sel.safe_candidates_count,
            rejected_unsafe_count=sel.rejected_unsafe_count,
            safety_fallback_triggered=sel.safety_fallback_triggered,
            lookahead_voi=sel.lookahead_voi,
            skill_shift_prob=belief.last_skill_shift_prob,
            style_shift_prob=belief.last_style_shift_prob,
        )

    def update_from_telemetry(
        self,
        player_id: str,
        composition: EncounterComposition,
        world_context: WorldContext,
        telemetry: EncounterTelemetry,
    ) -> BeliefStateV3:
        belief = self.get_or_create_belief(player_id)
        belief.update_playstyle(
            telemetry=telemetry,
            use_regime_switching=self.ablation.use_regime_switching,
        )
        b_vec = belief.behaviour_vector

        if self.ml_model_v3 is not None and self.ml_model_v3.is_fitted:
            rows = np.asarray(
                [
                    build_v3_difficulty_features(
                        composition=composition,
                        library=self.library,
                        skill_estimate=float(g_m),
                        beh_aggressive=b_vec.aggressive,
                        beh_defensive=b_vec.defensive,
                        beh_resource=b_vec.resource_conscious,
                        context=world_context,
                        archetype_order=self.ml_model_v3.archetype_order,
                    )
                    for g_m in belief.grid_c
                ],
                dtype=np.float32,
            )
            mu_grid, _, tot_sig_grid = self.ml_model_v3.predict_batch_calibrated(rows)
        else:
            base_d = self.difficulty_estimator.baseline_difficulty(composition, world_context)
            mu_grid = np.clip(base_d * (1.20 - 0.50 * belief.grid_c), 0.05, 0.95)
            tot_sig_grid = np.full_like(belief.grid_c, 0.085)

        belief.update_skill(
            telemetry=telemetry,
            predicted_mu_grid=mu_grid,
            predicted_tot_sigma_grid=tot_sig_grid,
            use_regime_switching=self.ablation.use_regime_switching,
        )
        return belief

    def observe_outcome(
        self,
        generated: BhBrsGeneratedEncounter,
        outcome: object,
        profile: PlayerProfile,
        context: WorldContext,
    ) -> None:
        telemetry = getattr(outcome, "telemetry", None)
        if telemetry is None:
            return
        self.update_from_telemetry(
            player_id=profile.player_id,
            composition=generated.composition,
            world_context=context,
            telemetry=telemetry,
        )

    def sync_profile_after_update(self, profile: PlayerProfile) -> None:
        belief = self.get_or_create_belief(profile.player_id)
        b_vec = belief.behaviour_vector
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
        generated: BhBrsGeneratedEncounter,
        telemetry: EncounterTelemetry,
    ) -> None:
        player_profile.stats.total_encounters += 1
        if telemetry.abandoned:
            player_profile.stats.abandoned_encounters += 1
        elif telemetry.completed and telemetry.player_survived:
            player_profile.stats.completed_encounters += 1
        else:
            player_profile.stats.failed_encounters += 1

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
