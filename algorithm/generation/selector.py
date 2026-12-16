"""Candidate ranking and explainable encounter selection."""

from __future__ import annotations

from dataclasses import dataclass
import random
from typing import Sequence

from algorithm.generation.adaptive_weights import ObjectiveWeights
from algorithm.generation.candidate_generator import RejectedCandidate
from algorithm.generation.objective_evaluator import CandidateEvaluation


@dataclass(frozen=True)
class SelectionResult:
    """Complete output of CAPER candidate selection including explainability."""

    selected: CandidateEvaluation
    ranked_candidates: tuple[CandidateEvaluation, ...]
    rejected_candidates: tuple[RejectedCandidate, ...]
    weights: ObjectiveWeights
    explanation: str


class EncounterSelector:
    """Selects the highest-suitability valid encounter with deterministic tie-breaking."""

    def __init__(self, tie_epsilon: float = 1e-6) -> None:
        self.tie_epsilon = max(0.0, tie_epsilon)

    def select(
        self,
        evaluated: Sequence[CandidateEvaluation],
        rejected: Sequence[RejectedCandidate],
        weights: ObjectiveWeights,
        seed: int | None = None,
    ) -> SelectionResult:
        if not evaluated:
            raise ValueError("Cannot select an encounter from an empty evaluated candidate list.")

        # Sort deterministically by total_score descending, then canonical signature ascending.
        ranked = sorted(
            evaluated,
            key=lambda item: (-item.total_score, item.composition.signature),
        )

        best_score = ranked[0].total_score
        near_ties = [c for c in ranked if (best_score - c.total_score) <= self.tie_epsilon]
        if seed is not None and len(near_ties) > 1:
            rng = random.Random(seed)
            chosen = rng.choice(near_ties)
        else:
            chosen = ranked[0]

        explanation = self._build_explanation(chosen, len(ranked), len(rejected), weights)
        return SelectionResult(
            selected=chosen,
            ranked_candidates=tuple(ranked),
            rejected_candidates=tuple(rejected),
            weights=weights,
            explanation=explanation,
        )

    @staticmethod
    def _build_explanation(
        chosen: CandidateEvaluation,
        valid_count: int,
        rejected_count: int,
        weights: ObjectiveWeights,
    ) -> str:
        comp_str = ", ".join(f"{k}x{v}" for k, v in chosen.composition.counts.items())
        return (
            f"Selected [{comp_str}] from {valid_count} valid candidates "
            f"({rejected_count} rejected) with total score {chosen.total_score:.3f}: "
            f"Qd={chosen.qd:.3f} (pred={chosen.predicted_difficulty:.2f}, "
            f"target={chosen.target_difficulty:.2f}, sigma={chosen.difficulty_uncertainty:.3f}), "
            f"Qb={chosen.qb:.3f}, Qn={chosen.qn:.3f}, Qc={chosen.qc:.3f}; "
            f"weights=(d={weights.lambda_d:.2f}, b={weights.lambda_b:.2f}, "
            f"n={weights.lambda_n:.2f}, c={weights.lambda_c:.2f}, risk_beta={weights.risk_beta:.2f})."
        )
