"""Posterior-Propagated Probabilistic Safe-Region Multi-Objective Selector (BRS-EC)."""

from __future__ import annotations

from dataclasses import dataclass
import math
import random
from typing import Sequence

import numpy as np

from algorithm.generation.adaptive_weights import ObjectiveWeights
from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.candidate_generator import RejectedCandidate
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.context_evaluator import ContextEvaluator
from algorithm.generation.difficulty_estimator import DifficultyEstimator, build_difficulty_features
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.generation.objective_evaluator import CandidateEvaluation
from algorithm.player_model.bayesian_belief import BayesianPlayerBelief
from algorithm.player_model.capability import CapabilityVector
from algorithm.world_model.context import WorldContext


def _norm_cdf(z: float) -> float:
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


@dataclass(frozen=True)
class PosteriorSelectorConfig:
    """Interpretable decision-theoretic parameters for BRS-EC selection."""

    w_d: float = 0.45
    w_b: float = 0.20
    w_n: float = 0.20
    w_c: float = 0.15
    suitability_sigma: float = 0.18
    obs_sigma: float = 0.09
    delta_safe: float = 0.25
    alpha_safe: float = 0.25
    fallback_top_k: int = 3
    tie_epsilon: float = 1e-6


@dataclass(frozen=True)
class PosteriorSelectionResult:
    """Complete ranked/safe output of BRS-EC candidate selection."""

    selected: CandidateEvaluation
    selected_tail_risk: float
    safe_pool_size: int
    ranked_candidates: tuple[CandidateEvaluation, ...]
    rejected_candidates: tuple[RejectedCandidate, ...]
    weights: ObjectiveWeights
    explanation: str


class PosteriorSafeSelector:
    """Evaluates E_valid across posterior support and selects safe max-utility encounter."""

    def __init__(
        self,
        library: ArchetypeLibrary,
        difficulty_estimator: DifficultyEstimator,
        behaviour_evaluator: BehaviouralSuitabilityEvaluator,
        novelty_evaluator: NoveltyEvaluator,
        context_evaluator: ContextEvaluator,
        config: PosteriorSelectorConfig | None = None,
    ) -> None:
        self.library = library
        self.difficulty_estimator = difficulty_estimator
        self.behaviour_evaluator = behaviour_evaluator
        self.novelty_evaluator = novelty_evaluator
        self.context_evaluator = context_evaluator
        self.config = config or PosteriorSelectorConfig()

    def select(
        self,
        valid_candidates: Sequence[EncounterComposition],
        rejected: Sequence[RejectedCandidate],
        belief: BayesianPlayerBelief,
        context: WorldContext,
        seed: int | None = None,
        use_posterior_propagation: bool = True,
        use_playstyle_uncertainty: bool = True,
        use_behavioural_model: bool = True,
        use_history_novelty: bool = True,
        use_information_ratio: bool = False,
    ) -> PosteriorSelectionResult:
        if not valid_candidates:
            raise ValueError("Cannot select from empty valid_candidates.")

        cfg = self.config
        b_vec = belief.behaviour_vector
        u_b = belief.behaviour_uncertainty if use_playstyle_uncertainty else 0.0

        if use_posterior_propagation:
            support_pts, support_probs = belief.active_support()
        else:
            support_pts = np.array([belief.skill_mean], dtype=np.float64)
            support_probs = np.array([1.0], dtype=np.float64)

        n_cand = len(valid_candidates)
        n_sup = len(support_pts)
        ml_model = self.difficulty_estimator.ml_model

        # Single batched RF/ML evaluation across all (candidate x active_skill_support) pairs.
        if ml_model is not None and ml_model.is_fitted:
            order = ml_model.archetype_order
            base_rows = np.asarray(
                [
                    build_difficulty_features(
                        composition=comp,
                        library=self.library,
                        capability=CapabilityVector(
                            combat_effectiveness=0.5,
                            aggression_tendency=b_vec.aggressive,
                            defensive_tendency=b_vec.defensive,
                            resource_management=b_vec.resource_conscious,
                        ),
                        context=context,
                        archetype_order=order,
                    )
                    for comp in valid_candidates
                ],
                dtype=np.float32,
            )
            # Tile (n_cand, 18) -> (n_cand * n_sup, 18) and inject support_pts into combat_effectiveness col.
            ce_col_idx = len(order) + 5
            tiled = np.repeat(base_rows, n_sup, axis=0)
            tiled[:, ce_col_idx] = np.tile(support_pts.astype(np.float32), n_cand)
            preds_flat, stds_flat = ml_model.predict_batch_with_uncertainty(tiled)
            pred_mat = preds_flat.reshape(n_cand, n_sup)
            std_mat = stds_flat.reshape(n_cand, n_sup)
        else:
            base_ds = [self.difficulty_estimator.baseline_difficulty(c, context) for c in valid_candidates]
            pred_mat = np.repeat(np.asarray(base_ds, dtype=np.float64)[:, None], n_sup, axis=1)
            std_mat = np.full((n_cand, n_sup), 0.08, dtype=np.float64)

        reg = context.region
        target_vec = np.clip(0.22 + 0.63 * support_pts, reg.min_difficulty, reg.max_difficulty)
        target_mean = float(np.sum(support_probs * target_vec))

        eff_w_b = cfg.w_b * (1.0 - u_b) if use_behavioural_model else 0.0
        weights = ObjectiveWeights(
            lambda_d=cfg.w_d,
            lambda_b=eff_w_b,
            lambda_n=cfg.w_n,
            lambda_c=cfg.w_c,
            risk_beta=cfg.alpha_safe if use_posterior_propagation else 0.0,
        )

        scored_records: list[tuple[CandidateEvaluation, float, float]] = []
        for idx, comp in enumerate(valid_candidates):
            d_row = pred_mat[idx]
            s_row = std_mat[idx]
            d_mean = float(np.sum(support_probs * d_row))
            d_epistemic_var = float(np.sum(support_probs * (d_row - d_mean) ** 2))
            d_model_var = float(np.sum(support_probs * (s_row ** 2)))
            d_total_std = math.sqrt(max(0.0, d_epistemic_var + d_model_var))

            qd_bar = 0.0
            r_tail = 0.0
            for j in range(n_sup):
                p_m = float(support_probs[j])
                diff = float(d_row[j] - target_vec[j])
                sig_m = float(s_row[j])
                denom_qd = 2.0 * (cfg.suitability_sigma ** 2 + (sig_m ** 2 if use_posterior_propagation else 0.0))
                qd_bar += p_m * math.exp(-(diff * diff) / denom_qd)

                tot_sig = math.sqrt(sig_m * sig_m + cfg.obs_sigma * cfg.obs_sigma)
                hi_z = (float(target_vec[j]) + cfg.delta_safe - float(d_row[j])) / max(tot_sig, 1e-6)
                lo_z = (float(target_vec[j]) - cfg.delta_safe - float(d_row[j])) / max(tot_sig, 1e-6)
                r_tail += p_m * (1.0 - _norm_cdf(hi_z) + _norm_cdf(lo_z))

            qb = self.behaviour_evaluator.evaluate(comp, b_vec) if use_behavioural_model else 0.5
            novelty_rep = (
                self.novelty_evaluator.evaluate(comp, context.history)
                if use_history_novelty
                else self.novelty_evaluator.evaluate(comp, [])
            )
            qn = novelty_rep.novelty_score
            qc = self.context_evaluator.evaluate(comp, context).context_score

            total_utility = cfg.w_d * qd_bar + eff_w_b * qb + cfg.w_n * qn + cfg.w_c * qc
            if use_behavioural_model and use_playstyle_uncertainty:
                total_utility += cfg.w_b * u_b * 0.5

            info_gain = 0.5 * math.log1p(d_epistemic_var / max(d_model_var + cfg.obs_sigma ** 2, 1e-6))

            ev = CandidateEvaluation(
                composition=comp,
                qd=qd_bar,
                qb=qb,
                qn=qn,
                qc=qc,
                predicted_difficulty=d_mean,
                baseline_difficulty=self.difficulty_estimator.baseline_difficulty(comp, context),
                target_difficulty=target_mean,
                difficulty_uncertainty=d_total_std,
                risk_penalty=r_tail,
                total_score=total_utility,
                novelty_report=novelty_rep,
            )
            scored_records.append((ev, r_tail, info_gain))

        if use_posterior_propagation:
            safe_records = [rec for rec in scored_records if rec[1] <= cfg.alpha_safe]
            if not safe_records:
                safe_records = sorted(scored_records, key=lambda x: (x[1], -x[0].total_score))[: cfg.fallback_top_k]
        else:
            safe_records = list(scored_records)

        if use_information_ratio and use_posterior_propagation:
            u_max = max(rec[0].total_score for rec in safe_records)
            ranked_safe = sorted(
                safe_records,
                key=lambda rec: (
                    ((u_max - rec[0].total_score + 0.02) ** 2) / max(rec[2] + 0.01, 1e-6),
                    -rec[0].total_score,
                    rec[0].composition.signature,
                ),
            )
        else:
            ranked_safe = sorted(
                safe_records,
                key=lambda rec: (-rec[0].total_score, rec[1], rec[0].composition.signature),
            )

        best_ev, best_tail, _ = ranked_safe[0]
        if not use_information_ratio and seed is not None and len(ranked_safe) > 1:
            best_score = best_ev.total_score
            near_ties = [rec for rec in ranked_safe if (best_score - rec[0].total_score) <= cfg.tie_epsilon]
            if len(near_ties) > 1:
                rng = random.Random(seed)
                best_ev, best_tail, _ = rng.choice(near_ties)

        all_ranked = tuple(
            rec[0] for rec in sorted(scored_records, key=lambda r: (-r[0].total_score, r[0].composition.signature))
        )
        comp_str = ", ".join(f"{k}x{v}" for k, v in best_ev.composition.counts.items())
        explanation = (
            f"BRS-EC selected [{comp_str}] from {len(safe_records)}/{n_cand} safe candidates "
            f"({len(rejected)} rejected): E[Qd]={best_ev.qd:.3f}, R_tail={best_tail:.3f}, "
            f"Qb={best_ev.qb:.3f}, Qn={best_ev.qn:.3f}, Qc={best_ev.qc:.3f}, "
            f"theta_c={belief.skill_mean:.2f}+/-{belief.skill_std:.2f}, u_b={u_b:.2f}."
        )
        return PosteriorSelectionResult(
            selected=best_ev,
            selected_tail_risk=best_tail,
            safe_pool_size=len(safe_records),
            ranked_candidates=all_ranked,
            rejected_candidates=tuple(rejected),
            weights=weights,
            explanation=explanation,
        )
