# CAPER Phase 6 — Mathematical Correctness Audit

Independently reconstructed and verified directly against `algorithm/v3/`, `algorithm/v4/`, `models/difficulty_model_v3/`, and [`math_boundary_verification.json`](file:///E:/CAPER/research/phase6/mathematics/math_boundary_verification.json).

---

## 1. Component-by-Component Verification

1. **Player Skill Representation:**
   Discrete uniform grid $c_g \in [0.05, 0.95]$ ($G=31$), step $\Delta c = 0.03$. Properly normalized categorical distribution $\sum_g p_t(g) = 1$.
2. **EM-IRT Estimation & Identifiability:**
   Cross-fitted 5-fold `GroupKFold` Random Forest M-step + discrete Student-$t$ posterior mean E-step.
   - *Hidden assumption verified:* Rank-uniform anchoring `np.linspace(0.16, 0.90, n_p)` breaks scale/shift ambiguity **only** when initialized with an orientation-fixing observable score (`strain_rank`). Constant initialization flips polarity ($r = -0.9491$). Strongly skewed cohorts suffer rank compression ($r = 0.5074$ on saved `v3`).
3. **K=4 BOCPD Posterior Updates:**
   - Log-space max-shift prevents floating-point underflow (`log_post -= np.max(log_post)`).
   - Verified `simulate_hypothetical_skill_posterior` preserves `preserve_anchor=True` (`anchor_min_log_weight=-7.5`), streak hazard tempering ($\times 0.45$), and zero local drift when `observation_count == 0`.
   - Boundary checks across extreme inputs $y \in \{-2.0, 0.0, 0.02, 0.5, 0.99, 1.0, 3.0\}$ all returned finite, non-negative posteriors summing to `1.0 ± 2e-16`.
4. **Student-$t$ ($\nu=4$) Log-Likelihood:**
   Matches `scipy.stats.t.logpdf` up to additive normalizing constant (max spread $6.66 \times 10^{-16}$). Zero predictive std ($\sigma=0$) safely guarded by `max(v, 1e-4)`, returning finite log-likelihoods.
5. **Asymmetric Safety Constraint & Fallback:**
   $R_{\text{over}}(a; \mathbf{p}_t) = (1 - \mathrm{ndtr}(z_{\text{over}})) \cdot \mathbf{p}_t$. Verified `1 - ndtr(z)` matches `0.5 * erfc(z / sqrt(2))` to `1.11e-16` across $z \in [-4, 4]$. Note: relies on Gaussian predictive tail approximation; heavy-tailed outcomes exceed predicted Gaussian tails slightly.
6. **3-Point Gauss-Hermite Quadrature:**
   Weights sum to `1.0` (`±1e-16`), polynomial moments $k \in \{0..5\}$ exact to $\le 8.88 \times 10^{-16}$. Piecewise max-switching in $V_1(\mathbf{p}_{t+1})$ induces up to `0.0669` pointwise quadrature error relative to adaptive `scipy.integrate.quad`.
7. **Lookahead EVSI Proxy vs. Blackwell Theorem:**
   Under belief-dependent chance constraint $\mathcal{S}(\mathbf{p})$, $V_1(\mathbf{p})$ is **non-convex** across feasibility boundaries; unclipped step-0 values can be negative (`-0.125`). Thus, the `max(0, .)` clipped bonus is empirically justified but lacks a Blackwell monotonicity proof.
8. **Diversity Function:**
   $S_{\text{div}}(a) \in [0, 1]$ verified bounded, strictly decreasing with repeated history (`1.0 > 0.4142 > 0.2679`), and `0.0` for empty compositions. Lacks classical static $(1-1/e)$ offline submodular guarantees because of candidate-dependent normalization and exponential history decay.
9. **Adaptive Horizon Guard:**
   Verified unknown `horizon_mode` raises `ValueError` rather than silently defaulting to `H=2`. Single-candidate safe pools (`len(pool_indices) <= 1`) skip lookahead even in `always_h2` (explaining `h2_rate = 0.99992` vs `1.0000`).
10. **Computational Complexity:**
    Let $N = |\mathcal{C}_r|$, $G = 31$, $M = 5$, $Q = 3$, $K = 4$:
    - $H{=}1$: $\mathcal{O}(N \cdot G)$ scoring plus RF table lookup (amortized/cached).
    - $H{=}2$: $\mathcal{O}(N \cdot G + M \cdot Q \cdot (K \cdot G + N \cdot G))$. Empirical uncached pool scaling `N in [15..240]` confirms clean linear growth (`H2/H1 = 1.57x–1.80x`).
