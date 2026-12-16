"""Log-space Truncated K-Hypothesis BOCPD Belief Filters for Skill & Playstyle (v0.3.0).

Replaces Draft 2's 1-step uniform reset + 5% per-step diffusion floor with:
    1. Truncated K-hypothesis run-length BOCPD (Adams & MacKay 2007) in log-space,
       eliminating irreversible history wipeout on transient outliers while adapting
       rapidly under true non-stationary jumps.
    2. Mild tridiagonal local random-walk kernel (no uniform prior flattening floor)
       allowing gradual skill drift while enabling genuine posterior contraction.
    3. Validation-calibrated predictive likelihood variance without double-counting outcomes.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Sequence

import numpy as np

from algorithm.player_model.behaviour import BehaviourVector
from algorithm.player_model.telemetry_features import EncounterTelemetry, extract_observed_difficulty


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


def _logsumexp_1d(vals: np.ndarray) -> float:
    m = float(np.max(vals))
    return m + math.log(float(np.sum(np.exp(vals - m))))


def _dirichlet_multinomial_logpmf(counts: Sequence[int], alpha: Sequence[float]) -> float:
    n_total = sum(counts)
    if n_total <= 0:
        return 0.0
    alpha_sum = sum(alpha)
    ll = math.lgamma(alpha_sum) + math.lgamma(n_total + 1.0) - math.lgamma(alpha_sum + n_total)
    for c, a in zip(counts, alpha):
        ll += math.lgamma(a + c) - math.lgamma(a) - math.lgamma(c + 1.0)
    return ll


@dataclass(frozen=True)
class BeliefConfigV3:
    """Configuration for log-space K-hypothesis BOCPD belief filtering."""

    grid_size: int = 31
    grid_min: float = 0.05
    grid_max: float = 0.95
    student_t_df: float = 4.0
    max_hypotheses: int = 4
    skill_hazard: float = 0.025
    # Local neighbor drift probability (splits across g_{m-1} and g_{m+1}); zero global uniform floor!
    skill_local_drift: float = 0.032
    style_hazard: float = 0.04
    style_within_discount: float = 0.92
    style_prior_alpha: tuple[float, float, float] = (1.5, 1.5, 1.5)
    resource_prior: tuple[float, float] = (2.0, 2.0)
    style_uncertainty_tau: float = 35.0
    expected_action_rate_hz: float = 0.80


@dataclass
class SkillHypothesis:
    run_length: int
    log_weight: float
    p_grid: np.ndarray


@dataclass
class StyleHypothesis:
    run_length: int
    log_weight: float
    alpha_b: np.ndarray
    alpha_res: float
    beta_res: float


def _apply_local_tridiagonal_drift(p: np.ndarray, eps: float) -> np.ndarray:
    """Gentle 1-step Markov transition to adjacent skill grid nodes (preserves locality)."""
    if eps <= 0.0 or len(p) < 2:
        return p
    half = 0.5 * eps
    out = (1.0 - eps) * p
    out[1:] += half * p[:-1]
    out[:-1] += half * p[1:]
    # Reflective boundary conservation so total mass stays exactly 1.0
    out[0] += half * p[0]
    out[-1] += half * p[-1]
    s = float(np.sum(out))
    return out / s if s > 0 else p


def _fast_hypothetical_skill_update(
    hypotheses: Sequence[SkillHypothesis],
    prior_p0: np.ndarray,
    log_lik: np.ndarray,
    hazard: float,
    local_drift: float,
    max_k: int,
) -> np.ndarray:
    """Exact marginalized skill posterior given a simulated likelihood vector (for H=2 lookahead)."""
    candidates: list[tuple[float, np.ndarray]] = []
    log_keep = math.log(max(1.0 - hazard, 1e-12))
    log_new = math.log(max(hazard, 1e-12))

    # Branch r_t = 0 from prior
    log_p0_pred = np.log(np.maximum(prior_p0, 1e-15)) + log_lik
    log_z0 = _logsumexp_1d(log_p0_pred)
    p0_post = np.exp(log_p0_pred - log_z0)
    candidates.append((log_new + log_z0, p0_post))

    # Continuing branches
    for h in hypotheses:
        p_pred = _apply_local_tridiagonal_drift(h.p_grid, local_drift)
        log_num = np.log(np.maximum(p_pred, 1e-15)) + log_lik
        log_z = _logsumexp_1d(log_num)
        p_post = np.exp(log_num - log_z)
        candidates.append((h.log_weight + log_keep + log_z, p_post))

    candidates.sort(key=lambda t: t[0], reverse=True)
    kept = candidates[:max_k]
    lws = np.array([t[0] for t in kept], dtype=np.float64)
    lws -= _logsumexp_1d(lws)
    weights = np.exp(lws)

    marginal = np.zeros_like(prior_p0)
    for w, (_, p) in zip(weights, kept):
        marginal += float(w) * p
    marginal /= float(np.sum(marginal))
    return marginal


class BeliefStateV3:
    """Calibrated multi-hypothesis Bayesian belief state over skill and playstyle."""

    def __init__(self, config: BeliefConfigV3 | None = None) -> None:
        self.config = config or BeliefConfigV3()
        c = self.config
        self.grid_c = np.linspace(c.grid_min, c.grid_max, c.grid_size, dtype=np.float64)
        self.prior_p0 = np.full(c.grid_size, 1.0 / c.grid_size, dtype=np.float64)

        self.skill_hyps: list[SkillHypothesis] = [
            SkillHypothesis(run_length=0, log_weight=0.0, p_grid=self.prior_p0.copy())
        ]
        self.style_hyps: list[StyleHypothesis] = [
            StyleHypothesis(
                run_length=0,
                log_weight=0.0,
                alpha_b=np.asarray(c.style_prior_alpha, dtype=np.float64),
                alpha_res=float(c.resource_prior[0]),
                beta_res=float(c.resource_prior[1]),
            )
        ]

        self.off_tempo_ema = 0.5
        self.eva_tempo_ema = 0.5
        self.mit_ratio_ema = 0.5
        self.observation_count = 0
        self.last_skill_shift_prob = 0.0
        self.last_style_shift_prob = 0.0
        self.last_observed_difficulty = 0.5
        self.point_skill_override: float | None = None

    @property
    def p_skill(self) -> np.ndarray:
        if self.point_skill_override is not None:
            idx = int(np.argmin(np.abs(self.grid_c - self.point_skill_override)))
            arr = np.zeros_like(self.grid_c)
            arr[idx] = 1.0
            return arr
        out = np.zeros_like(self.prior_p0)
        for h in self.skill_hyps:
            out += math.exp(h.log_weight) * h.p_grid
        s = float(np.sum(out))
        return out / s if s > 0 else self.prior_p0.copy()

    @property
    def skill_mean(self) -> float:
        return float(np.sum(self.p_skill * self.grid_c))

    @property
    def skill_std(self) -> float:
        p = self.p_skill
        mu = float(np.sum(p * self.grid_c))
        var = float(np.sum(p * (self.grid_c - mu) ** 2))
        return math.sqrt(max(0.0, var))

    def credible_interval(self, alpha: float = 0.05) -> tuple[float, float]:
        p = self.p_skill
        cdf = np.cumsum(p)
        lo_idx = int(np.searchsorted(cdf, alpha / 2.0, side="left"))
        hi_idx = int(np.searchsorted(cdf, 1.0 - alpha / 2.0, side="left"))
        lo_idx = max(0, min(len(self.grid_c) - 1, lo_idx))
        hi_idx = max(lo_idx, min(len(self.grid_c) - 1, hi_idx))
        half_step = 0.5 * (self.grid_c[1] - self.grid_c[0]) if len(self.grid_c) > 1 else 0.015
        return (
            _clamp01(float(self.grid_c[lo_idx]) - half_step),
            _clamp01(float(self.grid_c[hi_idx]) + half_step),
        )

    @property
    def skill_confidence(self) -> float:
        unif_std = (self.config.grid_max - self.config.grid_min) / math.sqrt(12.0)
        return _clamp01(1.0 - self.skill_std / max(unif_std, 1e-6))

    @property
    def marginal_alpha_b(self) -> np.ndarray:
        out = np.zeros(3, dtype=np.float64)
        for h in self.style_hyps:
            out += math.exp(h.log_weight) * h.alpha_b
        return out

    @property
    def behaviour_uncertainty(self) -> float:
        prior_sum = float(sum(self.config.style_prior_alpha))
        excess = max(0.0, float(np.sum(self.marginal_alpha_b)) - prior_sum)
        return 1.0 / (1.0 + excess / max(self.config.style_uncertainty_tau, 1e-6))

    @property
    def behaviour_vector(self) -> BehaviourVector:
        alpha_m = self.marginal_alpha_b
        a_sum = max(float(np.sum(alpha_m)), 1e-9)
        p_o = float(alpha_m[0] / a_sum)
        p_d = float(alpha_m[1] / a_sum)
        p_e = float(alpha_m[2] / a_sum)

        aggressive = _clamp01(0.65 * p_o + 0.35 * self.off_tempo_ema)
        defensive = _clamp01(0.70 * p_d + 0.30 * self.mit_ratio_ema)
        evasive = _clamp01(0.75 * p_e + 0.25 * self.eva_tempo_ema)

        mean_share = 1.0 / 3.0
        var = ((p_o - mean_share) ** 2 + (p_d - mean_share) ** 2 + (p_e - mean_share) ** 2) / 3.0
        max_std = math.sqrt(2.0) / 3.0
        balanced = _clamp01(1.0 - math.sqrt(var) / max_std)

        alpha_res = sum(math.exp(h.log_weight) * h.alpha_res for h in self.style_hyps)
        beta_res = sum(math.exp(h.log_weight) * h.beta_res for h in self.style_hyps)
        res_conscious = _clamp01(alpha_res / max(alpha_res + beta_res, 1e-9))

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
        cfg = self.config
        counts = (
            int(telemetry.offensive_actions),
            int(telemetry.defensive_actions),
            int(telemetry.evasive_actions),
        )
        counts_arr = np.asarray(counts, dtype=np.float64)
        prior_alpha = np.asarray(cfg.style_prior_alpha, dtype=np.float64)
        if telemetry.resources_available <= 1e-6:
            res_pres = 0.5
        else:
            res_pres = _clamp01(1.0 - telemetry.resources_consumed / telemetry.resources_available)

        if not use_regime_switching or self.observation_count == 0 or sum(counts) == 0:
            top = self.style_hyps[0]
            g = cfg.style_within_discount
            new_alpha = g * top.alpha_b + counts_arr
            new_ar = g * top.alpha_res + res_pres
            new_br = g * top.beta_res + (1.0 - res_pres)
            self.style_hyps = [
                StyleHypothesis(
                    run_length=top.run_length + 1,
                    log_weight=0.0,
                    alpha_b=new_alpha,
                    alpha_res=new_ar,
                    beta_res=new_br,
                )
            ]
            h_b = 0.0
        else:
            candidates: list[StyleHypothesis] = []
            h0 = cfg.style_hazard
            log_new = math.log(max(h0, 1e-12))
            log_keep = math.log(max(1.0 - h0, 1e-12))
            g = cfg.style_within_discount

            # Changepoint branch r=0
            ll_reset = _dirichlet_multinomial_logpmf(counts, prior_alpha.tolist())
            candidates.append(
                StyleHypothesis(
                    run_length=0,
                    log_weight=log_new + ll_reset,
                    alpha_b=prior_alpha + counts_arr,
                    alpha_res=cfg.resource_prior[0] + res_pres,
                    beta_res=cfg.resource_prior[1] + (1.0 - res_pres),
                )
            )
            # Continuing branches
            for h in self.style_hyps:
                eff_a = np.maximum(0.5, g * h.alpha_b)
                ll_cont = _dirichlet_multinomial_logpmf(counts, eff_a.tolist())
                candidates.append(
                    StyleHypothesis(
                        run_length=h.run_length + 1,
                        log_weight=h.log_weight + log_keep + ll_cont,
                        alpha_b=eff_a + counts_arr,
                        alpha_res=max(0.5, g * h.alpha_res) + res_pres,
                        beta_res=max(0.5, g * h.beta_res) + (1.0 - res_pres),
                    )
                )

            candidates.sort(key=lambda x: x.log_weight, reverse=True)
            kept = candidates[: cfg.max_hypotheses]
            lws = np.array([k.log_weight for k in kept], dtype=np.float64)
            lws -= _logsumexp_1d(lws)
            for idx, hyp in enumerate(kept):
                hyp.log_weight = float(lws[idx])
            self.style_hyps = kept
            # Shift probability = posterior mass on run_length <= 1
            h_b = float(sum(math.exp(k.log_weight) for k in kept if k.run_length <= 1))

        self.last_style_shift_prob = _clamp01(h_b)

        safe_dur = max(telemetry.combat_duration_sec, 1.0)
        safe_rate = max(cfg.expected_action_rate_hz, 0.1)
        off_tempo = _clamp01((telemetry.offensive_actions / safe_dur) / safe_rate)
        eva_tempo = _clamp01((telemetry.evasive_actions / safe_dur) / (0.60 * safe_rate))
        mit_denom = telemetry.damage_mitigated + telemetry.damage_received
        total_act = sum(counts)
        def_share = (telemetry.defensive_actions / total_act) if total_act > 0 else (1.0 / 3.0)
        mit_ratio = (telemetry.damage_mitigated / mit_denom) if mit_denom > 1e-6 else def_share

        ema_lr = min(0.85, 0.30 + 0.45 * self.last_style_shift_prob)
        self.off_tempo_ema = ema_lr * off_tempo + (1.0 - ema_lr) * self.off_tempo_ema
        self.eva_tempo_ema = ema_lr * eva_tempo + (1.0 - ema_lr) * self.eva_tempo_ema
        self.mit_ratio_ema = ema_lr * mit_ratio + (1.0 - ema_lr) * self.mit_ratio_ema
        return self.last_style_shift_prob

    def compute_skill_log_likelihood(
        self,
        y_strain: float,
        predicted_mu_grid: np.ndarray,
        predicted_tot_sigma_grid: np.ndarray,
    ) -> np.ndarray:
        """Student-t log-likelihood using conformal calibrated predictive std (no double-counting)."""
        s = np.maximum(np.asarray(predicted_tot_sigma_grid, dtype=np.float64), 1e-3)
        var = s * s
        nu = self.config.student_t_df
        err = float(y_strain) - np.asarray(predicted_mu_grid, dtype=np.float64)
        return -0.5 * (nu + 1.0) * np.log1p((err * err) / (nu * var)) - np.log(s)

    def simulate_hypothetical_skill_posterior(
        self,
        y_strain: float,
        predicted_mu_grid: np.ndarray,
        predicted_tot_sigma_grid: np.ndarray,
        use_regime_switching: bool = True,
    ) -> np.ndarray:
        """Pure functional one-step lookahead posterior update without mutating belief state."""
        log_lik = self.compute_skill_log_likelihood(y_strain, predicted_mu_grid, predicted_tot_sigma_grid)
        if not use_regime_switching or self.observation_count == 0:
            p_cur = _apply_local_tridiagonal_drift(self.p_skill, self.config.skill_local_drift)
            log_post = np.log(np.maximum(p_cur, 1e-15)) + log_lik
            log_post -= _logsumexp_1d(log_post)
            p_out = np.exp(log_post)
            p_out /= float(np.sum(p_out))
            return p_out

        return _fast_hypothetical_skill_update(
            hypotheses=self.skill_hyps,
            prior_p0=self.prior_p0,
            log_lik=log_lik,
            hazard=self.config.skill_hazard,
            local_drift=self.config.skill_local_drift,
            max_k=self.config.max_hypotheses,
        )

    def update_skill(
        self,
        telemetry: EncounterTelemetry,
        predicted_mu_grid: np.ndarray,
        predicted_tot_sigma_grid: np.ndarray,
        use_regime_switching: bool = True,
    ) -> float:
        """Exact K-hypothesis BOCPD log-space Bayesian update over skill grid."""
        cfg = self.config
        y_diff = extract_observed_difficulty(telemetry)
        self.last_observed_difficulty = y_diff
        log_lik = self.compute_skill_log_likelihood(y_diff, predicted_mu_grid, predicted_tot_sigma_grid)

        if not use_regime_switching or self.observation_count == 0:
            top = self.skill_hyps[0]
            p_pred = _apply_local_tridiagonal_drift(top.p_grid, cfg.skill_local_drift if self.observation_count > 0 else 0.0)
            log_post = np.log(np.maximum(p_pred, 1e-15)) + log_lik
            log_post -= _logsumexp_1d(log_post)
            p_post = np.exp(log_post)
            p_post /= float(np.sum(p_post))
            self.skill_hyps = [
                SkillHypothesis(run_length=top.run_length + 1, log_weight=0.0, p_grid=p_post)
            ]
            h_c = 0.0
        else:
            candidates: list[SkillHypothesis] = []
            h0 = cfg.skill_hazard
            log_new = math.log(max(h0, 1e-12))
            log_keep = math.log(max(1.0 - h0, 1e-12))

            # New regime r=0 from prior_p0
            log_num0 = np.log(np.maximum(self.prior_p0, 1e-15)) + log_lik
            log_z0 = _logsumexp_1d(log_num0)
            p0_post = np.exp(log_num0 - log_z0)
            p0_post /= float(np.sum(p0_post))
            candidates.append(SkillHypothesis(run_length=0, log_weight=log_new + log_z0, p_grid=p0_post))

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
                        log_weight=h.log_weight + log_keep + log_z,
                        p_grid=p_post,
                    )
                )

            candidates.sort(key=lambda x: x.log_weight, reverse=True)
            kept = candidates[: cfg.max_hypotheses]
            lws = np.array([k.log_weight for k in kept], dtype=np.float64)
            lws -= _logsumexp_1d(lws)
            for idx, hyp in enumerate(kept):
                hyp.log_weight = float(lws[idx])
            self.skill_hyps = kept
            h_c = float(sum(math.exp(k.log_weight) for k in kept if k.run_length <= 1))

        self.last_skill_shift_prob = _clamp01(h_c)
        self.observation_count += 1
        return self.last_skill_shift_prob

    def to_dict(self) -> dict[str, object]:
        return {
            "skill_hyps": [
                {"run_length": h.run_length, "log_weight": h.log_weight, "p_grid": h.p_grid.tolist()}
                for h in self.skill_hyps
            ],
            "style_hyps": [
                {
                    "run_length": h.run_length,
                    "log_weight": h.log_weight,
                    "alpha_b": h.alpha_b.tolist(),
                    "alpha_res": h.alpha_res,
                    "beta_res": h.beta_res,
                }
                for h in self.style_hyps
            ],
            "off_tempo_ema": self.off_tempo_ema,
            "eva_tempo_ema": self.eva_tempo_ema,
            "mit_ratio_ema": self.mit_ratio_ema,
            "observation_count": self.observation_count,
            "last_skill_shift_prob": self.last_skill_shift_prob,
            "last_style_shift_prob": self.last_style_shift_prob,
            "last_observed_difficulty": self.last_observed_difficulty,
        }

    @classmethod
    def from_dict(cls, data: dict[str, object], config: BeliefConfigV3 | None = None) -> BeliefStateV3:
        obj = cls(config=config)
        obj.skill_hyps = [
            SkillHypothesis(
                run_length=int(d["run_length"]),
                log_weight=float(d["log_weight"]),
                p_grid=np.asarray(d["p_grid"], dtype=np.float64),
            )
            for d in data["skill_hyps"]  # type: ignore[attr-defined]
        ]
        obj.style_hyps = [
            StyleHypothesis(
                run_length=int(d["run_length"]),
                log_weight=float(d["log_weight"]),
                alpha_b=np.asarray(d["alpha_b"], dtype=np.float64),
                alpha_res=float(d["alpha_res"]),
                beta_res=float(d["beta_res"]),
            )
            for d in data["style_hyps"]  # type: ignore[attr-defined]
        ]
        obj.off_tempo_ema = float(data["off_tempo_ema"])  # type: ignore[arg-type]
        obj.eva_tempo_ema = float(data["eva_tempo_ema"])  # type: ignore[arg-type]
        obj.mit_ratio_ema = float(data["mit_ratio_ema"])  # type: ignore[arg-type]
        obj.observation_count = int(data["observation_count"])  # type: ignore[arg-type]
        obj.last_skill_shift_prob = float(data.get("last_skill_shift_prob", 0.0))  # type: ignore[arg-type]
        obj.last_style_shift_prob = float(data.get("last_style_shift_prob", 0.0))  # type: ignore[arg-type]
        obj.last_observed_difficulty = float(data.get("last_observed_difficulty", 0.5))  # type: ignore[arg-type]
        return obj
