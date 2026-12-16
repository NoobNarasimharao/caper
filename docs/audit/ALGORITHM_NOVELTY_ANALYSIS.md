# Algorithm Novelty Analysis: CC-MOR vs. Prior Research

This document directly evaluates whether Draft 1's **CC-MOR** (*Confidence-Calibrated Safe-Region Multi-Objective Recomposition*) contains a genuinely original mathematical mechanism when compared fairly against established prior methods.

---

## 1. Deconstruction of CC-MOR Components

| CC-MOR Component | Mathematical Operation | Established Prior Equivalent | Original? |
|---|---|---|---|
| Capability & Behaviour State | $S_i(t) = \alpha_i X_i(t) + (1-\alpha_i)S_i(t-1)$ | Exponentially Weighted Moving Average (EWMA) | **No** |
| Effective Sample Memory | $n_{\text{eff}}(t) = 1 + (1-\delta_{\text{ev}}) e^{-\psi |r_t|} n_{\text{eff}}(t-1)$ | Discounted sample count (cf. D-LinUCB, Russac et al. 2019) with ad-hoc residual damping (cf. dLinUCB, Wu et al. 2018) | **Weak** (heuristic formula without regret or Bayesian semantics) |
| Epistemic Confidence | $\kappa_i(t) = (1 - e^{-n_{\text{eff}}/\tau}) e^{-\gamma v_i(t)}$ | Heuristic saturation $\times$ residual decay | **Weak** (not a calibrated credible width or posterior precision) |
| Prior Shrinkage | $\tilde{P}_i = \kappa_i \hat{P}_i + (1-\kappa_i) P_{0,i}(W)$ | Linear / James-Stein shrinkage toward prior | **No** (and dimensionally bugged in `caper.py`: capability shrunk toward `default_prior_difficulty`) |
| Adaptive Weights | $\tilde{\lambda}_k(t)$ linear functions of $\bar{\kappa}_c, \bar{\kappa}_b, \bar{h}$ | Dynamic Weighted Aggregation (Jin et al. 2001) | **Weak** (8 hand-tuned constants; outperformed by Fixed Weights in Table III!) |
| Difficulty Predictor | Random Forest $\hat{D}(E, \tilde{P}, W)$ + tree std $\sigma_{\hat{D}}$ | Standard RF regression & ensemble spread | **No** (does not propagate $\boldsymbol{\kappa}$ uncertainty through $\hat{D}$) |
| Risk Penalty | $-\beta(t) \sigma_{\hat{D}}$ | Mean-variance / pessimistic UCB penalty | **No** |
| Sequential Novelty | $1 - \text{clip}(0.65 \bar{s}_{\text{decay}} + 0.35 s_{\max} + p_{\text{seq}})$ | Recency-weighted Maximal Marginal Relevance (Carbonell & Goldstein 1998) | **No** |
| Hard Constraints | Pre-selection filtering $\mathcal{E}_{\text{valid}}(W)$ | Declarative / Constrained PCG (Smith & Mateas 2011) | **No** |

---

## 2. Required Novelty Comparison Table

| Existing Method | Main Mechanism | Similarity to CC-MOR | What CC-MOR Adds | Remaining Novelty Concern |
|---|---|---|---|---|
| **Fixed-Weight Multi-Objective Optimization** | $\arg\max_E \sum_k w_k Q_k(E)$ over fixed weights $w_k$ | Identical linear scalarization over $Q_d, Q_b, Q_n, Q_c$ | Confidence shrinkage $\tilde{P}$, adaptive $\boldsymbol{\lambda}(\boldsymbol{\kappa}, \bar{h})$, and penalty $-\beta(t)\sigma_{\hat{D}}$ | In Table III ablations, **Fixed Weights outperforms CC-MOR** on Cold-Start Mismatch (`0.2064` vs `0.2135`, $p=0.0256$) and Full Mismatch (`0.3058` vs `0.3115`). |
| **Adaptive Multi-Objective Optimization** (Jin et al. 2001; Zhang & Li 2007 MOEA/D; Yuan et al. 2026 MOPCGRL) | Dynamically varies scalarization weights across generations/tasks or conditions policy on preference vectors | Dynamic adjustment of $\boldsymbol{\lambda}(t)$ over time | Couples weight modulation to player-model epistemic confidence $\boldsymbol{\kappa}(t)$ | Coupling is purely heuristic with 8 arbitrary constants and no theoretical optimality or Pareto-knee guarantee. |
| **Bayesian / Uncertainty-Aware Content Adaptation** (González-Duque et al. 2021 FBCA; Sui et al. 2015 SafeOpt; Herbrich et al. 2007 TrueSkill) | Maintains explicit Gaussian/GP posterior over skill or performance surface; selects actions via acquisition or credible safety sets | Uses uncertainty to avoid extreme cold-start assignments | Adds non-stationary volatility drop in $\kappa$, separate behavioural vector, and sequential novelty | **Severe:** FBCA uses principled GP posterior uncertainty and TrueSkill uses Bayesian likelihood inversion of match difficulty, whereas CC-MOR uses ad-hoc EWMA + unpropagated RF tree variance and loses to Conventional DDA on true mismatch! |
| **Non-Stationary Contextual Bandits** (Wu et al. 2018 dLinUCB; Russac et al. 2019 D-LinUCB) | Discounted ridge regression or residual-triggered slave-model resets with UCB exploration and dynamic regret bounds | Tracks residual surprise and decays effective sample memory under regime shifts | Multi-objective scoring ($Q_d, Q_b, Q_n, Q_c$) and hard region filtering | dLinUCB / D-LinUCB provide **provable dynamic regret bounds**; CC-MOR's $\kappa_i(t)$ is an uncalibrated heuristic without regret or calibration guarantees. |
| **Stationary LinUCB** (Li et al. 2010) | Disjoint ridge linear bandits maximizing $\hat{\theta}_a^\top x + \alpha\sqrt{x^\top A_a^{-1}x}$ | Uncertainty-aware online arm selection | Structural generalization via RF, decoupling, novelty, constraints | Draft 1 tested an artificially handicapped disjoint LinUCB (no composition features, no discounting/change-point) rather than feature-shared or non-stationary LinUCB. |
| **Pareto / Evolutionary Multi-Objective PCG** (Deb et al. 2002 NSGA-II; Togelius et al. 2011 SBPCG) | Maintains non-dominated Pareto front across objectives without fixed scalar weights | Balances multiple conflicting objectives ($Q_d, Q_b, Q_n, Q_c$) | Single-pass O($|\mathcal{E}|$) evaluation with confidence-gated scalarization | With only 9–57 discrete valid candidates, exact Pareto-front enumeration + knee selection is trivial and takes $<1\,\text{ms}$, eliminating any need for heuristic adaptive weights unless uncertainty enters the Pareto dominance relation! |
| **RPG Encounter Generation & Quality-Diversity** (Kozma et al. 2021; Gravina et al. 2019 MAP-Elites) | Hill-climbing / RL / QD archive search for valid, balanced enemy groups or diverse level repertoires | Combinatorial enemy-group composition targeting player challenge & diversity | Adds open-world regional/faction rules, 5D non-exclusive playstyle, and per-player sequential novelty | Combining domain features (region rules + 5D style + MMR novelty) is **domain engineering**, not an original mathematical optimization or inference mechanism. |

---

## 3. Core Verdict on Novelty

**CC-MOR does NOT currently possess a defensible, genuinely original algorithmic contribution.**

Specifically:
1. **Combinatorial Engineering vs. Algorithmic Novelty:** Combining EWMA, RF, cosine/Jaccard MMR, hard filtering, linear prior shrinkage, and linear weight adaptation is useful systems engineering, not an original mathematical mechanism.
2. **Broken Causal Chain in Uncertainty:** CC-MOR computes $\kappa_i(t)$ via an uncalibrated heuristic, uses it to shrink a difficulty-blind capability score toward a *difficulty* prior (dimensional mismatch), and then multiplies an *unpropagated* RF inter-tree variance $\sigma_{\hat{D}}$ by $(1-\bar{\kappa}_c)$. Player uncertainty never propagates through the forward difficulty model!
3. **Empirical Contradiction:** When evaluated honestly against ground-truth `ideal_challenge` on Draft 1's own simulation logs (`baseline_simulation_logs.csv`), CC-MOR underperforms Conventional DDA (`0.3421` vs `0.3079`), and in Draft 1's own ablation table, `Fixed Weights` outperforms `Adaptive Weights` on cold-start and full-session difficulty mismatch.

Therefore, keeping CC-MOR as the primary contribution (Option A) is scientifically indefensible. CC-MOR should be preserved strictly as a **reproducible benchmark baseline**, while its decision and inference core is replaced by a principled, original algorithmic mechanism.
