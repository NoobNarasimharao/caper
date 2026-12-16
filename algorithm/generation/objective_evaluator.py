"""Multi-objective candidate evaluation combining Qd, Qb, Qn, Qc, and risk penalty."""

from __future__ import annotations

from dataclasses import dataclass

from algorithm.generation.adaptive_weights import ObjectiveWeights
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.context_evaluator import ContextEvaluator
from algorithm.generation.difficulty_estimator import DifficultyEstimator, DifficultyPrediction
from algorithm.generation.novelty import NoveltyEvaluator, NoveltyReport
from algorithm.player_model.behaviour import BehaviourVector
from algorithm.player_model.capability import CapabilityVector
from algorithm.world_model.context import WorldContext


@dataclass(frozen=True)
class CandidateEvaluation:
    """Complete evaluation breakdown for a single valid candidate composition."""

    composition: EncounterComposition
    qd: float
    qb: float
    qn: float
    qc: float
    predicted_difficulty: float
    baseline_difficulty: float
    target_difficulty: float
    difficulty_uncertainty: float
    risk_penalty: float
    total_score: float
    novelty_report: NoveltyReport


class ObjectiveEvaluator:
    """Scores valid candidate compositions across CAPER's four objectives."""

    def __init__(
        self,
        difficulty_estimator: DifficultyEstimator,
        behaviour_evaluator: BehaviouralSuitabilityEvaluator,
        novelty_evaluator: NoveltyEvaluator,
        context_evaluator: ContextEvaluator,
    ) -> None:
        self.difficulty_estimator = difficulty_estimator
        self.behaviour_evaluator = behaviour_evaluator
        self.novelty_evaluator = novelty_evaluator
        self.context_evaluator = context_evaluator

    def evaluate_candidate(
        self,
        composition: EncounterComposition,
        capability: CapabilityVector,
        behaviour: BehaviourVector,
        context: WorldContext,
        weights: ObjectiveWeights,
        enable_behaviour: bool = True,
        enable_novelty: bool = True,
        precomputed_difficulty: DifficultyPrediction | None = None,
    ) -> CandidateEvaluation | None:
        """Evaluate candidate; returns None if hard contextual constraints fail."""
        ctx_eval = self.context_evaluator.evaluate(composition, context)
        if not ctx_eval.is_valid:
            return None

        target_d = self.difficulty_estimator.target_difficulty(capability, context)
        diff_pred = (
            precomputed_difficulty
            if precomputed_difficulty is not None
            else self.difficulty_estimator.predict(composition, capability, context)
        )
        qd = self.difficulty_estimator.suitability(diff_pred.predicted_difficulty, target_d)

        qb = (
            self.behaviour_evaluator.evaluate(composition, behaviour)
            if enable_behaviour
            else 0.5
        )
        novelty_rep = (
            self.novelty_evaluator.evaluate(composition, context.history)
            if enable_novelty
            else NoveltyReport(
                novelty_score=1.0,
                max_similarity=0.0,
                weighted_similarity=0.0,
                sequential_penalty=0.0,
            )
        )
        qn = novelty_rep.novelty_score
        qc = ctx_eval.context_score

        risk_penalty = weights.risk_beta * diff_pred.uncertainty_std
        total_score = (
            weights.lambda_d * qd
            + weights.lambda_b * qb
            + weights.lambda_n * qn
            + weights.lambda_c * qc
            - risk_penalty
        )

        return CandidateEvaluation(
            composition=composition,
            qd=qd,
            qb=qb,
            qn=qn,
            qc=qc,
            predicted_difficulty=diff_pred.predicted_difficulty,
            baseline_difficulty=diff_pred.baseline_difficulty,
            target_difficulty=target_d,
            difficulty_uncertainty=diff_pred.uncertainty_std,
            risk_penalty=risk_penalty,
            total_score=total_score,
            novelty_report=novelty_rep,
        )
