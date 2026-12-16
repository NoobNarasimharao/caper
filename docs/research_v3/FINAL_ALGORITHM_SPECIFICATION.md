# Final Algorithm Specification: `BH-BRS` (`caper-bhbrs-v0.3.0`) & Matched Control `BRS-EC-Cal` (`caper-brsec-cal-v0.3.0`)

**Provisional Name:** Calibrated Asymmetric-Safe Belief-Horizon Forward-Inverse Control (`BH-BRS`)  
**Version Tag:** `caper-bhbrs-v0.3.0` (`enable_lookahead=True`) | `caper-brsec-cal-v0.3.0` (`enable_lookahead=False` matched control)  
**Preserved Legacy Versions:** `CC-MOR (caper-v0.1.0)`, `BRS-EC (caper-brsec-v0.2.0)`

---

## 1. Formal Problem Definition

Given an open-world region $W_t$ with terrain descriptors $\mathbf{w}_t \in [0,1]^5$, hard composition constraints $\mathcal{E}_{\text{valid}}(W_t) \subset \mathbb{Z}_{\ge 0}^{|\mathcal{A}|}$, encounter history $\mathcal{H}_t = \{E_0, \dots, E_{t-1}\}$, and incoming combat telemetry $\tau_{t-1}$:

1. Maintain an epistemic belief state $b_t$ over a player's **latent encounter-level combat capability** $\theta_c \in [0.05, 0.95]$ and **non-exclusive playstyle vector** $\boldsymbol{\theta}_b \in [0, 1]^5$ **without oracle ground-truth capability labels**.
2. Select an encounter composition $E_t^* \in \mathcal{E}_{\text{valid}}(W_t)$ that:
   - Respects all deterministic world/region/faction/enemy-cap rules (`Qc > 0`);
   - Constrains predictive **overload exceedance probability** below risk tolerance $\alpha_{\text{over}}$ (falling back deterministically to minimax-overload selection with an explicit fallback flag when infeasible);
   - Balances immediate difficulty alignment, playstyle suitability, and **submodular sliding-window archetype coverage** against a **2-step ($H=2$) closed-loop Blackwell Value-of-Information lookahead**.

---

## 2. Architecture & State Representation

### 2.1 Player Belief State (`BeliefStateV3`)
1. **Latent Skill Posterior (Truncated $K$-Hypothesis BOCPD):**
   $$\mathcal{B}_t^{\text{skill}} = \Big\{ \big(r_{t,k},\, w_{t,k},\, \mathbf{p}_{t,k}\big) \Big\}_{k=1}^{K_t}, \qquad K_t \le K_{\max}=4, \quad \sum_{k=1}^{K_t} w_{t,k} = 1, \quad \mathbf{p}_{t,k} \in \Delta^{G-1}$$
   over discretized skill grid $\mathcal{G} = \{g_1, \dots, g_G\}$ ($G = 31$, $g_1=0.05, g_G=0.95$). Marginal belief: $\mathbf{p}_t = \sum_{k=1}^{K_t} w_{t,k}\mathbf{p}_{t,k}$.
2. **Playstyle Posterior (Truncated $K$-Hypothesis Dirichlet-Multinomial + Beta):**
   $$\mathcal{B}_t^{\text{style}} = \Big\{ \big(r^b_{t,k},\, w^b_{t,k},\, \boldsymbol{\alpha}_{t,k},\, \alpha^{\text{res}}_{t,k},\, \beta^{\text{res}}_{t,k}\big) \Big\}_{k=1}^{K^b_t}, \qquad \boldsymbol{\alpha}_{t,k} \in \mathbb{R}_{>0}^3$$
   paired with bounded auxiliary tempo EMAs (`off_tempo`, `eva_tempo`, `mit_ratio`) to reconstruct 5D $\boldsymbol{\theta}_b = (b_{\text{agg}}, b_{\text{def}}, b_{\text{bal}}, b_{\text{eva}}, b_{\text{res}})$.

### 2.2 Construct Disambiguation (Observation Model)
- **Combat Strain** $y_t^{\text{strain}} \in [0, 1]$ (`extract_observed_difficulty(tau_t)`): Observed weighted physical damage, resource depletion, combat duration, and defeat indicator. Serves as the **single** likelihood target per encounter (eliminating observation double-counting).
- **Forward Difficulty Surrogate** $\hat{D}(E, g_m, \hat{\mathbf{b}}_t, W_t)$: Trained completely **unsupervised via cross-fitted EM-IRT** (`models/difficulty_model_v3/train_difficulty_v3.py`) with zero oracle `true_skill` labels, paired with **split-conformal calibrated total predictive std** $\hat{s}_{E,m} = \sqrt{(c_{\text{cal}}\hat{\sigma}_{\text{RF}}(E, g_m, W))^2 + \sigma_{\text{noise,cal}}^2}$.

---

## 3. Update & Decision Equations

1. **Log-Space $K$-Hypothesis Skill Update (`BeliefStateV3.update_skill`):**
   - Student-$t$ ($\nu=4$) likelihood on $\mathcal{G}$ using conformal calibrated std $\hat{s}_{E,m}$.
   - Changepoint hypothesis ($r_t=0$): log prior weight $\log h_0$ updated from uniform $\mathbf{p}_0$.
   - Continuing hypotheses ($r_t = r_{t-1}+1$): log prior weight $\log(1-h_0) + \log w_{t-1,k}$, propagated through a conservative local tridiagonal neighbor kernel ($\epsilon_{\text{drift}} = 0.032$) with zero global uniform dilution floor.
   - Normalize branch weights via `logsumexp` and prune to top $K_{\max}=4$ hypotheses.
   - Regime switch probability: $h_c(t) = \sum_{k : r_{t,k} \le 1} w_{t,k}$.

2. **Asymmetric Overload Chance Constraint & Explicit Fallback:**
   $$R_{\text{over}}(E) = \sum_{m=1}^{G} p_t(g_m) \left[ 1 - \Phi\!\left(\frac{D_{\text{target}}(g_m, W_t) + \delta_{\text{over}} - \hat{D}_{E,m}}{\hat{s}_{E,m}}\right) \right]$$
   - Feasible safe pool $\mathcal{S}_t = \{E \in \mathcal{E}_{\text{valid}}(W_t) : R_{\text{over}}(E) \le \alpha_{\text{over}}\}$ ($\delta_{\text{over}}=0.25, \alpha_{\text{over}}=0.20$).
   - If $\mathcal{S}_t = \emptyset$: set `safety_fallback_triggered = True`, `safe_pool_size = 0`, and deterministically restrict pool to minimax-overload candidates $\{E : R_{\text{over}}(E) \le \min R_{\text{over}} + 0.025\}$.

3. **Static Utility + Submodular Coverage:**
   $$U_0(E \mid b_t, \mathcal{H}_t, W_t) = w_d \mathbb{E}_{\mathbf{p}_t}[Q_d(E, g_m)] + w_b(1-u_b) Q_b(E, \hat{\mathbf{b}}_t) + w_n G_{\text{div}}(E \mid \mathcal{H}_t) + w_c Q_c(E, W_t) + 0.5 w_b u_b$$
   where submodular diversity uses exponentially decayed recent enemy counts $\mathbf{c}_t$:
   $$G_{\text{div}}(E \mid \mathcal{H}_t) = \frac{\sum_{a \in \mathcal{A}} \big(\sqrt{c_{t,a} + n_{E,a}} - \sqrt{c_{t,a}}\big)}{\sum_{a \in \mathcal{A}} \sqrt{n_{E,a}}}.$$

4. **$H=2$ Closed-Loop Blackwell Value-of-Information (`enable_lookahead=True`):**
   Over top-$M_{\text{cand}}=8$ safe candidates, evaluate 3-point probabilists' Gauss-Hermite outcome nodes $y^{(s)} = \text{clip}(\mu_y(E) + z_s \sigma_y(E), 0.01, 0.99)$ ($z_s \in \{-\sqrt{3}, 0, +\sqrt{3}\}$, $\omega_s \in \{\frac{1}{6}, \frac{2}{3}, \frac{1}{6}\}$):
   $$\text{VoI}(E) = \max\!\left(0,\; \sum_{s=1}^3 \omega_s \, V_1\big(\mathbf{p}_{t+1}^{(s)} \mid \mathcal{H}_t \cup \{E\}\big) - V_1\big(\mathbf{p}_t \mid \mathcal{H}_t \cup \{E\}\big)\right)$$
   where $V_1(\mathbf{p}' \mid \mathcal{H}') = \max_{E' \in \mathcal{S}(\mathbf{p}')} U_0(E' \mid \mathbf{p}', \mathcal{H}', W_t)$ evaluates step-$t+1$ optimal safe utility on the identical next-step history. Final score:
   $$E_t^* = \arg\max_{E \in \mathcal{C}_t} \Big\{ U_0(E \mid b_t, \mathcal{H}_t, W_t) + \gamma_{\text{voi}}\, \text{VoI}(E) \Big\}.$$

---

## 4. Computational Complexity & Key Assumptions

- **Assumptions:** (i) Latent skill shifts happen infrequently (piecewise stationary / slow drift), (ii) $\hat{D}$ preserves ordinal monotonicity in $\theta_c$, (iii) physical combat strain rises monotonically with threat for fixed skill/playstyle.
- **Per-Step Complexity:**
  - Region-grid surrogate lookup (when cache misses): $O(|\mathcal{E}_{\text{valid}}| \cdot G \cdot T_{\text{trees}})$ (~`3.3 ms` once per behaviour bucket `0.05` resolution).
  - Exact lookahead scoring: $O(M_{\text{cand}} \cdot S \cdot [K_{\max} G + |\mathcal{E}_{\text{valid}}| G])$ = $8 \cdot 3 \cdot (124 + 57 \cdot 31) \approx 45,000$ float ops (`< 2 ms` vectorized NumPy).

---

## 5. Falsifiable Research Hypotheses

- **H1 (Non-Circular Skill Recovery):** Unsupervised EM-IRT + $K$-hypothesis BOCPD achieves `test_latent_skill_corr > 0.88` and matches oracle-trained baselines without ever accessing `true_skill`.
- **H2 (Asymmetric Safety & Honest Fallback):** Asymmetric overload chance constraints reduce empty-safe-set fallbacks from `~50%` (`BRS-EC v0.2`) to `< 5%` while bounding empirical overload violations (`actual > ideal + 0.25`) below `5%` on the original simulator.
- **H3 (Credible Calibration):** Eliminating the uniform `5%`/step dilution floor reduces closed-loop 95% CI width substantially (`0.524 -> ~0.38–0.42`) without collapsing empirical calibration.
- **H4 (Causal Value of $H=2$ Lookahead vs. $H=1$ Control):** Comparing `BH-BRS (H=2)` against exact matched `BRS-EC-Cal (H=1)` quantifies whether finite-horizon VoI measurably improves starter-zone identifiability recovery, skill MAE, or difficulty alignment—or whether simpler $H=1$ performs equally well (in which case H4 is falsified and documented transparently).
