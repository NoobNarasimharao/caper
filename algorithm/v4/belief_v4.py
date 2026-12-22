"""Stage 5 Regime-Switching Investigation: K-BOCPD with Optional Long-Run Anchor Preservation.

Preserves original BeliefStateV3 semantics when `preserve_anchor=False` and tests whether
retaining the longest-run stationary hypothesis (above a minimum log-weight floor) prevents
multi-step noise streaks from permanently discarding valid pre-streak skill beliefs.
"""

from __future__ import annotations

from dataclasses import dataclass
import math

import numpy as np

from algorithm.v3.belief_v3 import (
    BeliefConfigV3,
    BeliefStateV3,
    SkillHypothesis,
    _apply_local_tridiagonal_drift,
    _logsumexp_1d,
)
from algorithm.player_model.telemetry_features import EncounterTelemetry, extract_observed_difficulty


@dataclass(frozen=True)
class BeliefConfigV4(BeliefConfigV3):
    """Extends BeliefConfigV3 with optional protected-anchor K-BOCPD parameters."""

    preserve_anchor: bool = False
    anchor_min_log_weight: float = -7.5  # ~exp(-7.5) ~= 5.5e-4 floor on longest-run anchor
    streak_hazard_temper: float = 1.0    # < 1.0 tempers likelihood log-odds during switching


class BeliefStateV4(BeliefStateV3):
    """BeliefStateV3 with normalized entropy metric and configurable anchor protection."""

    def __init__(self, config: BeliefConfigV4 | None = None) -> None:
        self.config_v4 = config or BeliefConfigV4()
        super().__init__(config=self.config_v4)

    @property
    def posterior_entropy_normalized(self) -> float:
        """Shannon entropy of skill posterior normalized to [0, 1] by log(G)."""
        p = np.maximum(self.p_skill, 1e-12)
        ent = -float(np.sum(p * np.log(p)))
        max_ent = math.log(max(len(p), 2))
        return max(0.0, min(1.0, ent / max_ent))

    def simulate_hypothetical_skill_posterior(
        self,
        y_strain: float,
        predicted_mu_grid: np.ndarray,
        predicted_tot_sigma_grid: np.ndarray,
        use_regime_switching: bool = True,
    ) -> np.ndarray:
        """Pure functional one-step lookahead posterior consistent with BeliefConfigV4."""
        cfg = self.config_v4
        if not cfg.preserve_anchor and abs(cfg.streak_hazard_temper - 1.0) < 1e-9:
            return super().simulate_hypothetical_skill_posterior(
                y_strain=y_strain,
                predicted_mu_grid=predicted_mu_grid,
                predicted_tot_sigma_grid=predicted_tot_sigma_grid,
                use_regime_switching=use_regime_switching,
            )

        log_lik = self.compute_skill_log_likelihood(y_strain, predicted_mu_grid, predicted_tot_sigma_grid)
        if not use_regime_switching or self.observation_count == 0:
            p_cur = _apply_local_tridiagonal_drift(
                self.p_skill, cfg.skill_local_drift if self.observation_count > 0 else 0.0
            )
            log_post = np.log(np.maximum(p_cur, 1e-15)) + log_lik
            log_post -= _logsumexp_1d(log_post)
            p_out = np.exp(log_post)
            p_out /= float(np.sum(p_out))
            return p_out

        h0 = cfg.skill_hazard
        log_new = math.log(max(h0, 1e-12))
        log_keep = math.log(max(1.0 - h0, 1e-12))
        tau = cfg.streak_hazard_temper

        candidates: list[SkillHypothesis] = []
        log_num0 = np.log(np.maximum(self.prior_p0, 1e-15)) + log_lik
        log_z0 = _logsumexp_1d(log_num0)
        p0_post = np.exp(log_num0 - log_z0)
        p0_post /= float(np.sum(p0_post))
        candidates.append(SkillHypothesis(run_length=0, log_weight=log_new + tau * log_z0, p_grid=p0_post))

        for h in self.skill_hyps:
            p_pred = _apply_local_tridiagonal_drift(h.p_grid, cfg.skill_local_drift)
            log_num = np.log(np.maximum(p_pred, 1e-15)) + log_lik
            log_z = _logsumexp_1d(log_num)
            p_post = np.exp(log_num - log_z)
            p_post /= float(np.sum(p_post))
            candidates.append(
                SkillHypothesis(
                    run_length=h.run_length + 1,
                    log_weight=h.log_weight + log_keep + tau * log_z,
                    p_grid=p_post,
                )
            )

        longest = max(candidates, key=lambda c: c.run_length)
        by_weight = sorted(candidates, key=lambda c: c.log_weight, reverse=True)
        if cfg.preserve_anchor and longest not in by_weight[: cfg.max_hypotheses]:
            kept = by_weight[: max(1, cfg.max_hypotheses - 1)] + [longest]
        else:
            kept = by_weight[: cfg.max_hypotheses]

        lws = np.array([k.log_weight for k in kept], dtype=np.float64)
        lws -= _logsumexp_1d(lws)
        if cfg.preserve_anchor:
            longest_idx = max(range(len(kept)), key=lambda i: kept[i].run_length)
            if lws[longest_idx] < cfg.anchor_min_log_weight:
                lws[longest_idx] = cfg.anchor_min_log_weight
                lws -= _logsumexp_1d(lws)
        weights = np.exp(lws)
        marginal = np.zeros_like(self.prior_p0)
        for w, hyp in zip(weights, kept):
            marginal += float(w) * hyp.p_grid
        marginal /= float(np.sum(marginal))
        return marginal

    def update_skill(
        self,
        telemetry: EncounterTelemetry,
        predicted_mu_grid: np.ndarray,
        predicted_tot_sigma_grid: np.ndarray,
        use_regime_switching: bool = True,
    ) -> float:
        cfg = self.config_v4
        if not cfg.preserve_anchor and abs(cfg.streak_hazard_temper - 1.0) < 1e-9:
            return super().update_skill(
                telemetry=telemetry,
                predicted_mu_grid=predicted_mu_grid,
                predicted_tot_sigma_grid=predicted_tot_sigma_grid,
                use_regime_switching=use_regime_switching,
            )

        y_diff = extract_observed_difficulty(telemetry)
        self.last_observed_difficulty = y_diff
        log_lik = self.compute_skill_log_likelihood(y_diff, predicted_mu_grid, predicted_tot_sigma_grid)

        if not use_regime_switching or self.observation_count == 0:
            top = self.skill_hyps[0]
            p_pred = _apply_local_tridiagonal_drift(
                top.p_grid, cfg.skill_local_drift if self.observation_count > 0 else 0.0
            )
            log_post = np.log(np.maximum(p_pred, 1e-15)) + log_lik
            log_post -= _logsumexp_1d(log_post)
            p_post = np.exp(log_post)
            p_post /= float(np.sum(p_post))
            self.skill_hyps = [SkillHypothesis(run_length=top.run_length + 1, log_weight=0.0, p_grid=p_post)]
            self.last_skill_shift_prob = 0.0
            self.observation_count += 1
            return 0.0

        h0 = cfg.skill_hazard
        log_new = math.log(max(h0, 1e-12))
        log_keep = math.log(max(1.0 - h0, 1e-12))
        tau = cfg.streak_hazard_temper

        candidates: list[SkillHypothesis] = []
        # New changepoint r=0
        log_num0 = np.log(np.maximum(self.prior_p0, 1e-15)) + log_lik
        log_z0 = _logsumexp_1d(log_num0)
        p0_post = np.exp(log_num0 - log_z0)
        p0_post /= float(np.sum(p0_post))
        candidates.append(SkillHypothesis(run_length=0, log_weight=log_new + tau * log_z0, p_grid=p0_post))

        # Continuing branches
        for h in self.skill_hyps:
            p_pred = _apply_local_tridiagonal_drift(h.p_grid, cfg.skill_local_drift)
            log_num = np.log(np.maximum(p_pred, 1e-15)) + log_lik
            log_z = _logsumexp_1d(log_num)
            p_post = np.exp(log_num - log_z)
            p_post /= float(np.sum(p_post))
            candidates.append(
                SkillHypothesis(
                    run_length=h.run_length + 1,
                    log_weight=h.log_weight + log_keep + tau * log_z,
                    p_grid=p_post,
                )
            )

        # Preserve top-(K-1) highest weight hypotheses PLUS longest-run anchor (above floor)
        longest = max(candidates, key=lambda c: c.run_length)
        by_weight = sorted(candidates, key=lambda c: c.log_weight, reverse=True)
        if cfg.preserve_anchor and longest not in by_weight[: cfg.max_hypotheses]:
            kept = by_weight[: max(1, cfg.max_hypotheses - 1)] + [longest]
        else:
            kept = by_weight[: cfg.max_hypotheses]

        lws = np.array([k.log_weight for k in kept], dtype=np.float64)
        lws -= _logsumexp_1d(lws)
        if cfg.preserve_anchor:
            # Clamp anchor log-weight to floor before renormalizing so stationary anchor survives 2-step streaks
            longest_idx = max(range(len(kept)), key=lambda i: kept[i].run_length)
            if lws[longest_idx] < cfg.anchor_min_log_weight:
                lws[longest_idx] = cfg.anchor_min_log_weight
                lws -= _logsumexp_1d(lws)

        for idx, hyp in enumerate(kept):
            hyp.log_weight = float(lws[idx])
        self.skill_hyps = kept
        h_c = float(sum(math.exp(k.log_weight) for k in kept if k.run_length <= 1))
        self.last_skill_shift_prob = max(0.0, min(1.0, h_c))
        self.observation_count += 1
        return self.last_skill_shift_prob
