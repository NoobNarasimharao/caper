"""Phase 6 Stage J: Additional invariant, numerical stability, and guard tests."""
from __future__ import annotations

import math

import numpy as np
import pytest

from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4, BeliefStateV4


def test_phase6_extreme_posterior_normalization_and_finiteness() -> None:
    b = BeliefStateV4(BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5))
    mu_grid = np.linspace(0.85, 0.25, b.config.grid_size)
    sig_grid = np.full(b.config.grid_size, 0.08)
    for y_val in [0.0, 0.02, 0.5, 0.99, 1.0, -3.0, 4.0]:
        post = b.simulate_hypothetical_skill_posterior(y_val, mu_grid, sig_grid)
        assert np.all(np.isfinite(post))
        assert np.all(post >= 0.0)
        assert abs(float(np.sum(post)) - 1.0) < 1e-10


def test_phase6_zero_variance_log_likelihood_is_finite() -> None:
    b = BeliefStateV4(BeliefConfigV4())
    mu_grid = np.linspace(0.85, 0.25, b.config.grid_size)
    sig_zero = np.zeros(b.config.grid_size)
    ll = b.compute_skill_log_likelihood(0.5, mu_grid, sig_zero)
    assert np.all(np.isfinite(ll))


def test_phase6_invalid_horizon_mode_raises() -> None:
    eng = AdaptiveBhBrsEngine(selector_config=AdaptiveBhBrsConfig(horizon_mode="nonexistent_mode"))
    b = BeliefStateV4(BeliefConfigV4())
    with pytest.raises(ValueError, match="Unknown horizon_mode"):
        eng._should_activate_h2(b, np.zeros(3), [0, 1, 2])


def test_phase6_single_candidate_skips_lookahead_even_in_always_h2() -> None:
    eng = AdaptiveBhBrsEngine(selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h2"))
    b = BeliefStateV4(BeliefConfigV4())
    assert eng._should_activate_h2(b, np.zeros(1), [0]) is False


def test_phase6_concave_diversity_bounds_and_diminishing_returns() -> None:
    c = np.array([1.0, 0.0, 0.0, 0.0])
    s0 = AdaptiveBhBrsEngine._submodular_diversity(c, np.zeros(4))
    s1 = AdaptiveBhBrsEngine._submodular_diversity(c, np.array([1.0, 0.0, 0.0, 0.0]))
    s3 = AdaptiveBhBrsEngine._submodular_diversity(c, np.array([3.0, 0.0, 0.0, 0.0]))
    assert math.isclose(s0, 1.0, abs_tol=1e-12)
    assert 0.0 <= s3 < s1 < s0 <= 1.0
    assert AdaptiveBhBrsEngine._submodular_diversity(np.zeros(4), np.ones(4)) == 0.0
