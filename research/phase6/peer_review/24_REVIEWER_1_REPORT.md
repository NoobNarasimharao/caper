# Simulated Peer Review — Reviewer 1 (Algorithmic Novelty & Mathematical Correctness)

*Internal simulated review — NOT an external IEEE peer review.*

- **Recommendation:** **Major Revision** (Confidence: High)
- **Summary:** The manuscript integrates cross-fitted EM-IRT, $K{=}4$ Student-$t$ BOCPD, asymmetric chance constraints, concave coverage diversity, and gated GH3 two-step lookahead for real-time encounter recomposition. Unlike many game AI papers, it audits its own theoretical assumptions honestly.
- **Strengths:**
  1. Exact code-to-equation audit eliminating false Blackwell monotonicity and $(1{-}1/e)$ submodularity claims.
  2. Verified GH3 quadrature nodes/weights (`±sqrt(3), 0`) and exact Student-$t$ log-likelihood stability.
  3. Matched `H=1` control parity verified cleanly.
- **Weaknesses & Major Concerns:**
  1. **Modest Theoretical Novelty:** Every statistical primitive (EM-IRT, BOCPD, chance constraints, GH3 EVSI, concave diversity) is established prior art. The contribution is primarily an engineering/methodological integration.
  2. **Unresolved EM-IRT Identifiability Limits:** Constant init produces sign-flip ($r=-0.9491$) and uniform-rank anchoring degrades on skewed populations (`0.5074`). Adding a monotonic constraint on $\partial \hat{f} / \partial \theta$ or a principled IRT anchor would substantially strengthen the algorithmic core.
  3. **Non-Smooth $V_1$ Quadrature Error:** GH3 exhibits up to `0.0669` error near constraint boundaries.
  4. **Hazard Tradeoff Under Jumps:** Phase 6 confirms `Adaptive BH-BRS` loses to simpler DDA under $\pm 0.30$ bidirectional jumps (`0.2420` vs `0.2345`).
- **Required Revisions:** Frame contribution strictly as empirical/methodological integration; incorporate Phase 6 sensitivity curves (`skill_hazard`) explaining the stationarity-vs-jump Pareto frontier; clarify that `0.5x` variance shrinkage actually reduced overload under calibrated means.
