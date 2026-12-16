"""Module E4: Contextual consistency C(E, W) evaluator."""

from __future__ import annotations

from dataclasses import dataclass

from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.world_model.context import WorldContext


@dataclass(frozen=True)
class ContextEvaluation:
    """Contextual evaluation result for candidate E under world context W."""

    is_valid: bool
    context_score: float
    violations: tuple[str, ...] = ()


class ContextEvaluator:
    """Evaluates hard feasibility and soft ecological/terrain fit Qc in [0, 1]."""

    def __init__(self, constraint_engine: CompositionConstraintEngine) -> None:
        self.constraint_engine = constraint_engine

    def evaluate(
        self,
        composition: EncounterComposition,
        context: WorldContext,
    ) -> ContextEvaluation:
        check = self.constraint_engine.validate(composition, context)
        return ContextEvaluation(
            is_valid=check.is_valid,
            context_score=check.soft_affinity if check.is_valid else 0.0,
            violations=check.violations,
        )
