# Gauss-Hermite Quadrature Validation Report (CAPER Phase 5)

**Audit Output:** [`experiments/results_v5/scalability_and_quadrature.json`](file:///E:/CAPER/experiments/results_v5/scalability_and_quadrature.json)  
**Regression Tests:** [`tests/test_phase5_math_and_audit.py`](file:///E:/CAPER/tests/test_phase5_math_and_audit.py)

---

## 1. Convention, Nodes, Weights & Moment Verification

- **Repository Constants ([`selector_v3.py`](file:///E:/CAPER/algorithm/v3/selector_v3.py), [`adaptive_bh_brs.py`](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py)):**
  `_GH_NODES = (-sqrt(3), 0.0, +sqrt(3))` and `_GH_WEIGHTS = (1/6, 2/3, 1/6)`.
- **Derivation:** Roots of the probabilists' Hermite polynomial $He_3(z) = z^3 - 3z$ integrate functions against the **standard normal density** $\phi(z) = (2\pi)^{-1/2}e^{-z^2/2}$ directly without needing $\sqrt{2}$ node rescaling or $\pi^{-1/2}$ weight normalization. The erroneous node set $\{-3, 0, +3\}$ does **not** occur in any repository module.
- **Polynomial Moment Errors ($\mathbb{E}_{Z\sim\mathcal{N}(0,1)}[Z^k]$):**

| Order | $k=0$ Err | $k=1$ Err | $k=2$ Err | $k=3$ Err | $k=4$ Err | $k=5$ Err | $k=6$ Err | $k=7$ Err |
|---|---|---|---|---|---|---|---|---|
| **GH3 (Implemented)** | `2.22e-16` | `0.00` | `1.11e-16` | `0.00` | `0.00` | `0.00` | `6.00` | `0.00` |
| **GH5** | `0.00` | `2.78e-17` | `8.88e-16` | `5.55e-17` | `5.33e-15` | `0.00` | `3.91e-14` | `0.00` |
| **GH7** | `0.00` | `3.90e-18` | `2.22e-16` | `7.29e-17` | `2.22e-15` | `0.00` | `2.31e-14` | `0.00` |
| **GH15** | `1.11e-16` | `1.03e-17` | `0.00` | `1.15e-17` | `8.88e-16` | `3.83e-16` | `7.11e-15` | `1.24e-15` |

GH3 integrates all polynomials of degree $\le 2n - 1 = 5$ to machine precision ($\le 2.22 \times 10^{-16}$ here; $\le 6.22 \times 10^{-15}$ vs `scipy.integrate.quad` in pytest), breaking as expected only at $k = 6$ ($\mathbb{E}[Z^6]=15$ vs GH3 value $9$).

---

## 2. Accuracy on Non-Smooth Lookahead Value Function $V_1(\mathbf{p}_{t+1})$

Unlike smooth polynomials, $V_1(\mathbf{p}_{t+1}(y))$ exhibits piecewise switching and discontinuities when hypothetical posterior updates push future candidates across the chance-constraint boundary $R_{\text{over}}(a;\mathbf{p}) = 0.20$. Evaluating 5 stratified candidates per region across all repository regions against adaptive `scipy.integrate.quad` yields:
- **GH3 Mean Absolute Error vs. `scipy.quad`:** `0.019305`
- **GH3 Max Absolute Error vs. `scipy.quad`:** `0.066880`
- **GH15 Max Absolute Error vs. `scipy.quad`:** `0.024914`

**Engineering Conclusion:** GH3 introduces up to ~0.067 pointwise error near active constraint boundaries (a consequence of piecewise max-switching, not a bug in node/weight placement). Because lookahead bonus scales only by $\gamma = 0.25$ (max impact $\le 0.017$ utility units) and GH3 reduces lookahead cost by $5\times$ relative to GH15, GH3 remains a justifiable real-time heuristic approximation, provided the non-smooth error floor is documented openly.
