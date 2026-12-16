# Novelty & Scientific Contribution Analysis (`BH-BRS v0.3.0`)

This document evaluates the exact scientifically supported novelty of **`BH-BRS (caper-bhbrs-v0.3.0)`** relative to our matched $H=1$ control (`BRS-EC-Cal`), Draft 2 (`BRS-EC`), and closest literature baselines.

---

## 1. Grounded Claims vs. Overstated Claims

Per Phase 3 rigor rules, we explicitly separate **supporting established components** from the **newly demonstrated algorithmic contributions**:

### Established Components Used as Infrastructure (Not Claimed as Novel)
- Random Forest surrogate difficulty regression (`sklearn.ensemble.RandomForestRegressor`)
- Student-$t$ residual likelihood (`nu=4`) & Dirichlet-Multinomial log marginal likelihood
- Truncated Bayesian Online Changepoint Detection (`BOCPD`, Adams & MacKay 2007)
- Split-conformal residual variance scaling & asymmetric chance constraints (Charnes & Cooper 1959)
- Probability-grid 1D latent trait estimation (classical Bayesian IRT / TrueSkill family)

### Strongest Scientifically Supported Contributions

1. **Zero-Oracle Alternating Cross-Fitted EM-IRT Forward Calibration for Open-World Combat Telemetry:**
   - Resolves the impossible-in-deployment oracle dependency of Draft 2 (`true_skill` training labels) using 5-fold GroupKFold out-of-fold Bayesian inversion paired with rank-preserving uniform IRT identifiability.
   - Verified empirically (`em_irt_metrics_v3.json`): achieves unseen-player `test_rmse = 0.0699` (surpassing Draft 2's oracle-supervised `0.0752`), `audit_test_latent_skill_corr = 0.9117`, and **outperforms oracle-trained Draft 2 on completely unseen player cohorts in decoupled physics (`Exp F`: mismatch `0.2326` vs `0.2338`, skill MAE `0.0702` vs `0.0904`)**.

2. **Asymmetric Overload-Bounded Closed-Loop Blackwell Value-of-Information (`H=2` Dual Control):**
   - Replaces heuristic 1-step exploration bonuses (`Safe-IDER`, which failed in Draft 2 with $p_{\text{Holm}}=0.458$) and symmetric empty-set safety (`50.42%` fallback rate) with **exact 3-point Gauss-Hermite posterior-predictive lookahead over nested step-$t+1$ asymmetric overload constraints**, measuring pure **non-negative Blackwell Value-of-Information** ($\text{VoI}(E) = \max(0, \mathbb{E}[V_1(\mathbf{p}_{t+1}^{(y)} \mid \mathcal{H}_{t+1})] - V_1(\mathbf{p}_t \mid \mathcal{H}_{t+1}))$).
   - **Causally isolated against the matched $H=1$ control (`BRS-EC-Cal`) across 30 paired seeds:**
     - Improves cold-start alignment (`0.2221` vs `0.2352`, $p_{\text{Holm}} = 3.54 \times 10^{-7}$, $\delta = -0.347$),
     - Lowers skill estimation error (`0.0711` vs `0.0744`, $p_{\text{Holm}} = 2.13 \times 10^{-4}$, $\delta = -0.353$),
     - Improves full mismatch (`0.2012` vs `0.2030`, $p_{\text{Holm}} = 0.0372$),
     - Slashes starter-zone `low_easy` ambiguity at Step 3–4 by **>57%** (`0.1048 -> 0.0417` Step 3 MAE; `0.0662 -> 0.0281` Step 4 MAE, `Exp J`),
     - While holding overload safety (`2.99%` violations, ECE `0.0274`, `0.60%` fallback rate) cleanly inside real-time CPU budgets (`6.56 ms` mean).

3. **Submodular Window Coverage Eliminating the Flow-vs.-Novelty Conflict:**
   - Draft 2's additive recency penalty degraded flow significantly (`w/o History Novelty` improved mismatch `0.1817 -> 0.1729`, $p_{\text{Holm}} < 10^{-4}$). Concave square-root sliding-window archetype coverage in v3 preserves difficulty alignment (`0.2012` vs `0.2026`, $p_{\text{Holm}} = 1.0$) while cutting `repeat_1` repetition from `54.83%` to `32.84%` ($p_{\text{Holm}} = 5.59 \times 10^{-8}$).

---

## 2. Distinction from Closest Prior Research

| Closest Work | What Prior Work Does | Concrete Mathematical & Empirical Distinction of `BH-BRS` |
|---|---|---|
| **FBCA** (González-Duque et al., 2021) | Fits GP directly on `(content, player) -> difficulty` online (`Warm FBCA` mismatch `0.2394`) | `BH-BRS` inverts a decoupled non-circular `EM-IRT` surrogate into explicit skill posterior + Dirichlet playstyle (`0.2012` vs `0.2394`, $\delta=-1.0$), adding $K$-hypothesis BOCPD & asymmetric safety |
| **SafeOpt** (Sui et al., 2015) | Expands symmetric RKHS safe region via boundary GP maximizers without finite-horizon dual control | Replaces symmetric GP safe set (which failed 50.4% in starter zones) with **asymmetric overload chance constraint + minimax fallback** (`0.60%` fallback) + **Blackwell VoI** for downstream utility |
| **BALD / Greedy InfoRatio** (Houlsby et al., 2011) | Maximizes myopic parameter mutual information $I(\theta; y \mid x)$ regardless of task suitability | `Safe-IDER` (greedy InfoRatio) yielded null results in Draft 2 (`p_holm=0.458`). `BH-BRS` evaluates **task-utility Bellman VoI** over step-$t+1$ safe continuation value |
| **POMCP / Offline RL** | Requires MCTS simulation trees (>100ms) or fixed action spaces that break when region catalogs change | `BH-BRS` achieves closed-loop $H=2$ dual control in **`6.56 ms`** using exact 3-point quadrature on cached surrogate tables, transferring zero-shot to arbitrary valid catalogs (`Exp F`) |
| **D-LinUCB** (Russac et al., 2019; Wu et al., 2018) | Linear discounted UCB with heuristic residual shrink (`Warm D-LinUCB` mismatch `0.2612`) | `BH-BRS` models compositional/terrain non-linearities and non-stationary run lengths, beating Warm D-LinUCB cleanly ($p_{\text{Holm}}=1.45\times 10^{-7}$, $\delta=-1.0$) |
