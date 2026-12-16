"""Decoupled Bayesian Regime-Switching Belief Filters for Skill and Playstyle (BRS-EC)."""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Sequence

import numpy as np

from algorithm.player_model.behaviour import BehaviourVector
from algorithm.player_model.telemetry_features import (
    EncounterTelemetry,
    extract_observed_difficulty,
)


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


def _logsumexp(log_vals: np.ndarray) -> float:
    m = float(np.max(log_vals))
    return m + math.log(float(np.sum(np.exp(log_vals - m))))


def _dirichlet_multinomial_logpmf(counts: Sequence[int], alpha: Sequence[float]) -> float:
    """Exact log marginal likelihood log P(counts | Dirichlet(alpha))."""
    n_total = sum(counts)
    if n_total <= 0:
        return 0.0
    alpha_sum = sum(alpha)
    ll = math.lgamma(alpha_sum) + math.lgamma(n_total + 1.0) - math.lgamma(alpha_sum + n_total)
    for c, a in zip(counts, alpha):
        ll += math.lgamma(a + c) - math.lgamma(a) - math.lgamma(c + 1.0)
    return ll


@dataclass(frozen=True)
class BayesianBeliefConfig:
    """Configuration for BRS-EC decoupled Bayesian regime-switching filters."""

    grid_size: int = 21
    grid_min: float = 0.05
    grid_max: float = 0.95
    obs_sigma: float = 0.09
    student_t_df: float = 4.0
    skill_shift_hazard: float = 0.03
    skill_diffusion: float = 0.02
    style_shift_hazard: float = 0.05
    style_discount: float = 0.85
    style_prior_alpha: tuple[float, float, float] = (1.5, 1.5, 1.5)
    resource_prior: tuple[float, float] = (2.0, 2.0)
    style_uncertainty_tau: float = 40.0
    expected_action_rate_hz: float = 0.80
    support_prune_threshold: float = 1e-3


class BayesianPlayerBelief:
    """Maintains decoupled Bayesian posteriors over skill theta_c and playstyle pi_b."""

    def __init__(self, config: BayesianBeliefConfig | None = None) -> None:
        self.config = config or BayesianBeliefConfig()
        c = self.config
        self.grid_c = np.linspace(c.grid_min, c.grid_max, c.grid_size, dtype=np.float64)
        self.prior_p0 = np.full(c.grid_size, 1.0 / c.grid_size, dtype=np.float64)
        self.p_skill = self.prior_p0.copy()

        self.alpha_b = np.asarray(c.style_prior_alpha, dtype=np.float64)
        self.alpha_res = float(c.resource_prior[0])
        self.beta_res = float(c.resource_prior[1])

        self.off_tempo_ema = 0.5
        self.eva_tempo_ema = 0.5
        self.mit_ratio_ema = 0.5

        self.observation_count = 0
        self.last_skill_shift_prob = 0.0
        self.last_style_shift_prob = 0.0
        self.last_observed_difficulty = 0.5

    @property
    def skill_mean(self) -> float:
        return float(np.sum(self.p_skill * self.grid_c))

    @property
    def skill_std(self) -> float:
        mu = self.skill_mean
        var = float(np.sum(self.p_skill * (self.grid_c - mu) ** 2))
        return math.sqrt(max(0.0, var))

    def credible_interval(self, alpha: float = 0.05) -> tuple[float, float]:
        """Compute exact lower/upper credible bounds from the discrete grid posterior."""
        cdf = np.cumsum(self.p_skill)
        lo_idx = int(np.searchsorted(cdf, alpha / 2.0, side="left"))
        hi_idx = int(np.searchsorted(cdf, 1.0 - alpha / 2.0, side="left"))
        lo_idx = max(0, min(len(self.grid_c) - 1, lo_idx))
        hi_idx = max(lo_idx, min(len(self.grid_c) - 1, hi_idx))
        half_step = 0.5 * (self.grid_c[1] - self.grid_c[0]) if len(self.grid_c) > 1 else 0.025
        return (
            _clamp01(float(self.grid_c[lo_idx]) - half_step),
            _clamp01(float(self.grid_c[hi_idx]) + half_step),
        )

    def active_support(self) -> tuple[np.ndarray, np.ndarray]:
        """Return pruned active skill grid points and renormalized weights for fast scoring."""
        mask = self.p_skill >= self.config.support_prune_threshold
        if not np.any(mask):
            idx = int(np.argmax(self.p_skill))
            return np.array([self.grid_c[idx]], dtype=np.float64), np.array([1.0], dtype=np.float64)
        pts = self.grid_c[mask]
        probs = self.p_skill[mask]
        probs = probs / float(np.sum(probs))
        return pts, probs

    @property
    def behaviour_uncertainty(self) -> float:
        """Normalized playstyle epistemic uncertainty u_b in (0, 1]."""
        prior_sum = float(sum(self.config.style_prior_alpha))
        excess = max(0.0, float(np.sum(self.alpha_b)) - prior_sum)
        return 1.0 / (1.0 + excess / max(self.config.style_uncertainty_tau, 1e-6))

    @property
    def skill_confidence(self) -> float:
        """Normalized certainty proxy 1 - (sigma_c / sigma_uniform) in [0, 1]."""
        unif_std = (self.config.grid_max - self.config.grid_min) / math.sqrt(12.0)
        return _clamp01(1.0 - self.skill_std / max(unif_std, 1e-6))

    @property
    def behaviour_vector(self) -> BehaviourVector:
        """Derive non-exclusive 5D behavioural vector from Dirichlet + Beta posteriors."""
        a_sum = max(float(np.sum(self.alpha_b)), 1e-9)
        p_o = float(self.alpha_b[0] / a_sum)
        p_d = float(self.alpha_b[1] / a_sum)
        p_e = float(self.alpha_b[2] / a_sum)

        aggressive = _clamp01(0.65 * p_o + 0.35 * self.off_tempo_ema)
        defensive = _clamp01(0.70 * p_d + 0.30 * self.mit_ratio_ema)
        evasive = _clamp01(0.75 * p_e + 0.25 * self.eva_tempo_ema)

        mean_share = 1.0 / 3.0
        var = ((p_o - mean_share) ** 2 + (p_d - mean_share) ** 2 + (p_e - mean_share) ** 2) / 3.0
        max_std = math.sqrt(2.0) / 3.0
        balanced = _clamp01(1.0 - math.sqrt(var) / max_std)

        res_conscious = _clamp01(self.alpha_res / max(self.alpha_res + self.beta_res, 1e-9))
        return BehaviourVector(
            aggressive=aggressive,
            defensive=defensive,
            balanced=balanced,
            evasive=evasive,
            resource_conscious=res_conscious,
        )

    def update_playstyle(
        self,
        telemetry: EncounterTelemetry,
        use_regime_switching: bool = True,
    ) -> float:
        """Independent Dirichlet-Multinomial + Beta regime-switching update."""
        cfg = self.config
        counts = (
            int(telemetry.offensive_actions),
            int(telemetry.defensive_actions),
            int(telemetry.evasive_actions),
        )
        prior_alpha = cfg.style_prior_alpha

        if use_regime_switching and self.observation_count > 0 and sum(counts) > 0:
            ll_stay = _dirichlet_multinomial_logpmf(counts, self.alpha_b.tolist())
            ll_reset = _dirichlet_multinomial_logpmf(counts, prior_alpha)
            h0 = cfg.style_shift_hazard
            log_num = math.log(max(h0, 1e-12)) + ll_reset
            log_den_stay = math.log(max(1.0 - h0, 1e-12)) + ll_stay
            m = max(log_num, log_den_stay)
            num = math.exp(log_num - m)
            den = num + math.exp(log_den_stay - m)
            h_b = num / max(den, 1e-12)
        else:
            h_b = 0.0

        self.last_style_shift_prob = float(h_b)
        gamma = cfg.style_discount
        prior_arr = np.asarray(prior_alpha, dtype=np.float64)
        self.alpha_b = (1.0 - h_b) * gamma * self.alpha_b + h_b * prior_arr + np.asarray(counts, dtype=np.float64)

        # Resource conservation Beta update (coupled to style reset h_b).
        if telemetry.resources_available <= 1e-6:
            res_pres = 0.5
        else:
            res_pres = _clamp01(1.0 - telemetry.resources_consumed / telemetry.resources_available)
        self.alpha_res = (1.0 - h_b) * gamma * self.alpha_res + h_b * cfg.resource_prior[0] + res_pres
        self.beta_res = (1.0 - h_b) * gamma * self.beta_res + h_b * cfg.resource_prior[1] + (1.0 - res_pres)

        # Tempo and mitigation auxiliary EMAs (faster adaptation when h_b spikes).
        safe_dur = max(telemetry.combat_duration_sec, 1.0)
        safe_rate = max(cfg.expected_action_rate_hz, 0.1)
        off_tempo = _clamp01((telemetry.offensive_actions / safe_dur) / safe_rate)
        eva_tempo = _clamp01((telemetry.evasive_actions / safe_dur) / (0.60 * safe_rate))
        mit_denom = telemetry.damage_mitigated + telemetry.damage_received
        total_act = sum(counts)
        def_share = (telemetry.defensive_actions / total_act) if total_act > 0 else (1.0 / 3.0)
        mit_ratio = (telemetry.damage_mitigated / mit_denom) if mit_denom > 1e-6 else def_share

        ema_lr = min(0.85, 0.30 + 0.50 * h_b)
        self.off_tempo_ema = ema_lr * off_tempo + (1.0 - ema_lr) * self.off_tempo_ema
        self.eva_tempo_ema = ema_lr * eva_tempo + (1.0 - ema_lr) * self.eva_tempo_ema
        self.mit_ratio_ema = ema_lr * mit_ratio + (1.0 - ema_lr) * self.mit_ratio_ema
        return float(h_b)

    def update_skill(
        self,
        telemetry: EncounterTelemetry,
        predicted_mu_grid: np.ndarray,
        predicted_sigma_grid: np.ndarray,
        use_regime_switching: bool = True,
    ) -> float:
        """Forward-inverse Bayesian grid update over theta_c using Student-t likelihood."""
        cfg = self.config
        y_diff = extract_observed_difficulty(telemetry)
        self.last_observed_difficulty = y_diff

        var = np.asarray(predicted_sigma_grid, dtype=np.float64) ** 2 + cfg.obs_sigma ** 2
        std = np.sqrt(np.maximum(var, 1e-6))
        nu = cfg.student_t_df
        err = y_diff - np.asarray(predicted_mu_grid, dtype=np.float64)
        log_lik = -0.5 * (nu + 1.0) * np.log1p((err * err) / (nu * var)) - np.log(std)

        if use_regime_switching and self.observation_count > 0:
            log_z_stay = _logsumexp(np.log(np.maximum(self.p_skill, 1e-15)) + log_lik)
            log_z_reset = _logsumexp(np.log(np.maximum(self.prior_p0, 1e-15)) + log_lik)
            h0 = cfg.skill_shift_hazard
            log_num = math.log(max(h0, 1e-12)) + log_z_reset
            log_den_stay = math.log(max(1.0 - h0, 1e-12)) + log_z_stay
            m = max(log_num, log_den_stay)
            num = math.exp(log_num - m)
            den = num + math.exp(log_den_stay - m)
            h_c = num / max(den, 1e-12)
        else:
            h_c = 0.0

        self.last_skill_shift_prob = float(h_c)
        eta = cfg.skill_diffusion if use_regime_switching else 0.0
        p_diffused = (1.0 - eta) * self.p_skill + eta * self.prior_p0
        p_pred = (1.0 - h_c) * p_diffused + h_c * self.prior_p0

        log_post = np.log(np.maximum(p_pred, 1e-15)) + log_lik
        log_post -= _logsumexp(log_post)
        self.p_skill = np.exp(log_post)
        self.p_skill /= float(np.sum(self.p_skill))
        self.observation_count += 1
        return float(h_c)

    def to_dict(self) -> dict[str, object]:
        return {
            "p_skill": self.p_skill.tolist(),
            "alpha_b": self.alpha_b.tolist(),
            "alpha_res": self.alpha_res,
            "beta_res": self.beta_res,
            "off_tempo_ema": self.off_tempo_ema,
            "eva_tempo_ema": self.eva_tempo_ema,
            "mit_ratio_ema": self.mit_ratio_ema,
            "observation_count": self.observation_count,
            "last_skill_shift_prob": self.last_skill_shift_prob,
            "last_style_shift_prob": self.last_style_shift_prob,
            "last_observed_difficulty": self.last_observed_difficulty,
        }

    @classmethod
    def from_dict(
        cls,
        data: dict[str, object],
        config: BayesianBeliefConfig | None = None,
    ) -> BayesianPlayerBelief:
        obj = cls(config=config)
        obj.p_skill = np.asarray(data["p_skill"], dtype=np.float64)
        obj.alpha_b = np.asarray(data["alpha_b"], dtype=np.float64)
        obj.alpha_res = float(data["alpha_res"])  # type: ignore[arg-type]
        obj.beta_res = float(data["beta_res"])  # type: ignore[arg-type]
        obj.off_tempo_ema = float(data["off_tempo_ema"])  # type: ignore[arg-type]
        obj.eva_tempo_ema = float(data["eva_tempo_ema"])  # type: ignore[arg-type]
        obj.mit_ratio_ema = float(data["mit_ratio_ema"])  # type: ignore[arg-type]
        obj.observation_count = int(data["observation_count"])  # type: ignore[arg-type]
        obj.last_skill_shift_prob = float(data.get("last_skill_shift_prob", 0.0))  # type: ignore[arg-type]
        obj.last_style_shift_prob = float(data.get("last_style_shift_prob", 0.0))  # type: ignore[arg-type]
        obj.last_observed_difficulty = float(data.get("last_observed_difficulty", 0.5))  # type: ignore[arg-type]
        return obj
