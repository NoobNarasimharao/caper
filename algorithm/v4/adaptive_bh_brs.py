"""Adaptive-Horizon & OOD-Calibrated BH-BRS Engine (CAPER v0.4.0 Candidate).

Supports systematic empirical comparison across:
    - 'always_h1': Matched H=1 control
    - 'always_h2': Original BH-BRS (H=2 Blackwell VoI every step)
    - 'std_gated': Activates H=2 iff skill_std >= std_threshold (uncertainty-gated)
    - 'entropy_gated': Activates H=2 iff normalized posterior entropy >= entropy_threshold
    - 'info_gated': Activates H=2 iff max pool epistemic std >= ep_threshold or shift_prob >= shift_thr
    - 'cold_or_shift_gated': Activates H=2 iff observation_count < cold_steps or shift_prob >= shift_thr
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import random
import time
from typing import Literal, Sequence
import uuid

import numpy as np
from scipy.special import ndtr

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
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.belief_v4 import BeliefConfigV4, BeliefStateV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext

HorizonMode = Literal[
    "always_h1",
    "always_h2",
    "std_gated",
    "entropy_gated",
    "info_gated",
    "cold_or_shift_gated",
]

_GH_NODES = (-math.sqrt(3.0), 0.0, math.sqrt(3.0))
_GH_WEIGHTS = (1.0 / 6.0, 2.0 / 3.0, 1.0 / 6.0)


@dataclass(frozen=True)
class AdaptiveBhBrsConfig:
    """Configurable gating and selection parameters for Phase 4 study candidate evaluation."""

    horizon_mode: HorizonMode = "always_h2"
    std_threshold: float = 0.11
    entropy_threshold: float = 0.72
    epistemic_spread_threshold: float = 0.055
    shift_prob_threshold: float = 0.20
    cold_steps_limit: int = 5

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

    @classmethod
    def frozen_v4(cls) -> AdaptiveBhBrsConfig:
        """Return the frozen Phase 4 adaptive horizon policy (H=2 if count < 4 or shift >= 0.20)."""
        return cls(
            horizon_mode="cold_or_shift_gated",
            cold_steps_limit=4,
            shift_prob_threshold=0.20,
        )


@dataclass(frozen=True)
class AdaptiveBhBrsGeneratedEncounter:
    """Complete encounter diagnostics including lookahead horizon activation metadata."""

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
    lookahead_horizon_used: int
    posterior_entropy: float
    skill_shift_prob: float
    style_shift_prob: float


class AdaptiveBhBrsEngine:
    """Phase 4 Engine supporting Adaptive-Horizon H=2, OOD Calibration, and K-BOCPD variants."""

    def __init__(
        self,
        config: CaperConfig | None = None,
        library: ArchetypeLibrary | None = None,
        ml_model_v3: CalibratedDifficultyModelV3 | None = None,
        ood_wrapper: OodCalibrationWrapper | None = None,
        belief_config: BeliefConfigV4 | None = None,
        selector_config: AdaptiveBhBrsConfig | None = None,
        algorithm_version: str = "caper-bhbrs-v0.4.0",
    ) -> None:
        self.config = config or CaperConfig()
        self.library = library or build_default_archetype_library()
        self.belief_config = belief_config or BeliefConfigV4()
        self.selector_config = selector_config or AdaptiveBhBrsConfig()
        self.algorithm_version = algorithm_version

        self.ml_model_v3 = ml_model_v3
        self.ood_wrapper = ood_wrapper or OodCalibrationWrapper(ml_model=ml_model_v3, library=self.library)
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
        self._arch_order = tuple(self.library.list_ids())
        self._table_cache: dict[tuple[object, ...], tuple[np.ndarray, np.ndarray, np.ndarray]] = {}
        self._beliefs: dict[str, BeliefStateV4] = {}

    def get_or_create_belief(self, player_id: str) -> BeliefStateV4:
        if player_id not in self._beliefs:
            self._beliefs[player_id] = BeliefStateV4(config=self.belief_config)
        return self._beliefs[player_id]

    def set_belief(self, player_id: str, belief: BeliefStateV4) -> None:
        self._beliefs[player_id] = belief

    def reset_player(self, player_id: str) -> None:
        self._beliefs[player_id] = BeliefStateV4(config=self.belief_config)

    def _coverage_counts(self, history: Sequence[EncounterHistoryEntry]) -> np.ndarray:
        vec = np.zeros(len(self._arch_order), dtype=np.float64)
        recent = list(history[-self.selector_config.history_window :])
        n_hist = len(recent)
        for idx, entry in enumerate(recent):
            decay = self.selector_config.history_decay ** (n_hist - 1 - idx)
            for a_idx, arch_id in enumerate(self._arch_order):
                vec[a_idx] += decay * float(entry.composition.get(arch_id, 0))
        return vec

    @staticmethod
    def _submodular_diversity(comp_counts: np.ndarray, hist_vec: np.ndarray) -> float:
        """Normalized concave coverage marginal score in [0, 1] from Phi(h) = sum(sqrt(h_a))."""
        tot = float(np.sum(comp_counts))
        if tot <= 0.0:
            return 0.0
        gain = float(np.sum(np.sqrt(hist_vec + comp_counts) - np.sqrt(hist_vec)))
        max_gain = float(np.sum(np.sqrt(comp_counts)))
        return max(0.0, min(1.0, gain / max(max_gain, 1e-6)))

    def _get_region_tables(
        self,
        valid_candidates: Sequence[EncounterComposition],
        belief: BeliefStateV4,
        context: WorldContext,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        b_vec = belief.behaviour_vector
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
        res = self.ood_wrapper.predict_region_tables(
            candidates=valid_candidates,
            context=context,
            beh_aggressive=float(key[2]),
            beh_defensive=float(key[3]),
            beh_resource=float(key[4]),
            grid_c=belief.grid_c,
        )
        if len(self._table_cache) < 512:
            self._table_cache[key] = res
        return res

    def _vectorized_qd_and_overload(
        self,
        pred_mat: np.ndarray,
        rf_std_mat: np.ndarray,
        tot_std_mat: np.ndarray,
        target_vec: np.ndarray,
        p_skill: np.ndarray,
    ) -> tuple[np.ndarray, np.ndarray]:
        cfg = self.selector_config
        diff = pred_mat - target_vec[None, :]
        denom_qd = 2.0 * (cfg.suitability_sigma ** 2 + rf_std_mat ** 2)
        qd_bar = np.exp(-(diff * diff) / denom_qd) @ p_skill
        z_over = (target_vec[None, :] + cfg.delta_overload - pred_mat) / np.maximum(tot_std_mat, 1e-4)
        r_over = (1.0 - ndtr(z_over)) @ p_skill
        return qd_bar, r_over

    def _should_activate_h2(
        self,
        belief: BeliefStateV4,
        d_ep_var_vec: np.ndarray,
        pool_indices: Sequence[int],
    ) -> bool:
        cfg = self.selector_config
        mode = cfg.horizon_mode
        if len(pool_indices) <= 1 or mode in ("always_h1", "fixed_h1"):
            return False
        if mode in ("always_h2", "fixed_h2"):
            return True
        if mode == "std_gated":
            return belief.skill_std >= cfg.std_threshold
        if mode == "entropy_gated":
            return belief.posterior_entropy_normalized >= cfg.entropy_threshold
        if mode == "info_gated":
            max_ep = max(math.sqrt(max(0.0, float(d_ep_var_vec[i]))) for i in pool_indices)
            return max_ep >= cfg.epistemic_spread_threshold or belief.last_skill_shift_prob >= cfg.shift_prob_threshold
        if mode == "cold_or_shift_gated":
            return (
                belief.observation_count < cfg.cold_steps_limit
                or belief.last_skill_shift_prob >= cfg.shift_prob_threshold
            )
        raise ValueError(f"Unknown horizon_mode: {mode!r}")

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
        include_invalid_probes: bool = False,
    ) -> AdaptiveBhBrsGeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(
            context=world_context,
            seed=seed,
            include_known_invalid_probes=include_invalid_probes,
        )
        if not pool.valid:
            raise RuntimeError(f"No valid compositions for region {world_context.region_id!r}.")

        cfg = self.selector_config
        belief = self.get_or_create_belief(player_profile.player_id)
        b_vec = belief.behaviour_vector
        u_b = belief.behaviour_uncertainty
        p_skill = belief.p_skill

        pred_mat, rf_std_mat, tot_std_mat = self._get_region_tables(pool.valid, belief, world_context)
        reg = world_context.region
        target_vec = np.clip(0.22 + 0.63 * belief.grid_c, reg.min_difficulty, reg.max_difficulty)
        target_mean = float(np.sum(p_skill * target_vec))

        eff_w_b = cfg.w_b * (1.0 - u_b)
        weights = ObjectiveWeights(
            lambda_d=cfg.w_d,
            lambda_b=eff_w_b,
            lambda_n=cfg.w_n,
            lambda_c=cfg.w_c,
            risk_beta=cfg.alpha_overload,
        )

        qd_vec, over_vec = self._vectorized_qd_and_overload(pred_mat, rf_std_mat, tot_std_mat, target_vec, p_skill)
        hist_vec = self._coverage_counts(world_context.history)
        cand_counts = np.asarray([c.to_count_vector(self._arch_order) for c in pool.valid], dtype=np.float64)
        qb_vec = np.array([self.behaviour_evaluator.evaluate(c, b_vec) for c in pool.valid], dtype=np.float64)
        qc_vec = np.array([self.context_evaluator.evaluate(c, world_context).context_score for c in pool.valid], dtype=np.float64)
        div_vec = np.array([self._submodular_diversity(cand_counts[i], hist_vec) for i in range(len(pool.valid))], dtype=np.float64)
        std_novelty_reports = [self.novelty_evaluator.evaluate(c, world_context.history) for c in pool.valid]

        static_util = cfg.w_d * qd_vec + eff_w_b * qb_vec + cfg.w_n * div_vec + cfg.w_c * qc_vec + cfg.w_b * u_b * 0.5
        safe_indices = [i for i in range(len(pool.valid)) if float(over_vec[i]) <= cfg.alpha_overload]
        safe_pool_size = len(safe_indices)
        rejected_unsafe_count = len(pool.valid) - safe_pool_size
        safety_fallback_triggered = safe_pool_size == 0

        if not safety_fallback_triggered:
            pool_indices = safe_indices
        else:
            min_risk = float(np.min(over_vec))
            pool_indices = [i for i in range(len(pool.valid)) if float(over_vec[i]) <= min_risk + 0.025]

        d_mean_vec = pred_mat @ p_skill
        d_ep_var_vec = (pred_mat - d_mean_vec[:, None]) ** 2 @ p_skill
        d_mod_var_vec = (rf_std_mat ** 2) @ p_skill
        d_tot_std_vec = np.sqrt(np.maximum(0.0, d_ep_var_vec + d_mod_var_vec))

        lookahead_bonus = np.zeros(len(pool.valid), dtype=np.float64)
        voi_by_idx = np.zeros(len(pool.valid), dtype=np.float64)
        run_h2 = self._should_activate_h2(belief, d_ep_var_vec, pool_indices)
        horizon_used = 2 if run_h2 else 1

        if run_h2:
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
                div_next = np.array([self._submodular_diversity(cand_counts[j], hist_next) for j in range(len(pool.valid))], dtype=np.float64)
                u_no_learn = cfg.w_d * qd_vec + eff_w_b * qb_vec + cfg.w_n * div_next + cfg.w_c * qc_vec + cfg.w_b * u_b * 0.5
                safe_b = over_vec <= cfg.alpha_overload
                v1_prior = float(np.max(u_no_learn[safe_b])) if np.any(safe_b) else float(np.max(u_no_learn[over_vec <= float(np.min(over_vec)) + 0.025]))

                expected_v1 = 0.0
                for z_node, w_quad in zip(_GH_NODES, _GH_WEIGHTS):
                    y_branch = max(0.01, min(0.99, mu_y + z_node * sig_y))
                    p_next = belief.simulate_hypothetical_skill_posterior(
                        y_strain=y_branch,
                        predicted_mu_grid=pred_mat[i],
                        predicted_tot_sigma_grid=tot_std_mat[i],
                        use_regime_switching=True,
                    )
                    qd_next, over_next = self._vectorized_qd_and_overload(pred_mat, rf_std_mat, tot_std_mat, target_vec, p_next)
                    u_next = cfg.w_d * qd_next + eff_w_b * qb_vec + cfg.w_n * div_next + cfg.w_c * qc_vec + cfg.w_b * u_b * 0.5
                    safe_n = over_next <= cfg.alpha_overload
                    v1_b = float(np.max(u_next[safe_n])) if np.any(safe_n) else float(np.max(u_next[over_next <= float(np.min(over_next)) + 0.025]))
                    expected_v1 += w_quad * v1_b

                pure_voi = max(0.0, expected_v1 - v1_prior)
                lookahead_bonus[i] = cfg.lookahead_gamma * pure_voi
                voi_by_idx[i] = pure_voi
            candidate_rank_indices = pool_indices
        else:
            candidate_rank_indices = pool_indices

        total_scores = static_util + lookahead_bonus
        best_idx = max(
            candidate_rank_indices,
            key=lambda i: (round(float(total_scores[i]), 7), -round(float(over_vec[i]), 6), pool.valid[i].signature),
        )
        if seed is not None and len(candidate_rank_indices) > 1:
            best_sc = float(total_scores[best_idx])
            near = [i for i in candidate_rank_indices if (best_sc - float(total_scores[i])) <= cfg.tie_epsilon]
            if len(near) > 1:
                best_idx = random.Random(seed).choice(near)

        evals_by_idx: dict[int, CandidateEvaluation] = {}
        for i, comp in enumerate(pool.valid):
            evals_by_idx[i] = CandidateEvaluation(
                composition=comp,
                qd=float(qd_vec[i]),
                qb=float(qb_vec[i]),
                qn=float(div_vec[i]),
                qc=float(qc_vec[i]),
                predicted_difficulty=float(d_mean_vec[i]),
                baseline_difficulty=self.difficulty_estimator.baseline_difficulty(comp, world_context),
                target_difficulty=target_mean,
                difficulty_uncertainty=float(d_tot_std_vec[i]),
                risk_penalty=float(over_vec[i]),
                total_score=float(total_scores[i]),
                novelty_report=std_novelty_reports[i],
            )
        best_ev = evals_by_idx[best_idx]
        all_ranked = tuple(sorted(evals_by_idx.values(), key=lambda ev: (-ev.total_score, ev.composition.signature)))

        elapsed_ms = (time.perf_counter_ns() - start_ns) / 1_000_000.0
        enc_id = encounter_id or f"enc_{uuid.uuid4().hex[:12]}"
        ci_low, ci_high = belief.credible_interval(alpha=0.05)
        comp_str = ", ".join(f"{k}x{v}" for k, v in best_ev.composition.counts.items())
        explanation = (
            f"{self.algorithm_version} (H={horizon_used}, {'FALLBACK' if safety_fallback_triggered else f'SAFE {safe_pool_size}/{len(pool.valid)}'}) "
            f"[{comp_str}]: E[Qd]={best_ev.qd:.3f}, R_over={float(over_vec[best_idx]):.3f}, "
            f"VoI={float(voi_by_idx[best_idx]):+.4f}, theta={belief.skill_mean:.2f}+/-{belief.skill_std:.2f}."
        )
        return AdaptiveBhBrsGeneratedEncounter(
            encounter_id=enc_id,
            region_id=world_context.region_id,
            spawn_zone_id=world_context.spawn_zone_id,
            composition=best_ev.composition,
            predicted_difficulty=best_ev.predicted_difficulty,
            baseline_difficulty=best_ev.baseline_difficulty,
            target_difficulty=best_ev.target_difficulty,
            difficulty_uncertainty=best_ev.difficulty_uncertainty,
            difficulty_suitability=best_ev.qd,
            behavioural_suitability=best_ev.qb,
            novelty_score=best_ev.qn,
            context_score=best_ev.qc,
            total_score=best_ev.total_score,
            weights_used=weights,
            capability_confidence_mean=belief.skill_confidence,
            behaviour_confidence_mean=1.0 - belief.behaviour_uncertainty,
            selection_explanation=explanation,
            ranked_candidates=all_ranked,
            rejected_candidates=tuple(pool.rejected),
            generation_latency_ms=elapsed_ms,
            algorithm_version=self.algorithm_version,
            skill_uncertainty_std=belief.skill_std,
            skill_ci_low=ci_low,
            skill_ci_high=ci_high,
            tail_risk=float(over_vec[best_idx]),
            safe_pool_size=safe_pool_size,
            rejected_unsafe_count=rejected_unsafe_count,
            safety_fallback_triggered=safety_fallback_triggered,
            lookahead_voi=float(voi_by_idx[best_idx]),
            lookahead_horizon_used=horizon_used,
            posterior_entropy=belief.posterior_entropy_normalized,
            skill_shift_prob=belief.last_skill_shift_prob,
            style_shift_prob=belief.last_style_shift_prob,
        )

    def update_from_telemetry(
        self,
        player_id: str,
        composition: EncounterComposition,
        world_context: WorldContext,
        telemetry: EncounterTelemetry,
    ) -> BeliefStateV4:
        belief = self.get_or_create_belief(player_id)
        belief.update_playstyle(telemetry=telemetry, use_regime_switching=True)
        b_vec = belief.behaviour_vector
        mu_grid, tot_sig_grid = self.ood_wrapper.predict_single_grid(
            composition, world_context, b_vec.aggressive, b_vec.defensive, b_vec.resource_conscious, belief.grid_c
        )
        belief.update_skill(
            telemetry=telemetry,
            predicted_mu_grid=mu_grid,
            predicted_tot_sigma_grid=tot_sig_grid,
            use_regime_switching=True,
        )
        return belief

    def observe_outcome(
        self,
        generated: AdaptiveBhBrsGeneratedEncounter,
        outcome: object,
        profile: PlayerProfile,
        context: WorldContext,
    ) -> None:
        telemetry = getattr(outcome, "telemetry", None)
        if telemetry is None:
            return
        self.update_from_telemetry(profile.player_id, generated.composition, context, telemetry)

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
        generated: AdaptiveBhBrsGeneratedEncounter,
        telemetry: EncounterTelemetry,
    ) -> None:
        player_profile.stats.total_encounters += 1
        if telemetry.abandoned:
            player_profile.stats.abandoned_encounters += 1
        elif telemetry.completed and telemetry.player_survived:
            player_profile.stats.completed_encounters += 1
        else:
            player_profile.stats.failed_encounters += 1
        self.update_from_telemetry(player_profile.player_id, generated.composition, world_context, telemetry)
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
