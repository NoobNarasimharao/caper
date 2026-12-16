# Final Algorithm Design: Bayesian Regime-Switching Forward-Inverse Encounter Control (BRS-EC)

This document provides the complete mathematical specification for **BRS-EC**, the recommended replacement for CC-MOR inside the CAPER architecture. Inherited supporting infrastructure and newly proposed mechanisms are explicitly separated.

---

## 0. Separation of Inherited vs. Newly Proposed Components

| Component | Status | Role in BRS-EC |
|---|---|---|
| Hard contextual constraint validator & candidate enumerator (Modules C & D) | **Inherited** | Defines feasible set $\mathcal{E}_{\text{valid}}(W_t)$ with 0% violations |
| Guarded telemetry feature extractor (`telemetry_features.py`) | **Inherited (Refactored)** | Supplies bounded action counts, resource ratio, and physical difficulty observation $y_t^{\text{diff}}$ (removing `A, D, R` from Capability) |
| Forward difficulty regressor $\hat{D}(E, \theta_c, \mathbf{b}, W)$ & tree spread $\sigma_{\hat{D}}$ | **Inherited (Retrained cleanly)** | Serves as *both* forward predictor and inverse observation likelihood model |
| Recency-weighted sequential novelty $Q_n$ & soft context affinity $Q_c$ | **Inherited (Refined)** | Evaluates diversity and ecological terrain fit |
| **Forward-Inverse Bayesian Skill Grid Filter with BOCPD-Style Regime Switching** | **NEW** | Replaces difficulty-blind EWMA + heuristic $\kappa_c$ shrinkage |
| **Decoupled Dirichlet-Multinomial + Beta Playstyle Regime-Switching Filter** | **NEW** | Tracks 5D non-exclusive playstyle independently so tactic shifts do not corrupt skill |
| **Posterior-Propagated Expected Suitability ($\bar{Q}_d$) & Probabilistic Safe Set ($\mathcal{E}_{\text{safe}}$)** | **NEW** | Replaces certainty-equivalent plug-in shrinkage, 8-constant $\lambda_k(\kappa)$ weights, and unpropagated $-\beta\sigma_{\hat{D}}$ |

---

## 1. Notation and Definitions

- $\mathcal{A} = \{a_1, \dots, a_K\}$: Enemy archetype library (default $K=4$: `scout`, `guard`, `elite`, `commander`).
- $E = \{n_a\}_{a \in \mathcal{A}} \in \mathbb{Z}_{\ge 0}^K$: Candidate enemy encounter composition.
- $W_t = (G_t, T_t, F_t, H_t)$: World context (region $G_t$, terrain vector $T_t \in [0,1]^5$, active compatible factions $F_t$, encounter history $H_t$).
- $\theta_c \in [0, 1]$: Latent scalar player combat skill (strictly decoupled from playstyle preference).
- $\boldsymbol{\pi}_b = (\pi_o, \pi_d, \pi_e) \in \Delta^2$: Latent action-share simplex (offensive, defensive, evasive).
- $\pi_r \in [0, 1]$: Latent resource-conservation propensity.
- $\mathbf{b}(\boldsymbol{\pi}_b, \pi_r) \in [0, 1]^5$: Derived 5D non-exclusive behavioural vector `[aggressive, defensive, balanced, evasive, resource_conscious]`.
- $\mathcal{G}_c = \{g_1, \dots, g_M\}$: Uniform grid over $[0.05, 0.95]$ ($M=21$, step $\Delta g = 0.045$).

---

## 2. State Representation

At step $t$, the player belief state is the decoupled tuple:
$$\mathcal{B}_t = \left( \mathbf{p}_t,\, \boldsymbol{\alpha}_t,\, (\alpha_{r,t}, \beta_{r,t}),\, \bar{\tau}_t \right)$$
where:
- $\mathbf{p}_t \in \Delta^{M-1}$: Discrete posterior distribution over $\theta_c \in \mathcal{G}_c$, initialized at uniform/weakly-informative prior $\mathbf{p}_0$.
- $\boldsymbol{\alpha}_t = (\alpha_{o,t}, \alpha_{d,t}, \alpha_{e,t}) \in \mathbb{R}_{>0}^3$: Dirichlet concentration parameters over action shares, initialized at $\boldsymbol{\alpha}_0 = (1.5, 1.5, 1.5)$.
- $(\alpha_{r,t}, \beta_{r,t}) \in \mathbb{R}_{>0}^2$: Beta parameters for resource conservation, initialized at $(2.0, 2.0)$.
- $\bar{\tau}_t \in [0, 1]$: Discounted action-tempo observation for distinguishing fast-aggressive vs low-tempo players.

---

## 3. Player Capability Model (Decoupled Skill $\theta_c$)

Unlike Draft 1's `CapabilityVector = [C, A, D, R]` (which conflated behavioural tendencies inside capability), BRS-EC represents capability purely by the posterior distribution $\mathbf{p}_t$ over $\theta_c \in \mathcal{G}_c$, yielding:
- Posterior mean: $\hat{\theta}_c(t) = \sum_{m=1}^M p_t(g_m)\, g_m$
- Posterior standard deviation (epistemic skill uncertainty): $\sigma_c(t) = \sqrt{\sum_{m=1}^M p_t(g_m)(g_m - \hat{\theta}_c(t))^2}$
- Point-estimate export (for API/dashboard compatibility): $[\hat{\theta}_c(t),\, \hat{b}_{\text{agg}}(t),\, \hat{b}_{\text{def}}(t),\, \hat{b}_{\text{res}}(t)]$ is exposed as a read-only summary, never fed back into $\theta_c$ inference!

---

## 4. Behaviour Model (Decoupled Playstyle Posterior)

Given posterior mean action shares $\hat{\mathbf{p}}_b(t) = \boldsymbol{\alpha}_t / \sum_j \alpha_{j,t} = (\hat{p}_o, \hat{p}_d, \hat{p}_e)$, resource posterior mean $\hat{\pi}_r(t) = \alpha_{r,t}/(\alpha_{r,t}+\beta_{r,t})$, and action tempo $\bar{\tau}_t$, the 5D non-exclusive behavioural vector $\hat{\mathbf{b}}_t \in [0,1]^5$ is derived analytically:
- $\hat{b}_{\text{agg}} = \text{clip}_{[0,1]}(0.65\,\hat{p}_o + 0.35\,\bar{\tau}_o(t))$
- $\hat{b}_{\text{def}} = \text{clip}_{[0,1]}(0.70\,\hat{p}_d + 0.30\,\bar{m}_{\text{mit}}(t))$
- $\hat{b}_{\text{bal}} = 1 - \min\!\left(1, \frac{\text{std}(\hat{p}_o, \hat{p}_d, \hat{p}_e)}{\sqrt{2}/3}\right)$
- $\hat{b}_{\text{eva}} = \text{clip}_{[0,1]}(0.75\,\hat{p}_e + 0.25\,\bar{\tau}_e(t))$
- $\hat{b}_{\text{res}} = \hat{\pi}_r(t)$

Its epistemic uncertainty is the **normalized Dirichlet entropy / concentration uncertainty**:
$$u_b(t) = \frac{1}{1 + \frac{1}{\tau_b}\left(\sum_j \alpha_{j,t} - \sum_j \alpha_{j,0}\right)} \in (0, 1]$$
At cold start ($\boldsymbol{\alpha}_t = \boldsymbol{\alpha}_0$), $u_b(0) = 1.0$; as consistent action counts accumulate, $u_b(t) \to 0$.

---

## 5. World-Context Model

Inherited from Module C: $W_t = (G_t, T_t, F_t, H_t)$ with terrain vector $T_t \in [0, 1]^5$, region bounds $[n_{\min}, n_{\max}]$, $[D_{\min}, D_{\max}]$, archetype caps, and pairwise faction compatibility.

---

## 6. Encounter History Representation

$H_t = (e_{t-1}, e_{t-2}, \dots)$ stores executed compositions, region IDs, predicted vs. observed difficulty, and outcomes. A sliding window $H_K$ ($K=10$) is retained for sequential novelty evaluation.

---

## 7. Uncertainty Representation

Uncertainty is **probabilistic and two-source**, not a heuristic $\kappa$ scalar:
1. **Player Skill Uncertainty:** Full discrete distribution $\mathbf{p}_t$ over $\mathcal{G}_c$.
2. **Playstyle Uncertainty:** $u_b(t)$ from Dirichlet total concentration $\sum \alpha_{j,t}$.
3. **Forward Model Aleatoric + Epistemic Spread:** $\sigma_{\hat{D}}(E, g_m, \hat{\mathbf{b}}_t, W_t)$ from the Random Forest / Quantile Regressor tree ensemble, combined with observation noise variance $\sigma_{\text{obs}}^2$.

---

## 8. Candidate Generation & 9. Hard Constraints

Inherited from Modules C & D: deterministic enumeration of integer compositions within regional bounds, filtered by `CompositionConstraintEngine` (`region`, `faction`, `size`, `caps`, `commander_without_subordinates`) to produce $\mathcal{E}_{\text{valid}}(W_t)$ with guaranteed 0% hard-constraint violations.

---

## 10. Novel Optimization and Decision Mechanism

BRS-EC introduces two tightly coupled mathematical mechanisms:

### Mechanism 1: Forward-Inverse Bayesian Regime-Switching Inference
Instead of estimating capability via a difficulty-blind telemetry ratio, BRS-EC extracts an **observed encounter difficulty** $y_t^{\text{diff}} \in [0, 1]$ from physical encounter strain (HP lost fraction, resource strain, normalized combat duration, and failure indicator — completely independent of $\theta_c$!) and **inverts** the learned forward difficulty model $\hat{D}(E_t, g_m, \hat{\mathbf{b}}_t, W_t)$ across all skill hypotheses $g_m \in \mathcal{G}_c$.

To handle non-stationarity (sudden skill changes or weapon/playstyle shifts) **independently across skill and playstyle**:
- A **predictive Bayes factor** tests whether the new observation matches the current posterior $\mathbf{p}_{t-1}$ or a fresh reset prior $\mathbf{p}_0$.
- An **independent Dirichlet-Multinomial Bayes factor** tests whether action counts $\mathbf{a}_t$ match the current playstyle posterior $\boldsymbol{\alpha}_{t-1}$ or reset prior $\boldsymbol{\alpha}_0$.
Thus, an abrupt playstyle shift resets $\boldsymbol{\alpha}_t$ while leaving $\mathbf{p}_t(\theta_c)$ intact unless experienced difficulty actually shifts!

### Mechanism 2: Posterior-Propagated Probabilistic Safe-Region Multi-Objective Selection
Rather than plugging a shrunk point estimate $\tilde{P}$ into $Q_d$ and adding heuristic $-\beta \sigma_{\hat{D}}$ and $\lambda_k(\kappa)$ weights, BRS-EC:
1. **Propagates $\mathbf{p}_t$ through $\hat{D}$** to obtain the exact predictive difficulty distribution over $\mathcal{G}_c$ for each candidate $E \in \mathcal{E}_{\text{valid}}(W_t)$.
2. **Enforces a Probabilistic Safety Gate** $\mathcal{E}_{\text{safe}}(t)$ rejecting compositions whose posterior probability of severe difficulty mismatch exceeds risk budget $\alpha_{\text{safe}}$.
3. **Maximizes Posterior-Expected Suitability** $\bar{Q}_d(E)$ combined with uncertainty-attenuated behavioural fit $(1 - u_b(t)) Q_b(E)$, sequential novelty $Q_n(E, H_t)$, and ecological affinity $Q_c(E, W_t)$.

---

## 11. Update Equations (Upon Encounter Completion)

Given completed encounter $(E_t, W_t)$, observed physical difficulty $y_t^{\text{diff}} \in [0, 1]$, action counts $\mathbf{a}_t = (a_o, a_d, a_e)$, and resource consumption fraction $r_t \in [0, 1]$:

### Step U1 — Skill Forward-Inverse Likelihoods
For each grid point $g_m \in \mathcal{G}_c$ ($m = 1, \dots, M$):
$$\mu_{t,m} = \hat{D}(E_t, g_m, \hat{\mathbf{b}}_t, W_t), \qquad s_{t,m}^2 = \sigma_{\hat{D}}^2(E_t, g_m, \hat{\mathbf{b}}_t, W_t) + \sigma_{\text{obs}}^2$$
To ensure robustness against single-encounter outliers, use a Student-$t$ likelihood with $\nu = 4$ degrees of freedom:
$$\ell_m(y_t^{\text{diff}}) = \left(1 + \frac{(y_t^{\text{diff}} - \mu_{t,m})^2}{\nu\, s_{t,m}^2}\right)^{-(\nu+1)/2} \cdot s_{t,m}^{-1}$$
*Explanation:* Heavy-tailed Student-$t$ likelihood prevents single noisy encounters from collapsing or violently swinging the posterior, while penalizing high-uncertainty regions via $s_{t,m}^{-1}$.

### Step U2 — Skill Regime-Switch Bayes Factor & Posterior Update
Compute marginal likelihood under the previous posterior vs. reset prior $\mathbf{p}_0$ (uniform on $\mathcal{G}_c$):
$$Z_{\text{stay}} = \sum_{m=1}^M p_{t-1}(g_m)\, \ell_m(y_t^{\text{diff}}), \qquad Z_{\text{reset}} = \sum_{m=1}^M p_0(g_m)\, \ell_m(y_t^{\text{diff}})$$
With prior regime-switch hazard $h_{0,c} \in (0, 1)$ (e.g., $0.03$), the posterior regime-switch probability is:
$$h_c(t) = \frac{h_{0,c}\, Z_{\text{reset}}}{(1 - h_{0,c})\, Z_{\text{stay}} + h_{0,c}\, Z_{\text{reset}}}$$
Apply mild diffusion/forgetting ($1 - \eta_c$ retention, $\eta_c = 0.02$) plus regime mixing, then Bayes update:
$$p_{t|t-1}(g_m) = (1 - h_c(t))\left[(1 - \eta_c)p_{t-1}(g_m) + \eta_c p_0(g_m)\right] + h_c(t)\, p_0(g_m)$$
$$p_t(g_m) = \frac{p_{t|t-1}(g_m)\, \ell_m(y_t^{\text{diff}})}{\sum_{j=1}^M p_{t|t-1}(g_j)\, \ell_j(y_t^{\text{diff}})}$$
*Explanation:* If the player stays stationary, $Z_{\text{stay}} \ge Z_{\text{reset}}$, so $h_c(t)$ stays tiny ($\le h_{0,c}$) and $\mathbf{p}_t$ sharpens smoothly. If skill genuinely jumps, $Z_{\text{reset}} \gg Z_{\text{stay}}$, raising $h_c(t)$ and allowing rapid re-localization.

### Step U3 — Independent Playstyle Regime-Switching Update
For action vector $\mathbf{a}_t$ with total actions $N_a = a_o + a_d + a_e$, the Dirichlet-Multinomial marginal likelihood under parameter vector $\boldsymbol{\alpha}$ ($A = \sum_j \alpha_j$) is:
$$\text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}) = \frac{\Gamma(A)\,\Gamma(N_a+1)}{\Gamma(A + N_a)} \prod_{j \in \{o,d,e\}} \frac{\Gamma(\alpha_j + a_j)}{\Gamma(\alpha_j)\,\Gamma(a_j+1)}$$
(computed stably in log-space via `lgamma`). Compute playstyle shift probability with prior hazard $h_{0,b} = 0.05$:
$$h_b(t) = \frac{h_{0,b}\, \text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_0)}{(1 - h_{0,b})\, \text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_{t-1}) + h_{0,b}\, \text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_0)}$$
Update decayed Dirichlet counts ($\gamma_b = 0.85$):
$$\boldsymbol{\alpha}_t = (1 - h_b(t))\,\gamma_b\,\boldsymbol{\alpha}_{t-1} + h_b(t)\,\boldsymbol{\alpha}_0 + \mathbf{a}_t$$
And similarly update resource Beta counts $(\alpha_{r,t}, \beta_{r,t})$ with discount $\gamma_r = 0.85$ and observation $(1-r_t, r_t)$ (optionally coupled to $h_b(t)$).
*Explanation:* Because $\mathbf{a}_t$ can have $N_a \approx 20\text{–}40$ actions per encounter, a sudden playstyle switch produces an overwhelming log-Bayes factor $\log \text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_0) - \log \text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_{t-1}) \gg 0$, driving $h_b(t) \to 1$ within 1–2 encounters and dropping $u_b(t)$ sharply without touching $\mathbf{p}_t(\theta_c)$!

---

## 12. Objective Definitions (Generation Time)

First, restrict active skill support to $\mathcal{S}_t = \{m : p_t(g_m) \ge 10^{-3}\}$ (normalized to $\tilde{p}_t(g_m)$) for speed. For each $E \in \mathcal{E}_{\text{valid}}(W_t)$:

1. **Target Difficulty Function:**
   $$D^*(g_m, W_t) = \text{clip}_{[D_{\min}(G_t), D_{\max}(G_t)]}\!\left(0.22 + 0.63\, g_m\right)$$
2. **Posterior-Expected Difficulty Suitability ($\bar{Q}_d \in [0, 1]$):**
   $$\bar{Q}_d(E) = \sum_{m \in \mathcal{S}_t} \tilde{p}_t(g_m)\,\exp\!\left(-\frac{(\hat{D}(E, g_m, \hat{\mathbf{b}}_t, W_t) - D^*(g_m, W_t))^2}{2\left(\sigma_{\text{tol}}^2 + \sigma_{\hat{D}}^2(E, g_m, \hat{\mathbf{b}}_t, W_t)\right)}\right)$$
   *Explanation:* Integrates suitability over the player skill posterior and widens tolerance naturally when predictive uncertainty is high (analytic Gaussian convolution property).
3. **Catastrophic Tail-Risk Probability ($R_{\text{tail}} \in [0, 1]$):**
   $$R_{\text{tail}}(E) = \sum_{m \in \mathcal{S}_t} \tilde{p}_t(g_m)\,\mathbb{P}\!\left(|D - D^*(g_m, W_t)| > \delta_{\text{safe}} \;\middle|\; D \sim \mathcal{N}(\hat{D}_{E,m}, \sigma_{\hat{D},E,m}^2 + \sigma_{\text{obs}}^2)\right)$$
   computed analytically via standard normal CDF $\Phi(\cdot)$:
   $$= \sum_{m \in \mathcal{S}_t} \tilde{p}_t(g_m)\,\left[1 - \Phi\!\left(\frac{D^*_m + \delta_{\text{safe}} - \hat{D}_{E,m}}{\sigma_{E,m}}\right) + \Phi\!\left(\frac{D^*_m - \delta_{\text{safe}} - \hat{D}_{E,m}}{\sigma_{E,m}}\right)\right]$$
4. **Behavioural Suitability ($Q_b \in [0, 1]$):** Computed using $\hat{\mathbf{b}}_t$, attenuated by playstyle certainty $(1 - u_b(t))$ (plus neutral baseline $0.5\, u_b(t)$ so cold-start playstyle uncertainty contributes neutrally rather than distorting simplex sums).
5. **Sequential Recency-Weighted Novelty ($Q_n \in [0, 1]$):**
   $$Q_n(E, H_t) = \exp\!\left(-\kappa_n \left(0.65\,\bar{s}_{\text{decay}}(E, H_K) + 0.35\,s_{\max}(E, H_K) + p_{\text{seq}}(E, H_t)\right)\right)$$
   (smooth exponential decay replaces hard `clip(..., 1.0)` saturation so exact repeats remain strictly penalized below near-repeats!).
6. **Contextual Affinity ($Q_c \in [0, 1]$):** Inherited terrain-role compatibility + regional preferred archetype score.

---

## 13. Candidate Selection & 14. Stopping Criteria

1. **Probabilistic Safe-Region Gate:**
   $$\mathcal{E}_{\text{safe}}(t) = \{E \in \mathcal{E}_{\text{valid}}(W_t) : R_{\text{tail}}(E) \le \alpha_{\text{safe}}\}$$
   (default $\delta_{\text{safe}} = 0.25$, $\alpha_{\text{safe}} = 0.25$). **Fallback rule:** If $\mathcal{E}_{\text{safe}}(t) = \emptyset$ (e.g., high-skill player in a low-difficulty starter region), select the top-$K_{\text{min}}$ ($K_{\text{min}} = 3$) valid candidates with lowest $R_{\text{tail}}(E)$ so feasibility is always preserved.
2. **Selection Rule:**
   $$E^* = \arg\max_{E \in \mathcal{E}_{\text{safe}}(t)} \left[ w_d\,\bar{Q}_d(E) + w_b\,(1 - u_b(t))\,Q_b(E) + w_n\,Q_n(E, H_t) + w_c\,Q_c(E, W_t) \right]$$
   with fixed, interpretable base trade-off weights $(w_d, w_b, w_n, w_c)$ (e.g., $(0.45, 0.20, 0.20, 0.15)$) — because epistemic adaptation now lives rigorously inside $\mathbf{p}_t$, $\bar{Q}_d$, $R_{\text{tail}}$, and $(1-u_b(t))$ rather than ad-hoc weight formulas!
3. **Stopping Criteria:** Single-pass deterministic evaluation over finite $\mathcal{E}_{\text{valid}}(W_t)$; terminates deterministically in $O(1)$ passes.

---

## 15. Complexity Analysis

Let $V = |\mathcal{E}_{\text{valid}}(W_t)|$ ($9 \le V \le 57$ in default regions), $M_a = |\mathcal{S}_t| \le M = 21$ active grid points, $T_{\text{RF}}$ = number of trees (80), and $K = |H_K| \le 10$:
- **Generation Time:** $O(V \cdot M_a \cdot \text{depth}(T_{\text{RF}}) + V \cdot K)$. With vectorized Cython `tree_.predict` on $V \times M_a \le 57 \times 15 = 855$ rows, expected generation time is **~2–4 ms**.
- **Update Time:** $O(M \cdot \text{depth}(T_{\text{RF}})) \approx 0.3\,\text{ms}$.
- **Memory:** $O(V \cdot M_a + K)$ floats per player ($\ll 1\,\text{MB}$).

---

## 16. Edge Cases

1. **Cold Start ($t=0$):** $\mathbf{p}_0$ is uniform over $\mathcal{G}_c$, $u_b(0) = 1.0 \implies$ playstyle term is zeroed cleanly, $\bar{Q}_d$ favors compositions robust across skill levels, and $R_{\text{tail}}$ filters extreme high-variance compositions.
2. **Region Cap Ceiling (High-Skill Player in Starter Region):** $\mathcal{E}_{\text{safe}}(t)$ may be empty; fallback selects top-3 lowest-tail-risk encounters (strongest valid regional squads) with diversity tie-breaking.
3. **Zero Actions ($N_a = 0$):** Dirichlet-Multinomial likelihood equals 1.0 ($h_b(t) = h_{0,b}$), leaving $\boldsymbol{\alpha}_t$ stable without division by zero.
4. **Underflow in Grid Likelihoods:** All likelihoods $\ell_m$ are computed in log-space with log-sum-exp normalization so $\sum p_t(g_m) = 1$ even under extreme outliers.

---

## 17. Algorithm Pseudocode

```python
# Algorithm: BRS-EC (Bayesian Regime-Switching Forward-Inverse Encounter Control)
def generate_encounter(belief, world_context, history, rf_model, weights):
    # 1. Hard Constraint Filtering (Inherited Modules C & D)
    E_valid = candidate_generator.generate(world_context).valid
    if not E_valid:
        raise RuntimeError("No valid compositions")

    # 2. Active Posterior Support Pruning
    S = [(g_m, p_m) for g_m, p_m in zip(GRID_C, belief.p_skill) if p_m >= 1e-3]
    renormalize(S)
    b_hat, u_b = derive_behaviour_and_uncertainty(belief)

    # 3. Single Batched Forward RF Evaluation over E_valid x S
    X_batch = build_feature_matrix(E_valid, S, b_hat, world_context)
    D_hat_mat, sigma_D_mat = rf_model.predict_batch_with_uncertainty(X_batch)

    # 4. Posterior-Propagated Suitability & Tail Risk
    safe_candidates = []
    all_scored = []
    for i, E in enumerate(E_valid):
        qd_bar, r_tail = 0.0, 0.0
        for j, (g_m, p_m) in enumerate(S):
            d_target = clip(0.22 + 0.63 * g_m, region.min_diff, region.max_diff)
            d_pred, sig_d = D_hat_mat[i, j], sigma_D_mat[i, j]
            var_tot = sig_d**2 + SIGMA_OBS**2
            qd_bar += p_m * exp(-((d_pred - d_target)**2) / (2.0 * (SIGMA_TOL**2 + sig_d**2)))
            r_tail += p_m * tail_exceed_prob(d_pred, sqrt(var_tot), d_target, DELTA_SAFE)
        qb = eval_behaviour_suitability(E, b_hat)
        qn = eval_smooth_novelty(E, history)
        qc = eval_context_affinity(E, world_context)
        score = weights.d * qd_bar + weights.b * (1.0 - u_b) * qb + weights.n * qn + weights.c * qc
        all_scored.append((E, r_tail, score))
        if r_tail <= ALPHA_SAFE:
            safe_candidates.append((E, r_tail, score))

    # 5. Safe-Set Fallback if Empty
    pool = safe_candidates if safe_candidates else sorted(all_scored, key=lambda x: x[1])[:3]
    E_star = max(pool, key=lambda x: (x[2], -x[1], x[0].signature))[0]
    return E_star

def update_belief(belief, E_t, world_context, telemetry, rf_model):
    y_diff = extract_observed_difficulty(telemetry)
    b_hat, _ = derive_behaviour_and_uncertainty(belief)

    # 1. Forward-Inverse Skill Likelihoods across all M grid points
    X_upd = build_feature_matrix([E_t], list(zip(GRID_C, belief.p_skill)), b_hat, world_context)
    mu_vec, sig_vec = rf_model.predict_batch_with_uncertainty(X_upd)
    log_lik = student_t_loglik(y_diff, mu_vec, sqrt(sig_vec**2 + SIGMA_OBS**2), df=4)

    # 2. Skill Bayes-Factor Regime Switch & Update
    log_z_stay = logsumexp(log(belief.p_skill) + log_lik)
    log_z_reset = logsumexp(log(PRIOR_P0) + log_lik)
    h_c = posterior_hazard(H0_C, log_z_stay, log_z_reset)
    p_pred = (1.0 - h_c) * ((1.0 - ETA_C) * belief.p_skill + ETA_C * PRIOR_P0) + h_c * PRIOR_P0
    belief.p_skill = softmax(log(p_pred) + log_lik)

    # 3. Independent Dirichlet-Multinomial Playstyle Update
    a_counts = [telemetry.offensive_actions, telemetry.defensive_actions, telemetry.evasive_actions]
    h_b = dirichlet_multinomial_hazard(H0_B, a_counts, belief.alpha_b, ALPHA_0)
    belief.alpha_b = (1.0 - h_b) * GAMMA_B * belief.alpha_b + h_b * ALPHA_0 + a_counts
    update_resource_beta_and_tempo(belief, telemetry, h_b)
```
