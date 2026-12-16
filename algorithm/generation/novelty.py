"""Module E3: Encounter novelty N(E, H) = 1 - Similarity(E, H)."""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Literal, Sequence

from algorithm.generation.composition import EncounterComposition
from algorithm.world_model.context import EncounterHistoryEntry


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


@dataclass(frozen=True)
class NoveltyReport:
    """Detailed breakdown of encounter novelty against history H."""

    novelty_score: float
    max_similarity: float
    weighted_similarity: float
    sequential_penalty: float


class NoveltyEvaluator:
    """Evaluates composition diversity and sequential non-repetition against H."""

    def __init__(
        self,
        archetype_order: Sequence[str],
        similarity_metric: Literal["cosine", "jaccard", "hybrid"] = "hybrid",
        history_window: int = 8,
        recency_decay: float = 0.72,
        smooth_exponential: bool = False,
        exponential_kappa: float = 1.6,
    ) -> None:
        if not archetype_order:
            raise ValueError("archetype_order must be non-empty.")
        self.archetype_order = list(archetype_order)
        self.similarity_metric = similarity_metric
        self.history_window = max(1, history_window)
        self.recency_decay = max(0.1, min(0.99, recency_decay))
        self.smooth_exponential = smooth_exponential
        self.exponential_kappa = max(0.1, exponential_kappa)

    def evaluate(
        self,
        composition: EncounterComposition,
        history: Sequence[EncounterHistoryEntry],
    ) -> NoveltyReport:
        """Return N(E, H) in [0, 1]; returns 1.0 when encounter history is empty."""
        recent = list(history[-self.history_window :])
        if not recent:
            return NoveltyReport(
                novelty_score=1.0,
                max_similarity=0.0,
                weighted_similarity=0.0,
                sequential_penalty=0.0,
            )

        cand_vec = composition.to_count_vector(self.archetype_order)
        cand_sig = composition.signature

        sims: list[float] = []
        weights: list[float] = []
        # Iterate from oldest to newest; newest has distance = 0 -> weight = 1.0.
        n_recent = len(recent)
        for idx, entry in enumerate(recent):
            hist_vec = [float(entry.composition.get(a, 0)) for a in self.archetype_order]
            sim = self._compute_similarity(cand_vec, hist_vec)
            age = (n_recent - 1) - idx
            weight = self.recency_decay ** age
            sims.append(sim)
            weights.append(weight)

        max_sim = max(sims)
        weighted_sim = sum(s * w for s, w in zip(sims, weights)) / max(sum(weights), 1e-9)

        # Sequential repetition penalty: penalizes repeating the exact last 1–2 compositions.
        last_sig = EncounterComposition(recent[-1].composition).signature
        seq_pen = 0.0
        if cand_sig == last_sig:
            seq_pen = 0.35
        elif len(recent) >= 2 and cand_sig == EncounterComposition(recent[-2].composition).signature:
            seq_pen = 0.15

        if self.smooth_exponential:
            raw_sim = 0.65 * weighted_sim + 0.35 * max_sim + seq_pen
            novelty = _clamp01(math.exp(-self.exponential_kappa * raw_sim))
        else:
            combined_sim = _clamp01(0.65 * weighted_sim + 0.35 * max_sim + seq_pen)
            novelty = _clamp01(1.0 - combined_sim)
        return NoveltyReport(
            novelty_score=novelty,
            max_similarity=max_sim,
            weighted_similarity=weighted_sim,
            sequential_penalty=seq_pen,
        )

    def _compute_similarity(self, vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
        if self.similarity_metric == "cosine":
            return self.cosine_similarity(vec_a, vec_b)
        if self.similarity_metric == "jaccard":
            return self.weighted_jaccard_similarity(vec_a, vec_b)
        # Hybrid blends directional proportion similarity (cosine) with exact count overlap (Jaccard).
        return 0.5 * self.cosine_similarity(vec_a, vec_b) + 0.5 * self.weighted_jaccard_similarity(vec_a, vec_b)

    @staticmethod
    def cosine_similarity(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
        dot = sum(a * b for a, b in zip(vec_a, vec_b))
        norm_a = math.sqrt(sum(a * a for a in vec_a))
        norm_b = math.sqrt(sum(b * b for b in vec_b))
        if norm_a <= 1e-9 or norm_b <= 1e-9:
            return 0.0
        return _clamp01(dot / (norm_a * norm_b))

    @staticmethod
    def weighted_jaccard_similarity(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
        min_sum = sum(min(a, b) for a, b in zip(vec_a, vec_b))
        max_sum = sum(max(a, b) for a, b in zip(vec_a, vec_b))
        if max_sum <= 1e-9:
            return 0.0
        return _clamp01(min_sum / max_sum)
