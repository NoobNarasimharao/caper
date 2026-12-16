# Candidate Novel Algorithms for Open-World Encounter Recomposition

Following the finding that Draft 1's CC-MOR lacks a defensible original mathematical mechanism and fails under unbiased difficulty evaluation, we investigate **three substantially different candidate algorithmic directions** before selecting one.

---

## Candidate 1 (Direction A — Uncertainty-Aware Adaptation Control): Bayesian Regime-Switching Forward-Inverse Encounter Control (**BRS-EC**)

### 1. Research Problem
Online open-world encounter generation requires inferring a player's latent combat skill $\theta_c \in [0, 1]$ and non-exclusive playstyle $\boldsymbol{\pi}_b$ from sparse, noisy, non-stationary combat telemetry without easy-win skill inflation or playstyle-shift skill corruption, and selecting safe, diverse, behaviourally aligned compositions under uncertain player beliefs.

### 2. Why Existing Methods Are Insufficient
- **Heuristic EWMA + $\kappa$-shrinkage (CC-MOR):** Updates skill with difficulty-blind telemetry ratios (causing easy-win inflation), couples playstyle changes into capability confidence, and relies on unpropagated RF tree spread.
- **TrueSkill / Elo:** Infers scalar skill from binary win/loss against opponent rating, not continuous multi-feature difficulty surfaces $\hat{D}(E, \theta_c, \mathbf{b}, W)$, and does not handle abrupt playstyle shifts.
- **FBCA (González-Duque et al. 2021):** Uses a GP over a precomputed archive assuming a **stationary** player; lacks decoupled non-stationary regime switching for skill vs. playstyle.
- **dLinUCB / D-LinUCB:** Treats compositions as independent or linear arms without structural forward-inverse Bayesian inversion of an encounter difficulty surface.

### 3. Central Algorithmic Idea
Unify **Bayesian Forward-Inverse Filtering with Independent Regime-Switching** and **Posterior-Propagated Risk-Bounded Selection**:
1. **Inverse Inference:** Maintain an exact discretized Bayesian grid posterior $p_t(\theta_c)$ over skill $\theta_c \in \mathcal{G}_c$ by inverting the learned forward difficulty model $\hat{D}(E, \theta_c, \mathbf{b}, W)$ as the observation likelihood, mixed with a Markov regime-switching hazard $h_c(t)$ driven by posterior predictive Bayes-factor surprise. Maintain an **independent** Bayesian regime-switching Dirichlet-Multinomial + Beta filter $q_t(\boldsymbol{\pi}_b, r)$ for playstyle so tactic shifts reset playstyle memory without corrupting $\theta_c$.
2. **Forward Decision:** Propagate the full posterior $p_t(\theta_c)$ (and $\sigma_{\hat{D}}$) through $\hat{D}(E, \theta_c, \mathbf{b}, W)$ to compute **posterior-expected difficulty suitability**, **probabilistic catastrophic-mismatch tail risk**, and a **safe feasible subset** $\mathcal{E}_{\text{safe}}(t)$, then optimize posterior-expected multi-objective utility with MMR/submodular sequential diversity.

### 4. Mathematical Formulation
- **Skill Grid Prior & Regime-Switching Prediction:** Let $\mathcal{G}_c = \{g_1, \dots, g_M\} \subset [0, 1]$ ($M=21$). Given previous posterior $p_{t-1}(g_m)$ and adaptive shift probability $h_c(t) \in [h_{\min}, 1]$:
  $$p_{t|t-1}(g_m) = (1 - h_c(t)) p_{t-1}(g_m) + h_c(t)\, p_0(g_m \mid W_t)$$
  where $p_0$ is a uniform or weakly informative prior (NOT a region difficulty scalar!).
- **Forward-Inverse Likelihood Update:** Given completed encounter $(E_t, W_t)$ and observed experienced difficulty $y_t^{\text{diff}} \in [0, 1]$ (extracted purely from physical HP loss, resource strain, pacing, and failure), evaluate $\mu_{m} = \hat{D}(E_t, g_m, \hat{\mathbf{b}}_t, W_t)$ and model variance $s_m^2 = \sigma_{\hat{D}}^2(E_t, g_m) + \sigma_{\text{obs}}^2$:
  $$p_t(g_m) \propto p_{t|t-1}(g_m) \cdot \mathcal{N}\!\left(y_t^{\text{diff}} \;\middle|\; \mu_m,\, s_m^2\right)$$
  The **predictive Bayes factor** comparing the stationary hypothesis vs. reset prior is:
  $$B_t = \frac{\sum_m p_0(g_m)\,\mathcal{N}(y_t^{\text{diff}} \mid \mu_m, s_m^2)}{\sum_m p_{t-1}(g_m)\,\mathcal{N}(y_t^{\text{diff}} \mid \mu_m, s_m^2)}$$
  giving posterior shift probability $h_c(t) = \frac{h_0 B_t}{(1 - h_0) + h_0 B_t}$ (an exact 1-step Adams–MacKay BOCPD hazard!).
- **Independent Playstyle Regime-Switching Filter:** Action counts $\mathbf{a}_t = (a_o, a_d, a_e)$ follow a Multinomial with Dirichlet-Multinomial predictive likelihood $\text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_{t-1})$ vs. prior $\text{DM}(\mathbf{a}_t \mid \boldsymbol{\alpha}_0)$, yielding an independent playstyle shift probability $h_b(t)$ and decayed pseudo-counts $\boldsymbol{\alpha}_t = \gamma_b (1 - h_b(t))\boldsymbol{\alpha}_{t-1} + h_b(t)\boldsymbol{\alpha}_0 + \mathbf{a}_t$.
- **Posterior-Propagated Safe-Region Objective:** For each $E \in \mathcal{E}_{\text{valid}}(W_t)$, evaluate $\hat{D}(E, g_m, \hat{\mathbf{b}}_t, W_t)$ over posterior support points (or $K_q$ quantiles of $p_t(\theta_c)$):
  $$\bar{Q}_d(E) = \sum_{m=1}^M p_t(g_m)\, \exp\!\left(-\frac{(\hat{D}(E, g_m, \hat{\mathbf{b}}_t, W_t) - D^*(g_m, W_t))^2}{2(\sigma_{\text{tol}}^2 + \sigma_{\hat{D}}^2(E, g_m))}\right)$$
  $$R_{\text{tail}}(E) = \sum_{m=1}^M p_t(g_m)\, \mathbb{I}\!\left[|\hat{D}(E, g_m) - D^*(g_m, W_t)| > \delta_{\text{safe}}\right]$$
  Define safe set $\mathcal{E}_{\text{safe}}(t) = \{E \in \mathcal{E}_{\text{valid}} : R_{\text{tail}}(E) \le \alpha_{\text{safe}}\}$ (or top-$k$ lowest $R_{\text{tail}}$ if empty), and select:
  $$E^* = \arg\max_{E \in \mathcal{E}_{\text{safe}}(t)} \left[ w_d \bar{Q}_d(E) + w_b (1 - H_b(t))\bar{Q}_b(E) + w_n Q_n(E, H_t) + w_c Q_c(E, W_t) \right]$$
  where $H_b(t) \in [0, 1]$ is normalized playstyle posterior entropy (automatically down-weighting $Q_b$ when playstyle is uncertain without hand-tuned boosts!).

### 5. Inputs and Outputs
- **Inputs:** Belief state $(p_{t-1}(\theta_c), \boldsymbol{\alpha}_{t-1}, \text{Beta}_{\text{res}})$, $W_t$, $H_t$, learned forward model $\hat{D}$.
- **Outputs:** Selected $E^*$, updated posteriors, predictive difficulty distribution, tail-risk probability, and diagnostic trace.

### 6. State Variables
- $p_t \in \Delta^{M-1}$ (skill posterior over $M=21$ grid points), $\boldsymbol{\alpha}_t \in \mathbb{R}_{>0}^3$ (Dirichlet counts for off/def/eva), $(\alpha_{\text{res},t}, \beta_{\text{res},t})$ (Beta posterior for resource conservation), and encounter history $H_t$.

### 7. Update Mechanism
Exact Bayes-rule grid update using $\hat{D}$ + Bayes-factor shift mixing $h_c(t)$; independent Dirichlet-Multinomial Bayes-factor shift mixing $h_b(t)$.

### 8. Decision-Making Mechanism
Two-stage: (1) Hard constraint filter $\mathcal{E}_{\text{valid}}(W_t)$ + probabilistic tail-risk safe filter $\mathcal{E}_{\text{safe}}(t)$; (2) Posterior-integrated multi-objective maximization over $\mathcal{E}_{\text{safe}}(t)$.

### 9. Computational Complexity
- Update: $M=21$ batch RF evaluations ($\approx 0.3\,\text{ms}$).
- Generation: $|\mathcal{E}_{\text{valid}}| \times M_{\text{eff}}$ batch RF evaluations (with active-support pruning $p_t(g_m) > 10^{-3}$, typically $7\text{–}15$ points $\times \le 57$ candidates $\le 855$ rows $\approx 2.0\text{–}3.5\,\text{ms}$). Total $O(|\mathcal{E}_{\text{valid}}| M + |\mathcal{E}_{\text{valid}}| |H_K|)$.

### 10. Convergence & Stability Considerations
- Under stationary $\theta_c^*$ with identifiable $\hat{D}$, Bayesian posterior consistency concentrates $p_t$ around $\theta_c^*$ as $O(1/\sqrt{t})$ (bounded below by small hazard floor $h_0$ to maintain tracking agility).
- Under abrupt shift, $B_t \gg 1$ raises $h_c(t) \to 1$, cleanly resetting mass to $p_0$ without oscillatory overshoot.

### 11. Potential Failure Modes
- **Model Misspecification:** If $\hat{D}$ is biased for an out-of-distribution archetype, likelihood inversion biases $\theta_c$. (Mitigated by adding $\sigma_{\hat{D}}^2$ to observation variance $\sigma_{\text{obs}}^2$ and setting a likelihood temperature floor.)
- **Over-Sensitive Shift Reset:** Single noisy outlier encounter could trigger $h_c(t) \uparrow$. (Mitigated by small prior shift hazard $h_0 \approx 0.03$ and Student-$t$ / Huberized robust likelihood.)

### 12. Expected Advantages
Fixes easy-win inflation, eliminates magic-constant shrinkage/weight heuristics, decouples skill vs playstyle shifts, propagates uncertainty end-to-end through $\hat{D}$, and keeps $<5\,\text{ms}$ latency.

### 13. Disadvantages
Depends on availability of a calibrated forward model $\hat{D}$; 1D skill grid assumes combat effectiveness is dominated by one latent scalar skill axis $\theta_c$.

### 14. Strongest Competing Existing Methods
- `FBCA` (González-Duque et al. 2021)
- `dLinUCB` (Wu et al. 2018) / `D-LinUCB` (Russac et al. 2019)
- `TrueSkill`-style Bayesian DDA + Fixed-Weight MOO / NSGA-II

### 15. Experiments Required to Validate Novelty
Compare BRS-EC against CC-MOR, FBCA, dLinUCB, D-LinUCB, TrueSkill+MOO, and Fixed-Weight MOO on: (a) true difficulty mismatch on low/mid/high-skill archetypes, (b) abrupt playstyle-only vs skill-and-playstyle shifts, (c) posterior calibration (95% credible coverage), and (d) tail-risk safety violations.

---

## Candidate 2 (Direction B — Predictive Encounter Composition Optimization): Short-Horizon Belief-Space Lookahead Pacing (**BSL-MDP**)

### 1. Research Problem
Myopic single-encounter optimization ignores how the *sequence* of encounters shapes future player fatigue, skill learning, and dramatic pacing arcs (tension–release cycles).

### 2. Why Existing Methods Are Insufficient
Single-step bandits, CC-MOR, and FBCA optimize only immediate encounter utility $U(E_t)$ without considering multi-encounter pacing trajectories or how encounter $E_t$ alters belief state $b_{t+1}$ for encounter $E_{t+1}$.

### 3. Central Algorithmic Idea
Formulate encounter selection as a **finite-horizon Belief-State MDP (BAMDP)** of lookahead depth $H_{\text{plan}} = 2$ (or $3$). At step $t$, simulate candidate $E_t$ across sampled latent outcomes $y_t \sim p(\cdot \mid E_t, b_t)$, compute the updated belief $b_{t+1}$, and evaluate a **multi-step objective** combining cumulative difficulty suitability, pacing variance (tension–release target curve), and future belief uncertainty reduction.

### 4. Mathematical Formulation
$$V_t(b_t, H_t) = \max_{E_t \in \mathcal{E}_{\text{valid}}} \left[ U(E_t, b_t, H_t) + \gamma \sum_{j=1}^{S} w_j \max_{E_{t+1} \in \mathcal{E}_{\text{valid}}} U(E_{t+1}, \tau(b_t, E_t, y_t^{(j)}), H_t \cup \{E_t\}) \right]$$
where $\tau(\cdot)$ is a Bayesian belief update operator and $y_t^{(j)}$ are Gauss–Hermite quadrature outcomes.

### 5. Inputs and Outputs
Inputs: Belief $b_t$, $W_t$, $H_t$, lookahead horizon $H_{\text{plan}}$, quadrature size $S$. Output: First-step optimal composition $E_t^*$ and 2-step expected value trace.

### 6. State Variables
Belief state $b_t$, pacing intensity state $I_t$ (sliding tension tracker), encounter history $H_t$.

### 7. Update Mechanism
Bayesian update of $b_t$ plus exponential pacing tracker $I_t = \rho_I I_{t-1} + y_t^{\text{diff}}$.

### 8. Decision-Making Mechanism
2-ply expectimax tree search with quadrature outcome branching.

### 9. Computational Complexity
$O(|\mathcal{E}_{\text{valid}}|^2 \cdot S \cdot M)$ per encounter. For $|\mathcal{E}_{\text{valid}}| = 57$, $S = 3$, $M = 11$: $57^2 \times 3 \times 11 \approx 107{,}000$ evaluations—requiring pruning to top-$K$ candidates ($K=10$: $10 \times 57 \times 3 = 1{,}710$ evals, $\approx 8\text{–}20\,\text{ms}$).

### 10. Convergence & Stability Considerations
Bellman optimality holds over the finite-horizon BAMDP approximation given an accurate transition model; however, pruning top-$K$ breaks exactness, and error in the simulated player-fatigue/learning transition model compounds across horizons.

### 11. Potential Failure Modes
- **Speculative Transition Model:** Synthetic player fatigue/learning dynamics cannot be verified without longitudinal human data; optimizing against an invented transition model risks circular validation.
- **Latency Spikes:** Scales quadratically with candidate pool size $|\mathcal{E}_{\text{valid}}|$ if archetype library grows.

### 12. Expected Advantages
Principled multi-step pacing arcs and explicit value-of-information naturally emerge from lookahead Bellman backups.

### 13. Disadvantages
High compute cost ($O(|\mathcal{E}|^2)$), brittle to player-drift transition assumptions, difficult to interpret for designers.

### 14. Strongest Competing Existing Methods
Left 4 Dead AI Director (Booth 2009), Xue et al. (2017) Engagement MDP, POMCP / BAMCP planning.

### 15. Experiments Required to Validate Novelty
Longitudinal multi-encounter pacing and fatigue/learning simulations comparing 2-step lookahead against myopic optimal control.

---

## Candidate 3 (Direction C — Information-Aware Encounter Generation): Safe Information-Directed Encounter Recomposition (**Safe-IDER**)

### 1. Research Problem
During cold start or post-shift uncertainty, passive encounters (e.g., trivial low-threat squads) provide weak diagnostic signal about player skill and tactical playstyle, delaying adaptation; yet aggressive exploration risks frustrating or overwhelming the player.

### 2. Why Existing Methods Are Insufficient
- **CC-MOR:** Never evaluates how informative a candidate $E$ is about uncertain player parameters.
- **LinUCB / FBCA:** Use additive UCB bonuses ($\mu + \alpha\sigma$) which reward *optimistic* difficulty uncertainty rather than *mutual information* over latent player parameters, and can recommend extreme encounters when variance is high.
- **Pure Active Learning:** Maximizes Fisher information / entropy reduction without enforcing difficulty safety, producing unfair encounters.

### 3. Central Algorithmic Idea
Adapt **Information-Directed Sampling (IDS)** (Russo & Van Roy 2018) to **Safe Constrained Encounter Selection** (inspired by SafeOpt, Sui et al. 2015):
1. Restrict candidates to a **probabilistic safe-difficulty set** $\mathcal{E}_{\text{safe}}(t)$ (guaranteeing no unfair difficulty spikes).
2. Among safe candidates, compute both the **posterior-expected suitability regret** $\Delta_t(E) = \max_{E' \in \mathcal{E}_{\text{safe}}} \bar{U}(E') - \bar{U}(E)$ and the **expected epistemic information gain** $I_t(E) = I(\theta_c; Y^{\text{diff}} \mid E, p_t)$ (how strongly candidate $E$ separates plausible skill hypotheses $g_m \in \mathcal{G}_c$ via $\text{Var}_{g_m \sim p_t}[\hat{D}(E, g_m)]$).
3. Select $E^*$ minimizing the **Information Ratio**:
   $$\Psi_t(E) = \frac{(\Delta_t(E) + \epsilon_\Delta)^2}{I_t(E) + \epsilon_I}$$

### 4. Mathematical Formulation
Using the same Bayesian skill grid $p_t(g_m)$ from Candidate 1:
- **Predictive Variance Across Skill Hypotheses (Mutual Information Proxy):**
  $$I_t(E) = \frac{1}{2} \log\!\left(1 + \frac{\text{Var}_{g_m \sim p_t}\!\left[\hat{D}(E, g_m, \hat{\mathbf{b}}_t, W_t)\right]}{\sigma_{\text{obs}}^2 + \bar{\sigma}_{\hat{D}}^2(E)}\right)$$
- **Suitability Gap:**
  $$\Delta_t(E) = U^*_t - \bar{U}_t(E), \quad \text{where } \bar{U}_t(E) = w_d \bar{Q}_d(E) + w_b (1-H_b)\bar{Q}_b(E) + w_n Q_n(E) + w_c Q_c(E)$$
- **Safe-IDS Criterion:**
  $$E^* = \arg\min_{E \in \mathcal{E}_{\text{safe}}(t)} \frac{(\Delta_t(E) + \epsilon_\Delta)^2}{I_t(E) + \epsilon_I}$$
When $p_t$ concentrates ($\text{Var}_{p_t}[\hat{D}] \to 0$), $I_t(E) \to 0$ uniformly and $E^*$ smoothly reduces to $\arg\max \bar{U}_t(E)$!

### 5. Inputs and Outputs
Same as Candidate 1, plus per-candidate mutual information $I_t(E)$ and information ratio $\Psi_t(E)$.

### 6. State Variables
Same Bayesian posteriors $(p_t(\theta_c), \boldsymbol{\alpha}_t, \text{Beta}_{\text{res}}, H_t)$.

### 7. Update Mechanism
Same exact grid Bayesian regime-switching update as Candidate 1.

### 8. Decision-Making Mechanism
Safe-set filtering $\mathcal{E}_{\text{safe}}(t)$ followed by minimizing Information Ratio $\Psi_t(E)$.

### 9. Computational Complexity
Same as Candidate 1: $O(|\mathcal{E}_{\text{valid}}| M + |\mathcal{E}_{\text{valid}}| |H_K|)$ ($\approx 2\text{–}4\,\text{ms}$), because $\text{Var}_{p_t}[\hat{D}(E, g_m)]$ uses the exact same batch RF predictions already computed for $\bar{Q}_d(E)$!

### 10. Convergence & Stability Considerations
- Inherits Bayesian IDS finite-time information-regret guarantees when $U$ is bounded and safe set is non-empty.
- **Subtlety:** Requires careful tuning of $\epsilon_\Delta$ and $\epsilon_I$ so that when $\Delta_t(E^*) = 0$ and multiple near-optimal safe candidates exist, the ratio does not pick a slightly suboptimal encounter purely for tiny extra variance once confidence is already high.

### 11. Potential Failure Modes
- **Weak Signal Separation Inside Tight Safe Sets:** In constrained regions (e.g., `village_outskirts` with only 9 valid candidates), all safe candidates may have nearly identical $\text{Var}_{p_t}[\hat{D}]$, yielding negligible gain over Candidate 1 while adding ratio-tuning sensitivity ($\epsilon_\Delta, \epsilon_I$).
- **Near-Zero Denominator Instability:** When $\Delta_t(E)$ is very small ($10^{-4}$), squaring $\Delta_t$ can cause tiny fluctuations in $I_t(E)$ to flip selection away from the highest-utility safe encounter.

### 12. Expected Advantages
Directly accelerates cold-start skill identification without unfair difficulty spikes; strong theoretical pedigree (Russo & Van Roy 2018 + Sui et al. 2015).

### 13. Disadvantages
More sensitive to $(\epsilon_\Delta, \epsilon_I)$ tuning than Candidate 1; may sacrifice immediate $Q_b/Q_n$ utility for marginal information gain if not carefully damped.

### 14. Strongest Competing Existing Methods
Russo & Van Roy (2018) IDS, Sui et al. (2015) SafeOpt, González-Duque et al. (2021) FBCA.

### 15. Experiments Required to Validate Novelty
Cold-start convergence speed (steps to $\text{MAE} < 0.08$), cumulative regret, and safety-violation comparison against Candidate 1, FBCA, and UCB.

---

## Phase 5 — Multi-Criteria Selection & Comparative Assessment

| Criterion (1–5, 5 = Best) | CC-MOR (Draft 1) | Cand. 1: **BRS-EC** | Cand. 2: **BSL-MDP** | Cand. 3: **Safe-IDER** |
|---|---|---|---|---|
| **Originality** (distinct from prior work) | 1.5 | **4.5** | 3.5 | **4.5** |
| **Research Significance** (solves real failures) | 2.0 | **5.0** | 3.0 | 4.5 |
| **Mathematical Defensibility** | 1.5 | **5.0** | 4.0 | 4.0 |
| **Technical Feasibility** | 5.0 | **5.0** | 3.0 | 4.5 |
| **Computational Efficiency** (< 5 ms target) | 5.0 | **4.5** | 2.0 | 4.5 |
| **Compatibility with Open-World Games** | 4.0 | **5.0** | 3.5 | 4.5 |
| **Encounter Generation Improvement** | 2.0 | **5.0** | 3.5 | 4.5 |
| **Experimental Testability** | 3.0 | **5.0** | 2.5 | 4.5 |
| **Reproducibility** | 4.5 | **5.0** | 3.5 | 4.5 |
| **Conference Suitability (IEEE CoG / AIIDE)** | 2.0 | **5.0** | 3.5 | 4.5 |
| **Total Score (out of 50)** | **30.5** | **48.0** | **32.0** | **44.5** |

### Final Selection: **Candidate 1 — Bayesian Regime-Switching Forward-Inverse Encounter Control (BRS-EC)**

**Why BRS-EC is selected over Safe-IDER and BSL-MDP:**
1. **Fixes the Root Cause First:** Draft 1's empirical audit proved that CAPER's biggest flaw is *difficulty-blind skill inflation* and *heuristic shrinkage/coupling*, causing it to lose to Conventional DDA on true mismatch (`0.3421` vs `0.3079`). BRS-EC's **forward-inverse Bayesian likelihood inversion of $\hat{D}(E, \theta_c, \mathbf{b}, W)$** with **decoupled regime-switching** directly solves this root cause cleanly and parameter-sparsely.
2. **Simpler, More Stable Decision Rule:** Unlike Safe-IDER's ratio $\Delta^2 / I$ (which requires stabilizing $\epsilon_\Delta, \epsilon_I$ and can trade off utility even in late-session steady state), BRS-EC's **posterior-integrated expected suitability + tail-risk safe set** is smooth, interpretable, and requires zero ratio-damping hyperparameters. (Moreover, Safe-IDER's $I_t(E)$ can still be tested as an experimental *variant/comparison* in Experiment 6 to verify whether active information-ratio probing adds value over BRS-EC!)
3. **Real-Time Budget:** BRS-EC runs in a single batched RF call ($O(|\mathcal{E}_{\text{valid}}| M_{\text{eff}})$), avoiding BSL-MDP's quadratic $O(|\mathcal{E}_{\text{valid}}|^2)$ lookahead blowup and speculative fatigue transition assumptions.
