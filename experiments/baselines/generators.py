"""Baseline encounter generators (Fixed, Random, Continuous DDA, LinUCB, D-LinUCB, FBCA, Fixed-MOO, Pareto Knee)."""

from __future__ import annotations

import math
import random
import time
import uuid

import numpy as np

from algorithm.caper import GeneratedEncounter
from algorithm.config import CaperConfig
from algorithm.generation.adaptive_weights import FixedWeightsPolicy, ObjectiveWeights
from algorithm.generation.archetypes import ArchetypeLibrary, build_default_archetype_library
from algorithm.generation.behavioural_suitability import BehaviouralSuitabilityEvaluator
from algorithm.generation.candidate_generator import CandidateGenerator
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.context_evaluator import ContextEvaluator
from algorithm.generation.difficulty_estimator import (
    DifficultyEstimator,
    MLDifficultyModel,
    build_difficulty_features,
)
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import extract_observed_difficulty
from algorithm.world_model.context import WorldContext


class _BaseBaselineGenerator:
    """Shared evaluation helper so baseline outputs report comparable metrics."""

    algorithm_version: str = "baseline"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
    ) -> None:
        self.config = config or CaperConfig()
        self.library = library or build_default_archetype_library()
        self.constraint_engine = CompositionConstraintEngine(self.library)
        self.candidate_generator = CandidateGenerator(self.library, self.constraint_engine)
        self.difficulty_estimator = DifficultyEstimator(self.library, ml_model=ml_model)
        self.behaviour_evaluator = BehaviouralSuitabilityEvaluator(self.library)
        self.novelty_evaluator = NoveltyEvaluator(
            archetype_order=self.library.list_ids(),
            history_window=self.config.world.history_window,
        )
        self.context_evaluator = ContextEvaluator(self.constraint_engine)

    def _package_result(
        self,
        comp: EncounterComposition,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        start_ns: int,
        encounter_id: str | None,
        explanation: str,
        target_diff_override: float | None = None,
        predicted_diff_override: float | None = None,
    ) -> GeneratedEncounter:
        ctx_eval = self.context_evaluator.evaluate(comp, world_context)
        pred = self.difficulty_estimator.predict(comp, player_profile.capability, world_context)
        pred_d = predicted_diff_override if predicted_diff_override is not None else pred.predicted_difficulty
        target_d = (
            target_diff_override
            if target_diff_override is not None
            else self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)
        )
        qd = self.difficulty_estimator.suitability(pred_d, target_d)
        qb = self.behaviour_evaluator.evaluate(comp, player_profile.behaviour)
        qn = self.novelty_evaluator.evaluate(comp, world_context.history).novelty_score
        qc = ctx_eval.context_score
        latency_ms = (time.perf_counter_ns() - start_ns) / 1_000_000.0
        return GeneratedEncounter(
            encounter_id=encounter_id or f"enc_{uuid.uuid4().hex[:12]}",
            region_id=world_context.region_id,
            spawn_zone_id=world_context.spawn_zone_id,
            composition=comp,
            predicted_difficulty=pred_d,
            baseline_difficulty=pred.baseline_difficulty,
            target_difficulty=target_d,
            difficulty_uncertainty=pred.uncertainty_std,
            difficulty_suitability=qd,
            behavioural_suitability=qb,
            novelty_score=qn,
            context_score=qc,
            total_score=qd,
            weights_used=ObjectiveWeights(1.0, 0.0, 0.0, 0.0, 0.0),
            capability_confidence_mean=player_profile.capability_model.mean_confidence,
            behaviour_confidence_mean=player_profile.behaviour_model.mean_confidence,
            selection_explanation=explanation,
            ranked_candidates=(),
            rejected_candidates=(),
            generation_latency_ms=latency_ms,
            algorithm_version=self.algorithm_version,
        )


class FixedEncounterBaseline(_BaseBaselineGenerator):
    """Baseline A: Static predefined enemy composition per region."""

    algorithm_version = "baseline-fixed-v1"

    DEFAULT_PRESETS: dict[str, dict[str, int]] = {
        "northern_forest": {"scout": 2, "guard": 1},
        "rocky_mountains": {"guard": 2, "elite": 1},
        "ancient_ruins": {"guard": 1, "elite": 1, "commander": 1},
        "village_outskirts": {"scout": 2, "guard": 1},
    }

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        preset = self.DEFAULT_PRESETS.get(world_context.region_id)
        if preset is None:
            pool = self.candidate_generator.generate(world_context, seed=seed)
            comp = pool.valid[0]
        else:
            factions = self.candidate_generator._assign_compatible_factions(preset, world_context)
            comp = EncounterComposition(counts=preset, faction_assignment=factions)
        return self._package_result(
            comp=comp,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Fixed predefined composition for region {world_context.region_id}.",
        )


class UniformRandomBaseline(_BaseBaselineGenerator):
    """Baseline B: Uniform random selection among contextually valid compositions."""

    algorithm_version = "baseline-random-v1"

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=None)
        rng = random.Random(seed)
        comp = rng.choice(pool.valid)
        return self._package_result(
            comp=comp,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Uniform random valid sample from {len(pool.valid)} regional candidates.",
        )


class ConventionalDDABaseline(_BaseBaselineGenerator):
    """Legacy Baseline C: Binary win-rate scalar DDA."""

    algorithm_version = "baseline-dda-v1"

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)

        recent = world_context.recent_history(window=5, region_only=False)
        if not recent:
            target_d = 0.50
        else:
            wins = sum(1 for h in recent if h.completed)
            target_d = 0.25 + 0.60 * (wins / len(recent))
        target_d = max(world_context.region.min_difficulty, min(world_context.region.max_difficulty, target_d))

        preds = self.difficulty_estimator.predict_many(pool.valid, player_profile.capability, world_context)
        scored = sorted(
            ((abs(pred.predicted_difficulty - target_d), comp.signature, comp) for comp, pred in zip(pool.valid, preds)),
            key=lambda x: (x[0], x[1]),
        )
        chosen = scored[0][2]
        return self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Conventional binary-win DDA target={target_d:.2f}.",
            target_diff_override=target_d,
        )


class ContinuousDDABaseline(_BaseBaselineGenerator):
    """Fair Baseline C2: Continuous strain-feedback scalar DDA (PI challenge regulation)."""

    algorithm_version = "baseline-continuous-dda-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
        target_strain: float = 0.48,
        gain_k: float = 0.45,
    ) -> None:
        super().__init__(library=library, ml_model=ml_model, config=config)
        self.target_strain = target_strain
        self.gain_k = gain_k
        self._player_target: dict[str, float] = {}

    def reset_player(self, player_id: str) -> None:
        self._player_target[player_id] = 0.50

    def update_from_strain(self, player_id: str, observed_strain: float, completed: bool = True) -> float:
        """Update per-player scalar target difficulty from observed gameplay strain."""
        cur = self._player_target.get(player_id, 0.50)
        updated = max(0.15, min(0.90, cur + self.gain_k * (self.target_strain - float(observed_strain))))
        self._player_target[player_id] = updated
        return updated

    def sync_profile_after_update(self, profile: PlayerProfile) -> None:
        """Project scalar DDA target back into profile capability estimate for consistent logging."""
        tgt = self._player_target.get(profile.player_id, 0.50)
        est_skill = max(0.05, min(0.95, (tgt - 0.22) / 0.63))
        profile.capability_model._values[0] = est_skill

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        raw_target = self._player_target.get(player_profile.player_id, 0.50)
        target_d = max(world_context.region.min_difficulty, min(world_context.region.max_difficulty, raw_target))

        preds = self.difficulty_estimator.predict_many(pool.valid, player_profile.capability, world_context)
        scored = sorted(
            ((abs(pred.predicted_difficulty - target_d), comp.signature, comp) for comp, pred in zip(pool.valid, preds)),
            key=lambda x: (x[0], x[1]),
        )
        chosen = scored[0][2]
        return self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Continuous scalar DDA matching target={target_d:.2f}.",
            target_diff_override=target_d,
        )

    def observe_outcome(
        self,
        generated: GeneratedEncounter,
        outcome: object,
        profile: PlayerProfile,
        context: WorldContext,
    ) -> None:
        tel = getattr(outcome, "telemetry", None)
        if tel is None:
            return
        y_diff = extract_observed_difficulty(tel)
        cur = self._player_target.get(profile.player_id, 0.50)
        # If encounter felt easier than desired strain (0.48), raise target difficulty; else lower it.
        updated = max(0.15, min(0.90, cur + self.gain_k * (self.target_strain - y_diff)))
        self._player_target[profile.player_id] = updated


class LinUCBBaseline(_BaseBaselineGenerator):
    """Legacy Disjoint LinUCB Contextual Bandit baseline."""

    algorithm_version = "baseline-linucb-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
        ucb_alpha: float = 0.65,
        ridge_lambda: float = 1.0,
    ) -> None:
        super().__init__(library=library, ml_model=ml_model, config=config)
        self.ucb_alpha = ucb_alpha
        self.ridge_lambda = ridge_lambda
        self._dim = 10
        self._A: dict[str, np.ndarray] = {}
        self._b: dict[str, np.ndarray] = {}
        self._last_ctx: dict[str, np.ndarray] = {}

    @staticmethod
    def _context_vector(profile: PlayerProfile, world_context: WorldContext) -> np.ndarray:
        cap = profile.capability.as_tuple()
        beh = profile.behaviour
        return np.array(
            [
                cap[0], cap[1], cap[2], cap[3],
                beh.aggressive, beh.defensive, beh.evasive, beh.resource_conscious,
                world_context.region.default_prior_difficulty,
                1.0,
            ],
            dtype=np.float64,
        )

    def _ensure_arm(self, sig: str) -> None:
        if sig not in self._A:
            self._A[sig] = np.eye(self._dim, dtype=np.float64) * self.ridge_lambda
            self._b[sig] = np.zeros(self._dim, dtype=np.float64)

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        x = self._context_vector(player_profile, world_context)

        best_ucb = -1e9
        best_comp = pool.valid[0]
        for comp in pool.valid:
            sig = comp.signature
            self._ensure_arm(sig)
            A_inv = np.linalg.inv(self._A[sig])
            theta = A_inv @ self._b[sig]
            ucb = float(theta @ x + self.ucb_alpha * math.sqrt(max(0.0, float(x @ A_inv @ x))))
            if ucb > best_ucb:
                best_ucb = ucb
                best_comp = comp

        enc = self._package_result(
            comp=best_comp,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Disjoint LinUCB selected [{best_comp.signature}] UCB={best_ucb:.3f}.",
        )
        self._last_ctx[enc.encounter_id] = x
        return enc

    def observe_outcome(self, generated: GeneratedEncounter, outcome: object, profile: PlayerProfile, context: WorldContext) -> None:
        x = self._last_ctx.pop(generated.encounter_id, None) or self._context_vector(profile, context)
        sig = generated.composition.signature
        self._ensure_arm(sig)
        actual_d = float(getattr(outcome, "actual_experienced_difficulty", 0.5))
        completed = 1.0 if getattr(getattr(outcome, "telemetry", None), "completed", True) else 0.3
        fit = math.exp(-((actual_d - generated.target_difficulty) ** 2) / (2.0 * 0.22 * 0.22))
        reward = 0.70 * fit + 0.30 * completed
        self._A[sig] += np.outer(x, x)
        self._b[sig] += reward * x


class FeatureSharedLinUCB(_BaseBaselineGenerator):
    """Fair Bandit Baseline D1: Feature-shared LinUCB predicting difficulty with UCB."""

    algorithm_version = "baseline-shared-linucb-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
        ucb_alpha: float = 0.45,
        ridge_lambda: float = 1.0,
        discount: float = 1.0,
        reset_residual_threshold: float | None = None,
    ) -> None:
        super().__init__(library=library, ml_model=ml_model, config=config)
        self.ucb_alpha = ucb_alpha
        self.ridge_lambda = ridge_lambda
        self.discount = discount
        self.reset_residual_threshold = reset_residual_threshold
        self._dim = 19  # 18 difficulty features + bias
        self._A: dict[str, np.ndarray] = {}
        self._b: dict[str, np.ndarray] = {}
        self._last_feat: dict[str, np.ndarray] = {}
        self._last_pred: dict[str, float] = {}

    def reset_player(self, player_id: str) -> None:
        self._A[player_id] = np.eye(self._dim, dtype=np.float64) * self.ridge_lambda
        self._b[player_id] = np.zeros(self._dim, dtype=np.float64)

    def _ensure_player(self, player_id: str) -> tuple[np.ndarray, np.ndarray]:
        if player_id not in self._A:
            self.reset_player(player_id)
        return self._A[player_id], self._b[player_id]

    def _feat(self, comp: EncounterComposition, profile: PlayerProfile, ctx: WorldContext) -> np.ndarray:
        raw = build_difficulty_features(comp, self.library, profile.capability, ctx)
        return np.asarray([*raw, 1.0], dtype=np.float64)

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        A, b = self._ensure_player(player_profile.player_id)
        A_inv = np.linalg.inv(A)
        theta = A_inv @ b
        target_d = self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)

        X = np.vstack([self._feat(c, player_profile, world_context) for c in pool.valid])
        mu = np.clip(X @ theta, 0.0, 1.0)
        unc = np.sqrt(np.maximum(0.0, np.sum((X @ A_inv) * X, axis=1)))

        # Bandit balances suitability against optimistic exploration bonus.
        scores = np.exp(-((mu - target_d) ** 2) / (2.0 * 0.18 * 0.18)) + self.ucb_alpha * unc
        best_idx = int(np.argmax(scores))
        chosen = pool.valid[best_idx]

        enc = self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"{self.algorithm_version} selected [{chosen.signature}] pred={mu[best_idx]:.2f}.",
            target_diff_override=target_d,
            predicted_diff_override=float(mu[best_idx]),
        )
        self._last_feat[enc.encounter_id] = X[best_idx]
        self._last_pred[enc.encounter_id] = float(mu[best_idx])
        return enc

    def observe_outcome(self, generated: GeneratedEncounter, outcome: object, profile: PlayerProfile, context: WorldContext) -> None:
        x = self._last_feat.pop(generated.encounter_id, None)
        pred_mu = self._last_pred.pop(generated.encounter_id, 0.5)
        if x is None:
            return
        tel = getattr(outcome, "telemetry", None)
        if tel is None:
            return
        y_diff = extract_observed_difficulty(tel)
        A, b = self._ensure_player(profile.player_id)

        if self.reset_residual_threshold is not None and abs(y_diff - pred_mu) > self.reset_residual_threshold:
            # dLinUCB-style partial reset on sharp residual spike.
            A[:] = 0.35 * A + 0.65 * np.eye(self._dim, dtype=np.float64) * self.ridge_lambda
            b[:] = 0.35 * b

        if self.discount < 1.0:
            A[:] = self.discount * A + (1.0 - self.discount) * np.eye(self._dim, dtype=np.float64) * self.ridge_lambda
            b[:] = self.discount * b

        A += np.outer(x, x)
        b += y_diff * x


class DLinUCBBaseline(FeatureSharedLinUCB):
    """Non-Stationary Discounted + Change-Point LinUCB (Russac et al. 2019 + Wu et al. 2018)."""

    algorithm_version = "baseline-dlinucb-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
    ) -> None:
        super().__init__(
            library=library,
            ml_model=ml_model,
            config=config,
            ucb_alpha=0.40,
            ridge_lambda=1.0,
            discount=0.88,
            reset_residual_threshold=0.22,
        )


class FixedWeightMOOBaseline(_BaseBaselineGenerator):
    """Baseline E: Fixed-Weight Multi-Objective Optimization over uncalibrated EWMA."""

    algorithm_version = "baseline-fixed-moo-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
    ) -> None:
        super().__init__(library=library, ml_model=ml_model, config=config)
        self.weights = FixedWeightsPolicy(0.45, 0.20, 0.20, 0.15).compute(1.0, 1.0, 0, 10)

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        preds = self.difficulty_estimator.predict_many(pool.valid, player_profile.capability, world_context)
        target_d = self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)

        best_score = -1e9
        best_comp = pool.valid[0]
        for comp, pred in zip(pool.valid, preds):
            qd = self.difficulty_estimator.suitability(pred.predicted_difficulty, target_d)
            qb = self.behaviour_evaluator.evaluate(comp, player_profile.behaviour)
            qn = self.novelty_evaluator.evaluate(comp, world_context.history).novelty_score
            qc = self.context_evaluator.evaluate(comp, world_context).context_score
            sc = self.weights.lambda_d * qd + self.weights.lambda_b * qb + self.weights.lambda_n * qn + self.weights.lambda_c * qc
            if sc > best_score:
                best_score = sc
                best_comp = comp

        return self._package_result(
            comp=best_comp,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Fixed-Weight MOO selected [{best_comp.signature}] score={best_score:.3f}.",
        )


class FBCABaseline(_BaseBaselineGenerator):
    """Baseline F: Fast Bayesian Content Adaptation (González-Duque et al. 2021)."""

    algorithm_version = "baseline-fbca-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        ml_model: MLDifficultyModel | None = None,
        config: CaperConfig | None = None,
        lengthscale: float = 1.6,
        noise_var: float = 0.015,
        prior_mean: float = 0.45,
        explore_weight: float = 0.35,
    ) -> None:
        super().__init__(library=library, ml_model=ml_model, config=config)
        self.lengthscale = lengthscale
        self.noise_var = noise_var
        self.prior_mean = prior_mean
        self.explore_weight = explore_weight
        self._obs_X: dict[str, list[np.ndarray]] = {}
        self._obs_y: dict[str, list[float]] = {}
        self._last_vec: dict[str, np.ndarray] = {}

    def reset_player(self, player_id: str) -> None:
        self._obs_X[player_id] = []
        self._obs_y[player_id] = []

    def _comp_features(self, comp: EncounterComposition, ctx: WorldContext) -> np.ndarray:
        order = self.library.list_ids()
        counts = [float(comp.counts.get(a, 0)) / max(ctx.region.max_enemies, 1) for a in order]
        base_d = self.difficulty_estimator.baseline_difficulty(comp, ctx)
        t = ctx.terrain
        return np.asarray(
            [*counts, base_d, t.foliage_density, t.chokepoint_factor, t.visibility, t.cover_density],
            dtype=np.float64,
        )

    def _rbf(self, A: np.ndarray, B: np.ndarray) -> np.ndarray:
        sq = np.sum((A[:, None, :] - B[None, :, :]) ** 2, axis=2)
        return 0.16 * np.exp(-0.5 * sq / (self.lengthscale ** 2))

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        X_cand = np.vstack([self._comp_features(c, world_context) for c in pool.valid])

        obs_x = self._obs_X.get(player_profile.player_id, [])
        obs_y = self._obs_y.get(player_profile.player_id, [])
        if not obs_x:
            mu = np.full(len(pool.valid), self.prior_mean, dtype=np.float64)
            std = np.full(len(pool.valid), 0.40, dtype=np.float64)
        else:
            X_tr = np.vstack(obs_x)
            y_tr = np.asarray(obs_y, dtype=np.float64) - self.prior_mean
            K = self._rbf(X_tr, X_tr) + self.noise_var * np.eye(len(X_tr))
            K_inv = np.linalg.inv(K)
            K_star = self._rbf(X_cand, X_tr)
            mu = np.clip(self.prior_mean + K_star @ (K_inv @ y_tr), 0.0, 1.0)
            var = np.maximum(1e-4, 0.16 - np.sum((K_star @ K_inv) * K_star, axis=1))
            std = np.sqrt(var)

        target_d = self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)
        # FBCA target acquisition: Gaussian suitability around target_d + bounded GP epistemic exploration.
        acq = np.exp(-((mu - target_d) ** 2) / (2.0 * (0.18 ** 2 + std ** 2))) + self.explore_weight * std
        best_idx = int(np.argmax(acq))
        chosen = pool.valid[best_idx]

        enc = self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"FBCA GP selected [{chosen.signature}] mu={mu[best_idx]:.2f}+/-{std[best_idx]:.2f}.",
            target_diff_override=target_d,
            predicted_diff_override=float(mu[best_idx]),
        )
        self._last_vec[enc.encounter_id] = X_cand[best_idx]
        return enc

    def observe_outcome(self, generated: GeneratedEncounter, outcome: object, profile: PlayerProfile, context: WorldContext) -> None:
        vec = self._last_vec.pop(generated.encounter_id, None)
        tel = getattr(outcome, "telemetry", None)
        if vec is None or tel is None:
            return
        y_diff = extract_observed_difficulty(tel)
        self._obs_X.setdefault(profile.player_id, []).append(vec)
        self._obs_y.setdefault(profile.player_id, []).append(y_diff)


class ParetoKneeBaseline(_BaseBaselineGenerator):
    """Baseline G: Exact Non-Dominated Pareto Front + Utopia-Point Knee Selection."""

    algorithm_version = "baseline-pareto-knee-v1"

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ) -> GeneratedEncounter:
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        preds = self.difficulty_estimator.predict_many(pool.valid, player_profile.capability, world_context)
        target_d = self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)

        vecs: list[tuple[float, float, float, float]] = []
        for comp, pred in zip(pool.valid, preds):
            qd = self.difficulty_estimator.suitability(pred.predicted_difficulty, target_d)
            qb = self.behaviour_evaluator.evaluate(comp, player_profile.behaviour)
            qn = self.novelty_evaluator.evaluate(comp, world_context.history).novelty_score
            qc = self.context_evaluator.evaluate(comp, world_context).context_score
            vecs.append((qd, qb, qn, qc))

        arr = np.asarray(vecs, dtype=np.float64)
        n = len(arr)
        non_dom = []
        for i in range(n):
            dominated = False
            for j in range(n):
                if i == j:
                    continue
                if np.all(arr[j] >= arr[i]) and np.any(arr[j] > arr[i]):
                    dominated = True
                    break
            if not dominated:
                non_dom.append(i)

        utopia = np.max(arr[non_dom], axis=0)
        best_i = min(non_dom, key=lambda idx: (float(np.linalg.norm(utopia - arr[idx])), pool.valid[idx].signature))
        chosen = pool.valid[best_i]

        return self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Pareto-Knee selected [{chosen.signature}] from {len(non_dom)} non-dominated solutions.",
        )
