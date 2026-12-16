# Algorithmic Novelty Analysis: CAPER vs. Established Methods

## 1. Purpose of This Document
To maintain strict academic rigor, this document explicitly separates **established building blocks** reused by CAPER from **CAPER's proposed algorithmic contribution**, and defines how each component will be tested via controlled baselines and ablations.

---

## 2. Established Components (Not Claimed as Novel)
The following components are standard, well-established techniques adapted as modular infrastructure:
- **EWMA state smoothing** ($S(t) = \alpha X(t) + (1-\alpha) S(t-1)$) for online telemetry filtering.
- **Supervised regression baselines** (Linear Regression, Random Forest, Gradient Boosting) for predicting encounter difficulty from $(E, P, W)$.
- **Cosine / Jaccard composition similarity** on archetype count vectors for measuring encounter overlap.
- **Hard constraint filtering** prior to candidate scoring (conceptually aligned with constrained PCG / declarative design spaces).
- **Weighted multi-objective scalarization** as the starting baseline $Q(E) = \sum_k \lambda_k Q_k(E)$.

---

## 3. Proposed Algorithmic Mechanism: Confidence-Calibrated Safe-Region Multi-Objective Recomposition (CC-MOR)

Rather than treating multi-objective encounter selection as static weighted averaging over point estimates, CAPER formulates online encounter selection as **Confidence-Calibrated Safe-Region Multi-Objective Recomposition (CC-MOR)**:

### 3.1 Dual-Space Telemetry Decomposition with Consistency-Aware Confidence
For each capability dimension $i \in \{C, A, D, R\}$ and behavioural dimension $j \in \{\text{agg}, \text{def}, \text{bal}, \text{eva}, \text{res}\}$:
1. **Effective Sample Size ($n_{\text{eff}}$):** Tracked recursively under EWMA decay:
   $$n_{\text{eff}}(t) = 1 + (1 - \alpha)\, n_{\text{eff}}(t-1)$$
2. **Surprise / Volatility Tracker ($v_i(t)$):** Tracks absolute prediction residual $|X_i(t) - S_i(t-1)|$ via fast EMA:
   $$v_i(t) = \alpha_v |X_i(t) - S_i(t-1)| + (1 - \alpha_v) v_i(t-1)$$
3. **Dimension-Wise Epistemic Confidence ($\kappa_i(t) \in [0, 1]$):**
   $$\kappa_i(t) = \left(1 - \exp\!\left(-\frac{n_{\text{eff}}(t)}{\tau}\right)\right) \cdot \exp\!\left(-\gamma\, v_i(t)\right)$$
   - *Key property:* Confidence is **non-monotonic** under playstyle shifts—if a previously stable player suddenly changes tactics or generates noisy telemetry, $v_i(t)$ spikes, automatically lowering $\kappa_i(t)$ so the selector temporarily pulls back from aggressive personalization until the new pattern stabilizes.

### 3.2 Confidence-Gated Shrinkage Toward a Region-Safe Prior
Before evaluating difficulty and behavioural suitability, the raw estimate $\hat{P}(t)$ is shrunk toward a region-calibrated safe prior $P_0(W)$:
$$\tilde{P}_i(t) = \kappa_i(t)\, \hat{P}_i(t) + \left(1 - \kappa_i(t)\right)\, P_{0,i}(W)$$
- When $t=0$ or $\kappa_i \to 0$, $\tilde{P}(t) \to P_0(W)$ (avoiding extreme cold-start encounters).
- When $n_{\text{eff}}$ is large and $v_i$ is low ($\kappa_i \to 1$), $\tilde{P}(t) \to \hat{P}(t)$.

### 3.3 Confidence-Adaptive Simplex Weighting + Mismatch-Risk Penalty
Let $\bar{\kappa}_c(t)$ and $\bar{\kappa}_b(t)$ denote mean capability and behavioural confidence, and $\bar{h}(t) \in [0,1]$ denote normalized history density in region $G$.
Adaptive weights $\boldsymbol{\lambda}(t) = (\lambda_d(t), \lambda_b(t), \lambda_n(t), \lambda_c(t))$ on the probability simplex ($\sum \lambda_k = 1$) satisfy:
- $\lambda_d(t) \propto w_d^0 + \delta_d\, \bar{\kappa}_c(t)$ (difficulty targeting strengthens as capability confidence grows)
- $\lambda_b(t) \propto w_b^0 \cdot \bar{\kappa}_b(t)$ (behavioural tailoring stays near zero when playstyle is unknown, preventing spurious playstyle assumptions)
- $\lambda_n(t) \propto w_n^0 \cdot (0.5 + 0.5\,\bar{h}(t)) + \delta_n (1 - \bar{\kappa}_c(t))$ (exploration/novelty carries higher relative weight during cold start and rich encounter histories)
- $\lambda_c(t) \propto w_c^0 + \delta_c (1 - \bar{\kappa}_{\text{mean}}(t))$ (contextual safety prior dominates under high uncertainty)

Candidate objective value includes an explicit **epistemic risk penalty** on predicted difficulty uncertainty $\sigma_{\hat{D}}(E, \tilde{P}, W)$:
$$Q_{\text{CC-MOR}}(E \mid \tilde{P}, W, H) = \sum_{k \in \{d,b,n,c\}} \lambda_k(t)\, Q_k(E) - \beta_0 \left(1 - \bar{\kappa}_c(t)\right) \sigma_{\hat{D}}(E, \tilde{P}, W)$$

### 3.4 Sequential Recency-Weighted Novelty
To prevent alternating 2-composition cycles or repeating the immediate prior encounter, $Q_n(E, H)$ combines max-recent cosine similarity with exponentially decayed sequential repetition penalty over the last $K$ encounters in $H$.

---

## 4. How CC-MOR Differs from Prior Work
| Method | Handles Hard Context? | Decouples Capability & Behaviour? | Handles Cold-Start & Shift Volatility? | Sequential Composition Novelty? |
|---|---|---|---|---|
| **Scalar DDA** (Hunicke 2005; Zohaib 2018) | Partial | No | Rarely | No |
| **ED-PCG / SBPCG** (Yannakakis & Togelius 2011) | Domain-dependent | Partial | Point estimates only | Archive / fitness dependent |
| **Contextual Bandits** | Arm-filtering only | Usually single context vector | Explores via UCB/TS, not multi-objective shrinkage | No |
| **CAPER Fixed-Weight Baseline** | Yes | Yes | No ($\kappa \equiv 1$, static $\lambda$) | Yes |
| **CAPER CC-MOR (Proposed)** | **Yes (Zero-violation filter + soft fit)** | **Yes (4D Cap + 5D Beh)** | **Yes ($\kappa$ shrinkage + volatility drop + risk penalty)** | **Yes (Recency-decayed vector + set novelty)** |

---

## 5. Validation & Revision Rule
In Phase 5 (Experiments 1–6), CC-MOR will be benchmarked head-to-head against:
1. Fixed predefined encounters
2. Uniform random constrained generation
3. Conventional scalar DDA
4. Fixed-weight CAPER (ablation)
5. CAPER without confidence gating (ablation)

If experimental evidence shows any sub-mechanism (e.g., risk penalty or adaptive weight shift) does not yield measurable benefit under controlled tests, it will be refined or pruned rather than defended without empirical support.
