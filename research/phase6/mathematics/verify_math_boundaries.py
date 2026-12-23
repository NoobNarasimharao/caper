"""Phase 6 Stage B: Independent mathematical & numerical boundary verification."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.integrate import quad
from scipy.special import ndtr
from scipy.stats import t as student_t

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine, _GH_NODES, _GH_WEIGHTS
from algorithm.v4.belief_v4 import BeliefConfigV4, BeliefStateV4


def main() -> None:
    checks: dict[str, object] = {}

    # 1. GH3 exact moments vs analytical N(0,1)
    nodes = np.asarray(_GH_NODES, dtype=np.float64)
    weights = np.asarray(_GH_WEIGHTS, dtype=np.float64)
    exact_moments = {0: 1.0, 1: 0.0, 2: 1.0, 3: 0.0, 4: 3.0, 5: 0.0}
    gh3_errs = {str(k): float(abs(np.sum(weights * (nodes ** k)) - v)) for k, v in exact_moments.items()}
    checks["gh3_weight_sum"] = float(np.sum(weights))
    checks["gh3_moment_abs_err"] = gh3_errs
    checks["gh3_passes_deg5"] = all(e < 1e-13 for e in gh3_errs.values())

    # 2. Posterior normalization, NaN/Inf resilience, extreme residual boundary tests
    b = BeliefStateV4(BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5))
    mu_grid = np.linspace(0.85, 0.25, b.config.grid_size)
    sig_grid = np.full(b.config.grid_size, 0.08)
    # Test extreme y values (0.0, 1.0, 5.0, -5.0) for normalization & finiteness
    extreme_ok = True
    extreme_details = {}
    for y_val in [0.0, 0.02, 0.5, 0.99, 1.0, -2.0, 3.0]:
        post = b.simulate_hypothetical_skill_posterior(y_val, mu_grid, sig_grid)
        s = float(np.sum(post))
        fin = bool(np.all(np.isfinite(post)))
        nonneg = bool(np.all(post >= 0.0))
        ok = fin and nonneg and abs(s - 1.0) < 1e-10
        extreme_ok = extreme_ok and ok
        extreme_details[str(y_val)] = {"sum": s, "finite": fin, "nonneg": nonneg, "pass": ok}
    checks["extreme_posterior_normalization"] = {"all_pass": extreme_ok, "cases": extreme_details}

    # 3. Student-t(df=4) log-likelihood exact equivalence up to constant
    y_test = 0.62
    ll_code = b.compute_skill_log_likelihood(y_test, mu_grid, sig_grid)
    var = np.maximum(sig_grid ** 2, 1e-4)
    ll_scipy = student_t.logpdf(y_test, df=4.0, loc=mu_grid, scale=np.sqrt(var))
    diffs = ll_code - ll_scipy
    max_spread = float(np.max(diffs) - np.min(diffs))
    checks["student_t_loglik_const_spread"] = max_spread
    checks["student_t_exact"] = max_spread < 1e-12

    # 4. Zero-variance guard check
    sig_zero = np.zeros(b.config.grid_size)
    ll_zero = b.compute_skill_log_likelihood(0.5, mu_grid, sig_zero)
    checks["zero_sigma_finite"] = bool(np.all(np.isfinite(ll_zero)))

    # 5. Concave diversity bounds, monotonicity, diminishing returns
    h0 = np.zeros(4, dtype=np.float64)
    h1 = np.array([1.0, 0.0, 0.0, 0.0])
    h3 = np.array([3.0, 0.0, 0.0, 0.0])
    c_one = np.array([1.0, 0.0, 0.0, 0.0])
    c_zero = np.zeros(4, dtype=np.float64)
    s0 = AdaptiveBhBrsEngine._submodular_diversity(c_one, h0)
    s1 = AdaptiveBhBrsEngine._submodular_diversity(c_one, h1)
    s3 = AdaptiveBhBrsEngine._submodular_diversity(c_one, h3)
    sz = AdaptiveBhBrsEngine._submodular_diversity(c_zero, h1)
    checks["diversity_bounds_and_diminishing_returns"] = {
        "s_zero_comp": sz,
        "s_h0": s0,
        "s_h1": s1,
        "s_h3": s3,
        "strictly_decreasing_with_history": bool(s0 > s1 > s3 >= 0.0),
        "bounded_0_1": bool(0.0 <= sz <= 1.0 and 0.0 <= s0 <= 1.0),
    }

    # 6. Chance-constraint survival function equivalence (ndtr vs 0.5*erfc)
    z_grid = np.linspace(-4.0, 4.0, 41)
    r_ndtr = 1.0 - ndtr(z_grid)
    r_erfc = np.array([0.5 * math.erfc(float(z) / math.sqrt(2.0)) for z in z_grid])
    checks["overload_prob_max_diff_ndtr_vs_erfc"] = float(np.max(np.abs(r_ndtr - r_erfc)))

    # 7. Horizon mode guard verification
    guard_ok = False
    try:
        eng = AdaptiveBhBrsEngine(selector_config=AdaptiveBhBrsConfig(horizon_mode="invalid_mode"))
        eng._should_activate_h2(b, np.zeros(3), [0, 1, 2])
    except ValueError:
        guard_ok = True
    checks["invalid_horizon_mode_raises_value_error"] = guard_ok

    out_path = ROOT / "research/phase6/mathematics/math_boundary_verification.json"
    out_path.write_text(json.dumps(checks, indent=2), encoding="utf-8")
    print(json.dumps(checks, indent=2))


if __name__ == "__main__":
    main()
