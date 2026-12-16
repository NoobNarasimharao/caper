"""Strengthened & Warm-Started Baselines for Fair CAPER v3 Experimental Comparison.

Addresses Audit A4:
    Provides Warm-Started FBCA and Warm-Started D-LinUCB initialized strictly from
    observable offline encounter logs (`observable_offline_cohort_v3.csv` / Beta cohort)
    WITHOUT accessing simulator ground-truth `true_skill` labels.
"""

from __future__ import annotations

import math
from pathlib import Path
import time

import numpy as np

from algorithm.caper import GeneratedEncounter
from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.difficulty_estimator import build_difficulty_features
from algorithm.player_model.capability import CapabilityVector
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import extract_observed_difficulty
from algorithm.world_model.context import WorldContext
from experiments.baselines.generators import _BaseBaselineGenerator
from models.difficulty_model_v3.train_difficulty_v3 import OfflineEncounterObs, generate_observable_cohort


class WarmDLinUCBBaseline(_BaseBaselineGenerator):
    """Non-Stationary D-LinUCB initialized with ridge prior fit on observable offline cohort."""

    algorithm_version = "baseline-warm-dlinucb-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        offline_obs: list[OfflineEncounterObs] | None = None,
        ucb_alpha: float = 0.35,
        ridge_lambda: float = 2.0,
        discount: float = 0.90,
        reset_residual_threshold: float = 0.24,
    ) -> None:
        super().__init__(library=library, ml_model=None)
        self.ucb_alpha = ucb_alpha
        self.ridge_lambda = ridge_lambda
        self.discount = discount
        self.reset_residual_threshold = reset_residual_threshold
        self._dim = 19  # 18 features + bias

        # Fit purely observable prior A_0, b_0 from offline telemetry using default capability/beh
        A0 = np.eye(self._dim, dtype=np.float64) * ridge_lambda
        b0 = np.zeros(self._dim, dtype=np.float64)
        if offline_obs:
            # Down-weight offline prior to ~12 effective encounters so online player personalization still adapts
            scale = min(1.0, 40.0 / max(len(offline_obs), 1))
            for o in offline_obs:
                cap = CapabilityVector(0.5, o.beh_aggressive, o.beh_defensive, o.beh_resource)
                raw = build_difficulty_features(o.composition, self.library, cap, o.context)
                x = np.asarray([*raw, 1.0], dtype=np.float64)
                A0 += scale * np.outer(x, x)
                b0 += scale * o.y_strain * x
        self._A0 = A0
        self._b0 = b0
        self._A: dict[str, np.ndarray] = {}
        self._b: dict[str, np.ndarray] = {}
        self._last_feat: dict[str, np.ndarray] = {}
        self._last_pred: dict[str, float] = {}

    def reset_player(self, player_id: str) -> None:
        self._A[player_id] = self._A0.copy()
        self._b[player_id] = self._b0.copy()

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
        scores = np.exp(-((mu - target_d) ** 2) / (2.0 * 0.18 * 0.18)) + self.ucb_alpha * unc
        best_idx = int(np.argmax(scores))
        chosen = pool.valid[best_idx]

        enc = self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Warm D-LinUCB selected [{chosen.signature}] pred={mu[best_idx]:.2f}.",
            target_diff_override=target_d,
            predicted_diff_override=float(mu[best_idx]),
        )
        self._last_feat[enc.encounter_id] = X[best_idx]
        self._last_pred[enc.encounter_id] = float(mu[best_idx])
        return enc

    def observe_outcome(self, generated: GeneratedEncounter, outcome: object, profile: PlayerProfile, context: WorldContext) -> None:
        x = self._last_feat.pop(generated.encounter_id, None)
        pred_mu = self._last_pred.pop(generated.encounter_id, 0.5)
        tel = getattr(outcome, "telemetry", None)
        if x is None or tel is None:
            return
        y_diff = extract_observed_difficulty(tel)
        A, b = self._ensure_player(profile.player_id)
        if abs(y_diff - pred_mu) > self.reset_residual_threshold:
            A[:] = 0.45 * A + 0.55 * self._A0
            b[:] = 0.45 * b + 0.55 * self._b0
        A[:] = self.discount * A + (1.0 - self.discount) * self._A0
        b[:] = self.discount * b + (1.0 - self.discount) * self._b0
        A += np.outer(x, x)
        b += y_diff * x


class WarmFBCABaseline(_BaseBaselineGenerator):
    """Fair GP-Bayesian Content Adaptation with observable offline prior mean model."""

    algorithm_version = "baseline-warm-fbca-v1"

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        offline_obs: list[OfflineEncounterObs] | None = None,
        lengthscale: float = 1.6,
        noise_var: float = 0.015,
        explore_weight: float = 0.30,
    ) -> None:
        super().__init__(library=library, ml_model=None)
        self.lengthscale = lengthscale
        self.noise_var = noise_var
        self.explore_weight = explore_weight
        self._prior_weights: np.ndarray | None = None
        if offline_obs:
            # Ridge regression over purely observable encounter/terrain features as GP mean m(x)
            X_list = [self._comp_features(o.composition, o.context) for o in offline_obs]
            y_arr = np.array([o.y_strain for o in offline_obs], dtype=np.float64)
            X_mat = np.column_stack([np.vstack(X_list), np.ones(len(X_list), dtype=np.float64)])
            self._prior_weights = np.linalg.solve(
                X_mat.T @ X_mat + 2.0 * np.eye(X_mat.shape[1]),
                X_mat.T @ y_arr,
            )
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

    def _prior_mean_vec(self, X: np.ndarray) -> np.ndarray:
        if self._prior_weights is None:
            return np.full(len(X), 0.45, dtype=np.float64)
        X_aug = np.column_stack([X, np.ones(len(X), dtype=np.float64)])
        return np.clip(X_aug @ self._prior_weights, 0.05, 0.95)

    def _rbf(self, A: np.ndarray, B: np.ndarray) -> np.ndarray:
        sq = np.sum((A[:, None, :] - B[None, :, :]) ** 2, axis=2)
        return 0.12 * np.exp(-0.5 * sq / (self.lengthscale ** 2))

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
        m_cand = self._prior_mean_vec(X_cand)

        obs_x = self._obs_X.get(player_profile.player_id, [])
        obs_y = self._obs_y.get(player_profile.player_id, [])
        if not obs_x:
            mu = m_cand
            std = np.full(len(pool.valid), 0.25, dtype=np.float64)
        else:
            X_tr = np.vstack(obs_x)
            m_tr = self._prior_mean_vec(X_tr)
            y_tr = np.asarray(obs_y, dtype=np.float64) - m_tr
            K = self._rbf(X_tr, X_tr) + self.noise_var * np.eye(len(X_tr))
            K_inv = np.linalg.inv(K)
            K_star = self._rbf(X_cand, X_tr)
            mu = np.clip(m_cand + K_star @ (K_inv @ y_tr), 0.0, 1.0)
            var = np.maximum(1e-4, 0.12 - np.sum((K_star @ K_inv) * K_star, axis=1))
            std = np.sqrt(var)

        target_d = self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)
        acq = np.exp(-((mu - target_d) ** 2) / (2.0 * (0.18 ** 2 + std ** 2))) + self.explore_weight * std
        best_idx = int(np.argmax(acq))
        chosen = pool.valid[best_idx]

        enc = self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Warm FBCA GP selected [{chosen.signature}] mu={mu[best_idx]:.2f}.",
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


def load_observable_training_subset(seed: int = 123) -> list[OfflineEncounterObs]:
    """Return train+val observable observations matching train_difficulty_v3 split."""
    obs_list, _ = generate_observable_cohort(n_players=44, encounters_per_player=25, seed=seed)
    # Exclude test_players deterministically matching train_difficulty_v3 split
    from sklearn.model_selection import GroupShuffleSplit

    groups = np.asarray([o.player_id for o in obs_list])
    y_all = np.asarray([o.y_strain for o in obs_list])
    idx_all = np.arange(len(obs_list))
    outer = GroupShuffleSplit(n_splits=1, test_size=0.205, random_state=seed)
    tv_idx, _ = next(outer.split(idx_all, y_all, groups))
    return [obs_list[i] for i in tv_idx]
