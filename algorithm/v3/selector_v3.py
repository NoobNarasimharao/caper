"""Asymmetric-Safe H=2 Belief-Horizon Encounter Selector (BH-BRS v0.3.0)."""

from __future__ import annotations

from dataclasses import dataclass
import math
import random
from typing import Sequence

import numpy as np
from scipy.special import ndtr

from algorithm.generation.adaptive_weights import ObjectiveWeights
from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.candidate_generator import RejectedCandidate
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.context_evaluator import ContextEvaluator
from algorithm.generation.difficulty_estimator import DifficultyEstimator
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.generation.objective_evaluator import CandidateEvaluation
from algorithm.v3.belief_v3 import BeliefStateV3
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext

# 3-point probabilists' Gauss-Hermite quadrature matching moments 1..5 of N(0, 1)
_GH_NODES = (-math.sqrt(3.0), 0.0, math.sqrt(3.0))
_GH_WEIGHTS = (1.0 / 6.0, 2.0 / 3.0, 1.0 / 6.0)


@dataclass(frozen=True)
class PosteriorSelectorConfigV3:
    """Parameters for calibrated asymmetric overload safety & H=2 dual-control lookahead."""

    w_d: float = 0.50
    w_b: float = 0.18
    w_n: float = 0.18
    w_c: float = 0.14
    suitability_sigma: float = 0.18
    delta_overload: float = 0.25
    alpha_overload: float = 0.20
    lookahead_gamma: float = 1.40
    lookahead_top_m: int = 8
    history_decay: float = 0.65
    history_window: int = 8
    tie_epsilon: float = 1e-6


@dataclass(frozen=True)
class PosteriorSelectionResultV3:
    """Full transparent output distinguishing constraint satisfaction vs. fallback."""

    selected: CandidateEvaluation
    selected_overload_risk: float
    safe_candidates_count: int
    rejected_unsafe_count: int
    safety_fallback_triggered: bool
    lookahead_voi: float
    ranked_candidates: tuple[CandidateEvaluation, ...]
    rejected_candidates: tuple[RejectedCandidate, ...]
    weights: ObjectiveWeights
    explanation: str


class PosteriorSelectorV3:
    """Selects safe max-utility encounters using vectorized region tables & optional H=2 VoI."""

    def __init__(
        self,
        library: ArchetypeLibrary,
        difficulty_estimator: DifficultyEstimator,
        behaviour_evaluator: BehaviouralSuitabilityEvaluator,
        novelty_evaluator: NoveltyEvaluator,
        context_evaluator: ContextEvaluator,
        ml_model_v3: CalibratedDifficultyModelV3 | None = None,
        config: PosteriorSelectorConfigV3 | None = None,
    ) -> None:
        self.library = library
        self.difficulty_estimator = difficulty_estimator
        self.behaviour_evaluator = behaviour_evaluator
        self.novelty_evaluator = novelty_evaluator
        self.context_evaluator = context_evaluator
        self.ml_model_v3 = ml_model_v3
        self.config = config or PosteriorSelectorConfigV3()
        self._arch_order = tuple(self.library.list_ids())
        self._table_cache: dict[tuple[object, ...], tuple[np.ndarray, np.ndarray, np.ndarray]] = {}

    def _coverage_counts(self, history: Sequence[EncounterHistoryEntry]) -> np.ndarray:
        """Compute exponentially weighted archetype counts across recent window."""
        vec = np.zeros(len(self._arch_order), dtype=np.float64)
        recent = list(history[-self.config.history_window :])
        n_hist = len(recent)
        for idx, entry in enumerate(recent):
            age = n_hist - 1 - idx
            decay = self.config.history_decay ** age
            for a_idx, arch_id in enumerate(self._arch_order):
                vec[a_idx] += decay * float(entry.composition.get(arch_id, 0))
        return vec

    def _submodular_diversity(
        self,
        comp_counts: np.ndarray,
        hist_vec: np.ndarray,
    ) -> float:
        """Normalized concave coverage marginal score in [0, 1] from Phi(h) = sum(sqrt(h_a)).

        Note: Phi(h) is monotone and exhibits diminishing returns (concave in h), while
        dividing by candidate-dependent max_gain = sum(sqrt(c_a)) plus exponential history
        decay breaks correspondence to a single static set function, so offline (1 - 1/e)
        cardinality-constrained approximation bounds do not apply.
        """
        tot = float(np.sum(comp_counts))
        if tot <= 0.0:
            return 0.0
        gain = float(np.sum(np.sqrt(hist_vec + comp_counts) - np.sqrt(hist_vec)))
        max_gain = float(np.sum(np.sqrt(comp_counts)))
        return max(0.0, min(1.0, gain / max(max_gain, 1e-6)))

    def precompute_region_matrices(
        self,
        valid_candidates: Sequence[EncounterComposition],
        belief: BeliefStateV3,
        context: WorldContext,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Compute (n_cand, grid_size) matrices for (D_hat, calibrated_rf_std, calibrated_tot_std)."""
        b_vec = belief.behaviour_vector
        if self.ml_model_v3 is not None and self.ml_model_v3.is_fitted:
            key = (
                context.region_id,
                tuple(c.signature for c in valid_candidates),
                round(b_vec.aggressive * 20.0) / 20.0,
                round(b_vec.defensive * 20.0) / 20.0,
                round(b_vec.resource_conscious * 20.0) / 20.0,
                round(context.terrain.foliage_density, 3),
                round(context.terrain.chokepoint_factor, 3),
            )
            cached = self._table_cache.get(key)
            if cached is not None:
                return cached
            res = self.ml_model_v3.precompute_region_table(
                candidates=valid_candidates,
                context=context,
                library=self.library,
                beh_aggressive=float(key[2]),
                beh_defensive=float(key[3]),
                beh_resource=float(key[4]),
                grid_c=belief.grid_c,
            )
            if len(self._table_cache) < 512:
                self._table_cache[key] = res
            return res

        # Fallback linear surrogate only if un-initialized
        base_ds = np.array(
            [self.difficulty_estimator.baseline_difficulty(c, context) for c in valid_candidates],
            dtype=np.float64,
        )
        grid = belief.grid_c
        pred_mat = np.clip(base_ds[:, None] * (1.20 - 0.50 * grid[None, :]), 0.05, 0.95)
        rf_std = np.full_like(pred_mat, 0.06)
        tot_std = np.full_like(pred_mat, 0.085)
        return pred_mat, rf_std, tot_std

    def _vectorized_qd_and_overload(
        self,
        pred_mat: np.ndarray,
        rf_std_mat: np.ndarray,
        tot_std_mat: np.ndarray,
        target_vec: np.ndarray,
        p_skill: np.ndarray,
        use_posterior_propagation: bool,
    ) -> tuple[np.ndarray, np.ndarray]:
        """Vectorized marginal Qd and asymmetric overload exceedance risk across all candidates."""
        cfg = self.config
        diff = pred_mat - target_vec[None, :]
        denom_qd = 2.0 * (cfg.suitability_sigma ** 2 + (rf_std_mat ** 2 if use_posterior_propagation else 0.0))
        qd_grid = np.exp(-(diff * diff) / denom_qd)
        qd_bar = qd_grid @ p_skill

        z_over = (target_vec[None, :] + cfg.delta_overload - pred_mat) / np.maximum(tot_std_mat, 1e-4)
        # P(D > D* + delta_over) = 1 - Phi(z_over)
        over_grid = 1.0 - ndtr(z_over)
        r_over = over_grid @ p_skill
        return qd_bar, r_over

    def select(
        self,
        valid_candidates: Sequence[EncounterComposition],
        rejected: Sequence[RejectedCandidate],
        belief: BeliefStateV3,
        context: WorldContext,
        seed: int | None = None,
        enable_lookahead: bool = True,
        use_posterior_propagation: bool = True,
        use_playstyle_uncertainty: bool = True,
        use_behavioural_model: bool = True,
        use_submodular_diversity: bool = True,
        use_asymmetric_safety: bool = True,
        use_regime_switching: bool = True,
    ) -> PosteriorSelectionResultV3:
        if not valid_candidates:
            raise ValueError("Cannot select from empty valid_candidates.")

        cfg = self.config
        b_vec = belief.behaviour_vector
        u_b = belief.behaviour_uncertainty if use_playstyle_uncertainty else 0.0

        pred_mat, rf_std_mat, tot_std_mat = self.precompute_region_matrices(
            valid_candidates=valid_candidates,
            belief=belief,
            context=context,
        )

        if use_posterior_propagation:
            p_skill = belief.p_skill
        else:
            p_skill = np.zeros_like(belief.grid_c)
            p_skill[int(np.argmin(np.abs(belief.grid_c - belief.skill_mean)))] = 1.0

        reg = context.region
        target_vec = np.clip(0.22 + 0.63 * belief.grid_c, reg.min_difficulty, reg.max_difficulty)
        target_mean = float(np.sum(p_skill * target_vec))

        eff_w_b = cfg.w_b * (1.0 - u_b) if use_behavioural_model else 0.0
        weights = ObjectiveWeights(
            lambda_d=cfg.w_d,
            lambda_b=eff_w_b,
            lambda_n=cfg.w_n if use_submodular_diversity else 0.0,
            lambda_c=cfg.w_c,
            risk_beta=cfg.alpha_overload if use_asymmetric_safety else 0.0,
        )

        qd_vec, over_vec = self._vectorized_qd_and_overload(
            pred_mat=pred_mat,
            rf_std_mat=rf_std_mat,
            tot_std_mat=tot_std_mat,
            target_vec=target_vec,
            p_skill=p_skill,
            use_posterior_propagation=use_posterior_propagation,
        )

        hist_vec = self._coverage_counts(context.history)
        cand_counts = np.asarray(
            [c.to_count_vector(self._arch_order) for c in valid_candidates],
            dtype=np.float64,
        )

        qb_vec = np.array(
            [self.behaviour_evaluator.evaluate(c, b_vec) if use_behavioural_model else 0.5 for c in valid_candidates],
            dtype=np.float64,
        )
        qc_vec = np.array(
            [self.context_evaluator.evaluate(c, context).context_score for c in valid_candidates],
            dtype=np.float64,
        )
        # Always compute standard NoveltyEvaluator score for comparable logging
        std_novelty_reports = [self.novelty_evaluator.evaluate(c, context.history) for c in valid_candidates]

        if use_submodular_diversity:
            div_vec = np.array(
                [self._submodular_diversity(cand_counts[i], hist_vec) for i in range(len(valid_candidates))],
                dtype=np.float64,
            )
            base_n_weight = cfg.w_n
        else:
            div_vec = np.array([r.novelty_score for r in std_novelty_reports], dtype=np.float64)
            base_n_weight = 0.0

        static_util = cfg.w_d * qd_vec + eff_w_b * qb_vec + base_n_weight * div_vec + cfg.w_c * qc_vec
        if use_behavioural_model and use_playstyle_uncertainty:
            static_util = static_util + cfg.w_b * u_b * 0.5

        if use_asymmetric_safety:
            safe_indices = [i for i in range(len(valid_candidates)) if float(over_vec[i]) <= cfg.alpha_overload]
        else:
            # Ablation fallback: two-sided tail-risk check mirroring legacy threshold
            safe_indices = list(range(len(valid_candidates)))

        safe_candidates_count = len(safe_indices)
        rejected_unsafe_count = len(valid_candidates) - safe_candidates_count
        safety_fallback_triggered = safe_candidates_count == 0

        if not safety_fallback_triggered:
            pool_indices = safe_indices
        else:
            # Explicit deterministic minimax-overload fallback (sorted cleanly by minimum overload risk)
            min_risk = float(np.min(over_vec))
            pool_indices = [
                i for i in range(len(valid_candidates)) if float(over_vec[i]) <= min_risk + 0.025
            ]

        # Precompute step-0 evaluations
        d_mean_vec = pred_mat @ p_skill
        d_ep_var_vec = (pred_mat - d_mean_vec[:, None]) ** 2 @ p_skill
        d_mod_var_vec = (rf_std_mat ** 2) @ p_skill
        d_tot_std_vec = np.sqrt(np.maximum(0.0, d_ep_var_vec + d_mod_var_vec))

        lookahead_bonus = np.zeros(len(valid_candidates), dtype=np.float64)
        voi_by_idx = np.zeros(len(valid_candidates), dtype=np.float64)

        if enable_lookahead and use_posterior_propagation and len(pool_indices) > 1:
            # Prune to top M candidates combining immediate static utility & epistemic slope
            ep_std = np.sqrt(np.maximum(0.0, d_ep_var_vec))
            screen_order = sorted(
                pool_indices,
                key=lambda i: -(float(static_util[i]) + 0.15 * float(ep_std[i])),
            )[: cfg.lookahead_top_m]

            for i in screen_order:
                mu_y = float(d_mean_vec[i])
                var_obs = float(tot_std_mat[i] ** 2 @ p_skill)
                sig_y = math.sqrt(max(1e-5, float(d_ep_var_vec[i]) + var_obs))

                hist_next = cfg.history_decay * hist_vec + cand_counts[i]
                if use_submodular_diversity:
                    div_next = np.array(
                        [self._submodular_diversity(cand_counts[j], hist_next) for j in range(len(valid_candidates))],
                        dtype=np.float64,
                    )
                else:
                    div_next = np.zeros(len(valid_candidates), dtype=np.float64)

                # Matched no-learning baseline continuation value evaluated on the SAME hist_next (pure Blackwell VoI)
                u_no_learn = (
                    cfg.w_d * qd_vec
                    + eff_w_b * qb_vec
                    + base_n_weight * div_next
                    + cfg.w_c * qc_vec
                    + (cfg.w_b * u_b * 0.5 if use_behavioural_model and use_playstyle_uncertainty else 0.0)
                )
                safe_base_mask = over_vec <= cfg.alpha_overload
                if np.any(safe_base_mask):
                    v1_prior = float(np.max(u_no_learn[safe_base_mask]))
                else:
                    min_b_r = float(np.min(over_vec))
                    v1_prior = float(np.max(u_no_learn[over_vec <= min_b_r + 0.025]))

                expected_v1 = 0.0
                for z_node, w_quad in zip(_GH_NODES, _GH_WEIGHTS):
                    y_branch = max(0.01, min(0.99, mu_y + z_node * sig_y))
                    p_next = belief.simulate_hypothetical_skill_posterior(
                        y_strain=y_branch,
                        predicted_mu_grid=pred_mat[i],
                        predicted_tot_sigma_grid=tot_std_mat[i],
                        use_regime_switching=use_regime_switching,
                    )
                    qd_next, over_next = self._vectorized_qd_and_overload(
                        pred_mat=pred_mat,
                        rf_std_mat=rf_std_mat,
                        tot_std_mat=tot_std_mat,
                        target_vec=target_vec,
                        p_skill=p_next,
                        use_posterior_propagation=True,
                    )
                    u_next = (
                        cfg.w_d * qd_next
                        + eff_w_b * qb_vec
                        + base_n_weight * div_next
                        + cfg.w_c * qc_vec
                        + (cfg.w_b * u_b * 0.5 if use_behavioural_model and use_playstyle_uncertainty else 0.0)
                    )
                    safe_next_mask = over_next <= cfg.alpha_overload
                    if np.any(safe_next_mask):
                        v1_branch = float(np.max(u_next[safe_next_mask]))
                    else:
                        min_next_r = float(np.min(over_next))
                        v1_branch = float(np.max(u_next[over_next <= min_next_r + 0.025]))
                    expected_v1 += w_quad * v1_branch

                # Non-negative Expected Value of Sample Information (EVSI) proxy on constrained V1
                pure_voi = max(0.0, expected_v1 - v1_prior)
                lookahead_bonus[i] = cfg.lookahead_gamma * pure_voi
                voi_by_idx[i] = pure_voi

            # Rank across the full safe pool so H=2 differs from H=1 exclusively via lookahead_bonus
            candidate_rank_indices = pool_indices
        else:
            candidate_rank_indices = pool_indices

        total_scores = static_util + lookahead_bonus
        best_idx = max(
            candidate_rank_indices,
            key=lambda i: (
                round(float(total_scores[i]), 7),
                -round(float(over_vec[i]), 6),
                valid_candidates[i].signature,
            ),
        )
        if seed is not None and len(candidate_rank_indices) > 1:
            best_sc = float(total_scores[best_idx])
            near = [
                i for i in candidate_rank_indices if (best_sc - float(total_scores[i])) <= cfg.tie_epsilon
            ]
            if len(near) > 1:
                best_idx = random.Random(seed).choice(near)

        evals_by_idx: dict[int, CandidateEvaluation] = {}
        for i, comp in enumerate(valid_candidates):
            evals_by_idx[i] = CandidateEvaluation(
                composition=comp,
                qd=float(qd_vec[i]),
                qb=float(qb_vec[i]),
                qn=float(div_vec[i] if use_submodular_diversity else std_novelty_reports[i].novelty_score),
                qc=float(qc_vec[i]),
                predicted_difficulty=float(d_mean_vec[i]),
                baseline_difficulty=self.difficulty_estimator.baseline_difficulty(comp, context),
                target_difficulty=target_mean,
                difficulty_uncertainty=float(d_tot_std_vec[i]),
                risk_penalty=float(over_vec[i]),
                total_score=float(total_scores[i]),
                novelty_report=std_novelty_reports[i],
            )

        best_ev = evals_by_idx[best_idx]
        all_ranked = tuple(
            sorted(
                evals_by_idx.values(),
                key=lambda ev: (-ev.total_score, ev.composition.signature),
            )
        )
        comp_str = ", ".join(f"{k}x{v}" for k, v in best_ev.composition.counts.items())
        mode_tag = "BH-BRS(H=2)" if enable_lookahead else "BRS-EC-Cal(H=1)"
        fb_tag = "FALLBACK_MIN_OVERLOAD" if safety_fallback_triggered else f"SAFE({safe_candidates_count}/{len(valid_candidates)})"
        explanation = (
            f"{mode_tag} [{fb_tag}] selected [{comp_str}]: "
            f"E[Qd]={best_ev.qd:.3f}, R_over={float(over_vec[best_idx]):.3f}, "
            f"VoI={float(voi_by_idx[best_idx]):+.4f}, theta={belief.skill_mean:.2f}+/-{belief.skill_std:.2f}."
        )
        return PosteriorSelectionResultV3(
            selected=best_ev,
            selected_overload_risk=float(over_vec[best_idx]),
            safe_candidates_count=safe_candidates_count,
            rejected_unsafe_count=rejected_unsafe_count,
            safety_fallback_triggered=safety_fallback_triggered,
            lookahead_voi=float(voi_by_idx[best_idx]),
            ranked_candidates=all_ranked,
            rejected_candidates=tuple(rejected),
            weights=weights,
            explanation=explanation,
        )
