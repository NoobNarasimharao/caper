# Stage 2: Independent Mathematical & Novelty Verification of BH-BRS

**Algorithm Verified:** `BH-BRS` (`caper-bhbrs-v0.3.0`, [bh_brs.py](file:///E:/CAPER/algorithm/v3/bh_brs.py), [belief_v3.py](file:///E:/CAPER/algorithm/v3/belief_v3.py), [selector_v3.py](file:///E:/CAPER/algorithm/v3/selector_v3.py), [difficulty_model_v3.py](file:///E:/CAPER/algorithm/v3/difficulty_model_v3.py))  
**Status:** Verified mathematically and structurally before Phase 4 human-study integration.

---

## 1. End-to-End Mechanism Audit

`BH-BRS` integrates five coupled mathematical modules operating strictly on observable telemetry (zero oracle `true_skill` access at training or inference time):

1. **Cross-Fitted Non-Oracle EM-IRT Forward Model (`CalibratedDifficultyModelV3`)**  
   - **Verified training metrics** ([em_irt_metrics_v3.json](file:///E:/CAPER/models/difficulty_model_v3/em_irt_metrics_v3.json)): out-of-sample test `MAE = 0.0467`, `RMSE = 0.0699`, `R^2 = 0.9306`, residual conformal/scale calibration factor `rf_scale = 1.36`, observation noise `obs_noise_sigma = 0.035`, latent skill correlation on held-out test audit `r = 0.9117`.
   - **Confound separation:** Forward difficulty $\hat{\mu}(E, \theta, \mathbf{b}, W)$ takes structural encounter features, latent skill $\theta \in [0,1]$, running behavioral profile $\mathbf{b}$, and terrain/world context $W$. A low-skill player struggling on an easy encounter vs. a high-skill player crushing a hard encounter produce distinct likelihood curves over $\theta \in \text{grid}_c$ because likelihood is evaluated conditioned on $E$'s predicted curve $\hat{\mu}(E, \theta)$ rather than equating raw win/loss to high/low skill.

2. **K-BOCPD Discrete Grid Skill & Playstyle Filtering (`BeliefStateV3`)**  
   - Uses a discrete hypothesis beam of top-$K$ run-length posteriors $h = (r, \log w_r, p_r(\theta))$ with hazard rate $h_0$ (`skill_hazard`), tridiagonal local random-walk drift (`_apply_local_tridiagonal_drift`), and log-sum-exp stabilization (`_logsumexp_1d`).
   - **Identifiability & non-double-counting check:** Verified in [belief_v3.py](file:///E:/CAPER/algorithm/v3/belief_v3.py) that each encounter outcome `y_diff = extract_observed_difficulty(telemetry)` triggers exactly **one** Bayesian update after encounter completion, separated temporally from candidate selection (`generate_encounter` reads read-only posterior). Playstyle $\mathbf{b}$ updates on an independent 3-D discrete hypothesis beam without contaminating the 1-D skill likelihood factor.

3. **Calibrated Predictive Variance & Asymmetric Overload Chance Constraint (`_vectorized_qd_and_overload`)**  
   - Predictive total standard deviation combines out-of-bag/RF inter-tree scale-calibrated epistemic model spread (`rf_std_mat`) and latent skill posterior spread via Bayesian marginalization across $\text{grid}_c$:
     $$R_{\text{over}}(E) = \sum_{c \in \text{grid}_c} p_t(\theta = c)\,\left[1 - \Phi\!\left(\frac{D_{\text{target}}(c, W) + \delta_{\text{over}} - \hat{\mu}(E, c, \mathbf{b}_t, W)}{\hat{\sigma}_{\text{tot}}(E, c, \mathbf{b}_t, W)}\right)\right].$$
   - Computed via `scipy.special.ndtr` over the discretized posterior grid.
   - **Constraint check:** Safe feasible set $\mathcal{S}(\mathbf{p}_t) = \{E \in \mathcal{E}(W) : R_{\text{over}}(E) \le \alpha_{\text{over}}\}$ with explicit `safety_fallback_triggered` flag recorded whenever $\mathcal{S}(\mathbf{p}_t) = \emptyset$; fallbacks are never relabeled as constraint-satisfying.
   - **Limitation identified (addressed in Stage 4):** When `ml_model_v3=None` (completely unseen archetype catalog), the fallback heuristic prior fixed `tot_std = 0.085` in v0.3.0, yielding `10.83%` overload violations and `66.17%` CI95 coverage in Exp F's unseen 6-archetype test. Requires calibrated unseen-content uncertainty handling (`OodCalibrationWrapper`).

4. **Submodular Window Coverage Diversity**  
   - Replaces uncalibrated greedy novelty bonuses with concave square-root marginal gain over decaying recent encounter history:
     $$Q_n(E \mid H_t) = \frac{\sum_a \left(\sqrt{h_{t,a} + c_{E,a}} - \sqrt{h_{t,a}}\right)}{\sum_a \sqrt{c_{E,a}}},$$
     capturing diminishing returns across repeated archetypes while normalizing cleanly into $[0,1]$.

5. **Two-Step Closed-Loop Blackwell Value-of-Information (`VoI(E)`) Lookahead ($H=2$)**  
   - Exact mathematical form implemented in [selector_v3.py](file:///E:/CAPER/algorithm/v3/selector_v3.py) and replicated in [adaptive_bh_brs.py](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py):
     $$\text{VoI}(E) = \max\!\left(0,\; \sum_{s=1}^3 \omega_s V_1\!\left(\mathbf{p}_{t+1}^{(s)}(E, y^{(s)}) \;\middle|\; H_{t+1}\right) - V_1(\mathbf{p}_t \mid H_{t+1})\right),$$
     using 3-point Gauss-Hermite nodes $z_s \in \{-\sqrt{3}, 0, \sqrt{3}\}$ with weights $\omega = (\tfrac{1}{6}, \tfrac{2}{3}, \tfrac{1}{6})$ at implied outcome $y^{(s)} = \text{clip}(\mu_y(E) + z_s \sigma_y(E), 0.01, 0.99)$ where $\sigma_y^2(E) = \text{Var}_{\theta}[\hat{\mu}(E,\theta)] + \mathbb{E}_{\theta}[\hat{\sigma}_{\text{tot}}^2(E,\theta)]$.
   - **Oracle / Future Leakage Verification:** Verified zero future or simulator ground-truth access. Quadrature branches simulate hypothetical posterior updates via `belief.simulate_hypothetical_skill_posterior(...)` using ONLY prior belief $\mathbf{p}_t$, candidate table `pred_mat[i]`, `tot_std_mat[i]`, and decaying history $H_{t+1} = \gamma_{\text{hist}} H_t + \mathbf{c}_E$.
   - **Convexity / Non-Negativity Verification (`max(0, ...)`):** In pure unconstrained expected value maximization, Blackwell's theorem guarantees $\mathbb{E}[V_1(\mathbf{p}_{t+1})] \ge V_1(\mathbb{E}[\mathbf{p}_{t+1}]) = V_1(\mathbf{p}_t)$ by convexity of pointwise maxima over linear expectations. **Crucial mathematical nuance verified here:** Under belief-dependent chance constraints $\mathcal{S}(\mathbf{p}) = \{E : R_{\text{over}}(E; \mathbf{p}) \le \alpha_{\text{over}}\}$, the constrained value function $V_1(\mathbf{p}) = \max_{E \in \mathcal{S}(\mathbf{p})} U_1(E; \mathbf{p})$ is piecewise convex only on cells where $\mathcal{S}(\mathbf{p})$ is invariant, and can drop slightly near constraint boundaries if branch posteriors cross feasible sets. Clipping `pure_voi = max(0.0, expected_v1 - v1_prior)` ensures a non-negative exploratory VoI bonus without artificially penalizing constraint tightening, and must NOT be misrepresented as a global strict Blackwell monotonicity proof across chance-constrained boundaries.

---

## 2. Classification of Originality vs. Prior Art

| Literature Area | Key Verified References | Similarity to BH-BRS | Verified Distinction & Honest Classification |
|---|---|---|---|
| **Bayesian Experimental Design (BED) & Myopic VoI** | Rainforth, Foster, Ivanova & Smith (2024), *Statistical Science* 39(1):100–114; Chaloner & Verdinelli (1995) | Evaluates candidate actions by expected posterior utility gain over hypothetical outcome quadrature | Standard BED optimizes *pure parameter inference accuracy* (e.g., EIG / mutual information). `BH-BRS` computes **decision-theoretic Task-Specific VoI** weighted by gameplay utility $U_1$ and chance-constrained overload feasibility $\mathcal{S}(\mathbf{p}_{t+1})$, tightly coupling exploration to safe encounter enjoyment. |
| **Information-Directed Sampling (IDS)** | Russo & Van Roy (2018), *Journal of Machine Learning Research* 19(1):1–52 | Balances immediate regret against information ratio in sequential decision problems | Classic IDS minimizes squared regret divided by mutual information ($\Delta^2 / I$). `BH-BRS` avoids ratio division instabilities under discrete grid filtering and integrates K-BOCPD regime switching + submodular composition coverage + asymmetric chance constraints in a game-domain forward-inverse model. |
| **Dual Control & Belief-Space POMDP Planning** | Feldbaum (1960); Kaelbling, Littman & Cassandra (1998) | Explicitly models probing action value for shrinking future state uncertainty under $H=2$ closed-loop belief propagation | General belief-space POMDP planning is intractable on combinatorial squad pools. `BH-BRS` achieves sub-10 ms real-time execution via top-$M$ screening + vectorized `ndtr` overload evaluation + 3-point Gauss-Hermite branch rollouts. |
| **Adaptive / Bayesian PCG & Experience Management** | Fast Bayesian Content Adaptation (FBCA); Continuous DDA; Non-stationary Bandits (`D-LinUCB`) | Adapts game content to latent player state from combat telemetry | Matched empirical controls (`BRS-EC-Cal H=1` in Phase 3, sharing identical `EM-IRT`, `K-BOCPD`, overload constraints, and submodular diversity) confirm that adding $H=2$ closed-loop VoI produces the large **early cold-start player identification jump** (Starter-Zone Step-3 MAE drops from `0.1048` in H=1 to `0.0417` in H=2 across 30 seeds, alongside cold-start mismatch `0.2352 -> 0.2221`), whereas steady-state difficulty mismatch changes only modestly (`0.2030 -> 0.2012`). |

**Honest Classification Verdict:**  
`BH-BRS` is best positioned and defended at peer review not as a brand-new standalone branch of pure mathematical optimization, nor merely an arbitrary mashup of libraries, but as a **scientifically grounded, application-specific algorithmic formulation of chance-constrained, regime-switching dual control / Bayesian Value-of-Information lookahead tailored for non-stationary cold-start procedural encounter generation**. Its strongest experimentally isolated mechanism—validated cleanly against its matched $H=1$ control (`BRS-EC-Cal`)—is **rapid early-session player identification under severe starter-zone uncertainty** (`Step 3 MAE: 0.1048 -> 0.0417` in Phase 3), which directly motivates both Phase 4's computational gating (Stage 3 adaptive horizon) and human-playtest early-session hypotheses.

---

## 3. Complexity Analysis Verified Against Implementation

For candidate pool size $|\mathcal{E}(W)| = N$, skill grid size $G$ (default `41`), top-$M$ lookahead screen (`8`), and 3-point Gauss-Hermite quadrature:
- **H=1 Evaluation Cost:** $O(N \cdot G)$ vectorized matrix evaluation (once RF table cache hits on unchanged region/playstyle, RF cost amortizes; uncached RF cost is $O(N \cdot G \cdot T_{\text{trees}})$).
- **H=2 Marginal Lookahead Cost:** $O(M \cdot 3 \cdot N \cdot G)$ for $M$ screened candidates across 3 quadrature branches. Since $M=8, S=3$, H=2 evaluates $24$ future vectorized $(N \times G)$ updates per decision step—accounting for the $\sim 3.4\text{ ms}$ overhead observed between `H=1` and `H=2` in Phase 3 (`experiment_summary_v3.json`), which Adaptive Gating (Stage 3) targets whenever $\sigma_{\theta}$ has already converged.
