# Sequential Encounter Planning Research Analysis

**Investigation Question (Section 9):** Should BRS-EC be strengthened with a mechanism that reasons over **sequences of future encounters**—explicitly balancing immediate safety and difficulty suitability against epistemic uncertainty resolution, playstyle transitions, and trajectory-level diversity—and how does such a mechanism compare against RL, POMDPs, MPC, and Bayesian Active Learning?

---

## 1. Why Myopic ($H=1$) Encounter Selection Fails in CAPER

Our diagnostic probes across `BRS-EC`, `Safe-IDER`, and `w/o History Novelty` revealed four structural pathologies directly caused by single-step ($H = 1$) greedy optimization:

1. **Identifiability Trapping (`low_easy` probe):**
   - When a low-skill player (`true_skill = 0.25`) plays easy starter encounters (`{'scout': 1}`, `village_outskirts`), observed strain clusters near `y_t ∈ [0.088, 0.113]`. Because any player above skill `0.40` also scores low strain there, BRS-EC stalls at `skill_mean ≈ 0.473`, `skill_std = 0.266` after 6 encounters.
   - A sequential controller recognizes that safely choosing an informative moderate-probe encounter at step $t$ sharply collapses step-$t+1$ posterior variance, yielding better matches across steps $t+1, \dots, t+k$.

2. **Myopic Diversity-vs-Flow Conflict (`0.1729` vs `0.1817`):**
   - Applying an immediate recency bonus (`w_n Q_n`) at every single step forces `BRS-EC` off the optimal flow encounter on step $t$, degrading difficulty mismatch (`0.1817` vs `0.1729`) without planning *when* repeating vs rotating compositions across a `3`–`5` encounter window maximizes both flow and variety.

3. **Cold-Start Exploration Blindness (`Safe-IDER` Null Result, $p = 0.458$):**
   - Adding a greedy mutual-information heuristic (`InfoRatio`) at step $t$ failed in `experiment_summary.json` (`0.1823` vs `0.1817`, Holm $p = 0.458$) because myopic BALD/InfoRatio scores do not weigh **the actual downstream suitability gain** $\mathbb{E}_{y_t}[V^*(b_{t+1})]$ of resolving uncertainty in the current regional pool. If a region only has `9` compositions (or if the player has already narrowed down the feasible optimum), epistemic entropy reduction has zero downstream control value!

4. **One-Step Regime Reset Blindness:**
   - Instantaneously mixing into a uniform reset (`h_c >= 0.03`) discards historical evidence immediately rather than maintaining multi-hypothesis state transitions that naturally amortize switching uncertainty over the next encounter.

---

## 2. Candidate Paradigms for Sequential Encounter Control

### 2.1 Full Model-Free / Offline Reinforcement Learning (DQN, PPO, CQL)
- **Mechanism:** Learn a value function $Q(b_t, E)$ or policy $\pi(E \mid b_t, W)$ over simulated trajectories.
- **Why Unsuitable Here:**
  1. **Zero-shot content catalog fragility:** Open-world games regularly patch enemy rosters, region rules, and loot/archetype affinities; a fixed action-space RL policy breaks whenever $\mathcal{E}_{\text{valid}}(W)$ changes, whereas structural belief-space planning generalizes zero-shot over any valid encounter catalog.
  2. **Safety & data-efficiency limits:** RL lacks analytical asymmetric overload constraints during cold start and risks overfitting to the exact synthetic simulator dynamics used to train it.

### 2.2 General POMDP Solvers (POMCP / DESPOT)
- **Mechanism:** Monte Carlo tree search in continuous belief space over horizon $H \ge 5$ with progressive widening.
- **Why Overkill / Latency-Bound:**
  - `BRS-EC` runs in `2.93–3.55 ms` on CPU over $|\mathcal{E}_{\text{valid}}| \in [9, 57]$ regional compositions. Full MCTS simulation rollouts over compositional combat ensembles (`1,000+` rollouts × `5` depth × `RF` calls) push latency into `80–250 ms+`, blowing game-frame budgets and introducing high Monte Carlo variance that blurs experimental attribution.

### 2.3 Classic Deterministic Model Predictive Control (MPC)
- **Mechanism:** Optimize open-loop action sequence $(E_t, E_{t+1}, \dots, E_{t+H-1})$ assuming point-estimate state $\hat{\theta}_t$.
- **Why Insufficient:** Open-loop point-estimate MPC treats $\hat{\theta}_t$ as fixed (`belief uncertainty stays constant`), failing completely to capture **closed-loop dual control**—the fact that choosing $E_t$ changes the *information state* $b_{t+1}$ available when picking $E_{t+1}$.

### 2.4 Proposed Novel Core Mechanism: Asymmetric-Safe Finite-Horizon Belief-Space Lookahead ($H=2$ Dual Control with Trajectory Submodularity)

We formalize a **closed-loop, non-myopic, dual-control lookahead** over the next **two encounters** ($H=2$, exact tractable Bayesian Bellman backup rather than heuristic exploration bonuses or heavy MCTS):

#### Mathematical Formulation
Given current calibrated multi-hypothesis belief state $b_t = \big(\{(w_{t,m}, p_{t,m})\}_{m=1}^K, \boldsymbol{\alpha}_t, \mathcal{H}_t\big)$ and region $W_t$:

1. **Asymmetric Safe Pruning (Stage 1):**
   Construct the asymmetric overload-safe candidate set:
   $$\mathcal{S}_t = \Big\{ E \in \mathcal{E}_{\text{valid}}(W_t) \;\Big|\; \mathbb{P}_{b_t, \text{RF}}\big(D(E, \theta, W_t) > D_{\text{ideal}}(\theta, W_t) + \delta_{\text{over}}\big) \le \alpha_{\text{over}} \Big\}$$
   If $\mathcal{S}_t = \emptyset$, take deterministic minimax-overload fallback candidates minimizing the upper predictive quantile, and explicitly emit `safety_fallback = True`.

2. **Top-$M_{\text{cand}}$ Pre-Screening & Submodular Trajectory History:**
   Score $\mathcal{S}_t$ with cheap zero-horizon utility (flow match + style affinity) and retain the top $M_{\text{cand}} \le 8$ candidates (ensuring runtime boundedness even in large catalogs like `rocky_mountains`, $|\mathcal{E}_{\text{valid}}|=57$). Represent encounter history over the recent sliding window of length $L$ as a coverage vector $\mathbf{c}_t \in \mathbb{R}^{|\mathcal{A}|}$ over enemy archetypes $\mathcal{A}$, scoring **submodular archetype diversity gain** rather than binary step-by-step Jaccard penalties:
   $$G_{\text{div}}(E \mid \mathcal{H}_t) = \sum_{a \in \mathcal{A}} \left[ \phi\big(c_{t,a} + n_{E,a}\big) - \phi\big(c_{t,a}\big) \right], \quad \phi(x) = \sqrt{x} \text{ or } \log(1 + \kappa x)$$
   Concave coverage $\phi$ naturally avoids repeating the *same* archetype monotonically while placing **near-zero penalty** on reusing archetypes that haven't saturated the sliding window—directly resolving the `0.1729` vs `0.1817` difficulty-diversity collision!

3. **Closed-Loop Posterior-Predictive Dual Bellman Backup ($H=2$):**
   For each pre-screened safe candidate $E_t \in \mathcal{C}_t$ ($|\mathcal{C}_t| \le M_{\text{cand}}$), approximate expected next-step observation distribution $p(y_t \mid E_t, b_t)$ via $S$-point **Gauss-Hermite quadrature** ($S = 3$ or $5$ quadrature nodes $\{y_t^{(s)}, \omega^{(s)}\}_{s=1}^S$ matching posterior-predictive mean and calibrated variance):
   - For each simulated outcome $y_t^{(s)}$, compute the **hypothetical posterior update** $b_{t+1}^{(s)} = \mathcal{U}(b_t, E_t, y_t^{(s)})$ across the $K$ BOCPD run-length hypotheses (`O(K · G)` vectorized ops).
   - Evaluate the **exact safe continuation value** $V_1(b_{t+1}^{(s)}, \mathcal{H}_t \cup \{E_t\}, W_{t+1})$ under the projected region (default $W_{t+1} = W_t$, or weighted over adjacent transitions if known):
     $$V_1(b', \mathcal{H}', W') = \max_{E' \in \mathcal{S}(b', W')} \mathbb{E}_{b'}\Big[ u_{\text{flow}}(E', \theta, W') + \lambda_b u_{\text{style}}(E', \boldsymbol{\theta}_b) + \lambda_{\text{div}} G_{\text{div}}(E' \mid \mathcal{H}') \Big]$$
   - Select the encounter maximizing two-step discounted expected value:
     $$E_t^* = \arg\max_{E_t \in \mathcal{C}_t} \left\{ R_0(E_t \mid b_t, \mathcal{H}_t, W_t) + \gamma \sum_{s=1}^S \omega^{(s)} \, V_1\big(b_{t+1}^{(s)}, \mathcal{H}_t \cup \{E_t\}, W_t\big) \right\}$$

---

## 3. Why This $H=2$ Dual-Control Mechanism Is Mathematically Distinct from Existing Methods

| Dimension | Greedy `InfoRatio` / BALD | SafeOpt | POMCP / RL | Proposed $H=2$ Safe Belief Lookahead |
| :--- | :--- | :--- | :--- | :--- |
| **Why Explore?** | Heuristic entropy bonus regardless of task payoff (`p_holm=0.458` failure) | Expands RKHS safe boundaries unconditionally | Black-box rollout / learned policy | **Endogenous Task-Value of Information (VoI):** explores *only* when reducing $\text{Var}(b_{t+1})$ materially raises step $t+1$'s expected flow + safety score |
| **Diversity Handling** | Additive penalty at step $t$ | None | Needs custom reward shaping | **Submodular Concave Coverage over Horizon $H=2$:** pairs encounters $(E_t, E_{t+1})$ cleanly rather than fighting flow every turn |
| **Safety Integration** | Pointwise penalty | Symmetric GP LCB/UCB bound | Soft penalty / hard shield | **Nested Asymmetric Chance Constraints:** enforces overload safety at both step $t$ AND simulated step $t+1$ before computing continuation value |
| **Generalization to New Content** | Yes | Needs GP kernel refit | Fails if catalog changes | **Zero-shot** across arbitrary region subsets $\mathcal{E}_{\text{valid}}(W)$ |
| **Exact CPU Complexity** | $O(\|\mathcal{E}\| G)$ | $O(\|\mathcal{E}\|^3)$ GP | $O(N_{\text{sim}} H \|\mathcal{E}\|)$ (>100 ms) | $O\big(M_{\text{cand}} S K G + M_{\text{cand}} S \|\mathcal{S}\|\big)$ via pre-cached RF matrix (~`4–6 ms` on CPU) |

### Key Analytical Property: Zero Waste During Saturation
When posterior uncertainty $\sigma(\theta_c)$ is already small (late episode) OR when a region has no informative variation (`village_outskirts` low-contrast ceiling), every quadrature branch $y_t^{(s)}$ produces near-identical $b_{t+1}^{(s)}$, so $\sum_s \omega^{(s)} V_1(b_{t+1}^{(s)})$ equals a pure trajectory-diversity lookahead—automatically collapsing exploration to **zero** without hand-tuned decay schedules (`beta(t)`)! Conversely, during cold-start or post-changepoint regime resets (`sigma` large), an encounter $E_t$ with strong **discriminative skill slope** $|\partial \hat{D}/\partial \theta_c|$ splits the quadrature posteriors $b_{t+1}^{(s)}$ cleanly, unlocking higher feasible step-$t+1$ flow scores and overriding `low_easy` ambiguity traps safely.

---

## 4. Concrete Computational Complexity Check

Notice that $\hat{D}(E, \theta_k, W)$ and $\hat{\sigma}_{\text{RF}}(E, \theta_k, W)$ across all valid candidates $E \in \mathcal{E}_{\text{valid}}(W)$ (`<= 57` compositions) and grid points $\theta_k$ (`G = 101`, or `G = 51`) **do not depend on $b_t$**. They can be **precomputed once per region** (or even offline at startup for all `92` region-composition pairs across `G` skill grid points: $92 \times 51 = 4,692$ rows, taking `~1.2 ms` total at startup!).

Once that static lookup table $\mathbf{D}_W \in \mathbb{R}^{|\mathcal{E}_W| \times G}$ is cached in memory:
- Updating a `K=4` BOCPD hypothesis belief at step $t$: $4 \times 51 = 204$ multiplies (`< 0.02 ms`).
- Running $M_{\text{cand}} = 6$ candidates × $S = 3$ quadrature nodes = `18` lightweight vectorized belief updates (`18 * 204` ops) + `18` vectorized matrix dot products $\mathbf{D}_W \mathbf{p}_{t+1}^{(s)}$ (`18 * 57 * 51` ops): **~50,000 floating-point operations (`< 0.5 ms` in NumPy!)**.

Thus, **caching the region-grid RF evaluation converts runtime from `3.5 ms` down toward `< 1.0 ms` even with $H=2$ closed-loop belief lookahead**, whereas current `BRS-EC` spends `3.5 ms` re-calling `RandomForestRegressor.predict()` synchronously inside `select_encounter()`.
