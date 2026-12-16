# Experimental Redesign: Fair, Non-Circular Validation of BRS-EC

This document specifies a scientifically rigorous experimental suite correcting all methodological flaws identified in Draft 1 (`DRAFT1_CRITICAL_REVIEW.md`), without reporting any unexecuted results.

---

## 1. Fair Comparison Rules & Simulator Integrity

### Equivalent Conditions Across All Methods
All compared algorithms receive:
- Identical `ArchetypeLibrary` (`scout`, `guard`, `elite`, `commander`) and `RegionRegistry` (4 regions).
- Identical hard constraint engine `CompositionConstraintEngine` (so contextual validity is held constant, except in Experiment 5's unconstrained probe).
- Identical ML forward difficulty surface $\hat{D}$ (trained on 36 separate sampled players via `GroupShuffleSplit` and **never** trained on test archetypes A–F or shift agents).
- Identical simulation seeds (`30` independent seeds $\times$ `8` archetypes $\times$ `30` encounters = `7,200` encounters per method; standardized across *both* main baselines and ablations!).

### Non-Circularity & Ground-Truth Distinction
We strictly separate four quantities in all logs and tables:
1. **Latent Ground Truth:** $\theta_c^*(t), \mathbf{b}^*(t)$, and true ideal difficulty $D_{\text{ideal}}(\theta_c^*, W_t) = \text{clip}_{[D_{\min}(G), D_{\max}(G)]}(0.22 + 0.63\,\theta_c^*)$ (defined independently of any algorithm's internal estimate!).
2. **Physical Combat Observations:** `actual_experienced_difficulty` $y_t^{\text{diff}}$, `hp_loss_frac`, `res_ratio`, `completed`, `combat_duration_sec`, `action_counts`.
3. **Model Predictions:** $\hat{D}$, $\hat{\theta}_c(t)$, $\sigma_c(t)$, $R_{\text{tail}}$.
4. **Synthetic Satisfaction Proxies:** Clearly labeled as *mechanistic engagement proxies* (e.g., Flow-Zone Rate $\mathbb{I}[|y_t^{\text{diff}} - D_{\text{ideal}}| \le 0.15]$ and Completion-Adjusted Strain), **never** claimed as human enjoyment, and **never** embedding CAPER's own `Qb` or `Qn` formulas inside an aggregate proxy!

### Simulator Bias Fixes (`outcome_model.py`)
1. **Fix Region-Ceiling Skew:** Calibrate archetype threat scaling or regional difficulty bounds so high-skill archetypes (`A`, `B`) can actually reach target difficulty (`0.65–0.75`) in mid/high regions rather than being capped at `~0.40`.
2. **Tactical Role-Interaction Dynamics (Independent of `Qb`):** Model physical combat interactions from game mechanics (e.g., shield guards reduce raw frontal DPS of pure-offensive players unless flanked/mitigated; scouts punish slow heavy weapons with dodge-window pressure) so *enemy composition* physically affects combat telemetry, rather than only aggregate HP/DPS.
3. **Simulator Assumption Sensitivity:** Run sensitivity checks varying `count_pressure` (`0.08`–`0.20`), `failure_bump`, and noise scale (`0.03`–`0.20`) to verify algorithmic rankings do not depend on a single simulator parameterization.

---

## 2. Benchmark Baselines & Proposed Methods (9 Methods)

| ID | Method | Description & Fairness Notes |
|---|---|---|
| **A** | **Fixed Predefined** | Static per-region composition (`DEFAULT_PRESETS`). |
| **B** | **Uniform Random Constrained** | Uniform draw from $\mathcal{E}_{\text{valid}}(W_t)$. |
| **C** | **Conventional Continuous DDA** | Upgraded fair scalar DDA: updates scalar target via continuous proportional-integral control on HP/resource strain (`y_diff`), not handicapped binary win-rate! |
| **D1** | **Feature-Shared LinUCB** | Contextual bandit using $(E, P, W)$ joint features (`20D`) so it generalizes across compositions (fixing Draft 1's handicapped disjoint arms). |
| **D2** | **Non-Stationary D-LinUCB / dLinUCB** | Russac et al. (2019) discounted LinUCB ($\gamma=0.90$) + Wu et al. (2018) residual reset—strongest non-stationary bandit baseline. |
| **E** | **Fixed-Weight MOO** | Evaluates $Q_d, Q_b, Q_n, Q_c$ with fixed weights $(0.45, 0.20, 0.20, 0.15)$ over uncalibrated EWMA estimates. |
| **F** | **FBCA (GP-Bayesian DDA)** | Adapted González-Duque et al. (2021): Gaussian Process over composition features + target acquisition function (stationary Bayesian competitor). |
| **G** | **Pareto Knee / NSGA-II Selection** | Exact non-dominated Pareto front over $(Q_d, Q_b, Q_n, Q_c)$ in $\mathcal{E}_{\text{valid}}$ with utopia-point knee selection (replaces arbitrary scalar weights). |
| **H** | **Original CC-MOR (`caper-v0.1.0`)** | Preserved verbatim from Draft 1 as a reproducible baseline. |
| **I** | **BRS-EC (Proposed)** | Full Bayesian Regime-Switching Forward-Inverse Encounter Control (with **Safe-IDER** tested as an extra variant in Exp 6). |

---

## 3. Nine Required Experiments

### Experiment 1 — Difficulty Suitability (Ground-Truth Calibrated)
- **Metrics:** True Difficulty Mismatch $|y_t^{\text{diff}} - D_{\text{ideal}}(\theta_c^*, W_t)|$ (primary!), Cold-Start True Mismatch (steps 0–3), Catastrophic Mismatch Rate $\mathbb{P}(|y_t^{\text{diff}} - D_{\text{ideal}}| > 0.25)$, Forward Prediction Error $|\hat{D} - y_t^{\text{diff}}|$, Flow-Zone Hit Rate ($|y_t^{\text{diff}} - D_{\text{ideal}}| \le 0.15$), stratified across Low (`0.25`), Mid (`0.55`), and High (`0.85`) skill archetypes.

### Experiment 2 — Encounter Diversity
- **Metrics:** Unique compositions per player, Consecutive Cosine & Jaccard Similarity, Shannon Archetype Entropy (bits), Exact Repeat Rate ($E_t = E_{t-1}$), 2-Cycle Repeat Rate ($E_t = E_{t-2}$), and Long-Term Diversity (50-step sessions).

### Experiment 3 — Behavioural Adaptation & Decoupling
- **Metrics:** Skill Estimation MAE $|\hat{\theta}_c(t) - \theta_c^*|$ (verifying zero easy-win inflation on Low-Skill `D`/`E`), Playstyle Estimation MAE $\|\hat{\mathbf{b}}_t - \mathbf{b}^*\|_1/5$, Independent Tactical Match (defined via simulator combat-interaction efficiency, not `Qb`), Playstyle-Only Shift Isolation (does $\hat{\theta}_c$ drift when $\mathbf{b}^*$ shifts abruptly while $\theta_c^*$ stays fixed?).

### Experiment 4 — Uncertainty Calibration & Non-Stationarity
- **Metrics:**
  - **95% Credible Interval Coverage** ($\mathbb{P}(\theta_c^* \in \text{CI}_{95}(\mathbf{p}_t))$ vs nominal `0.95`).
  - **Uncertainty–Error Rank Correlation** (Spearman $\rho$ between $\sigma_c(t)$ and $|\hat{\theta}_c(t) - \theta_c^*|$).
  - **Cold-Start Regret** (steps 0–4), **Noise Sensitivity** ($\sigma_{\text{noise}} \in \{0.04, 0.08, 0.16, 0.24\}$), **Abrupt Regime-Shift Recovery Time** (steps until $|\hat{\mathbf{b}}_t - \mathbf{b}^*| < 0.12$ after step 12 shift), and **Confidence Reset & Recovery Dynamics**.

### Experiment 5 — Contextual Validity
- Compare constrained generators vs an **Unconstrained Generator** probe: Regional violations (%), Faction violations (%), Size/Cap/Commander-alone violations (%), and Terrain-role ecological fit $Q_c$.

### Experiment 6 — Algorithmic Contribution Verification
- Isolate **each newly proposed mathematical mechanism** against closest established alternatives:
  1. Forward-Inverse Skill Filtering vs Difficulty-Blind EWMA vs TrueSkill-style binary win/loss update.
  2. Dual Bayes-Factor Regime-Switching vs Stationary Bayes ($h_0=0$) vs Fixed Discounting (D-LinUCB).
  3. Posterior-Propagated $\bar{Q}_d + \mathcal{E}_{\text{safe}}$ vs Plug-in Certainty Equivalence vs Safe-IDER Information Ratio.

### Experiment 7 — Controlled Ablation Study (Same 30 Seeds & 30 Encounters)
Remove each component independently under **identical** seed/horizon protocol (`2,400+` encounters/variant across 30 seeds? Wait: `30 * 8 * 30 = 7,200` encounters/variant!):
1. Full BRS-EC
2. w/o Forward-Inverse Likelihood (uses EWMA capability)
3. w/o Regime-Switching Hazard ($h_{0,c}=h_{0,b}=0$, stationary Bayes)
4. w/o Posterior Propagation & Safe Set ($\bar{Q}_d$ evaluated at plug-in mean $\hat{\theta}_c$, $\alpha_{\text{safe}}=1$)
5. w/o Playstyle Uncertainty Attenuation ($u_b \equiv 0$)
6. w/o Sequential Novelty ($w_n = 0$)

### Experiment 8 — Computational Performance
- Measure **uninstrumented** and `tracemalloc` performance over 500 generations across all 4 regions + synthetic expanded libraries (`K = 4, 8, 12` archetypes, `V` up to 500 candidates): Mean, Median, p95, p99, Worst-Case (max) latency (ms), and peak memory (KB).

### Experiment 9 — Sensitivity & Robustness
- Sweep: telemetry noise $\sigma \in [0.02, 0.25]$, sparse history ($N=3$), abrupt dual shifts (skill + playstyle), gradual linear drift, unseen extreme player profiles (e.g., high skill + zero defensive actions), expanded 8-archetype library, and tighter region constraints.

---

## 4. Statistical Methodology

- **Independent Experimental Unit:** One full random seed run (aggregating across the 8 archetypes within that seed so per-encounter autocorrelation within a player trajectory does not inflate sample size $N$).
- **Sample Size:** $N = 30$ independent seeds (`seed = 1000 + 137*i`), yielding $30 \times 8 \times 30 = 7{,}200$ encounters per method (and identical $7{,}200$ encounters per ablation!).
- **Point Estimates & Intervals:** Report Mean $\pm$ SD and **95% Bootstrap Confidence Intervals** (10,000 resamples over the 30 seed-level means).
- **Hypothesis Tests:** Two-sided **Paired Wilcoxon Signed-Rank Test** across the $N=30$ paired seed runs (minimum achievable $p \approx 1.86 \times 10^{-9}$).
- **Multiple-Comparison Control:** Apply **Holm–Bonferroni** step-down correction across all pairwise comparisons within each experiment table (targeting family-wise $\alpha = 0.05$).
- **Effect Sizes:** Report **Cliff's Delta** ($\delta$) or **Matched-Pairs Rank-Biserial Correlation** ($r_{\text{rb}}$) alongside $p$-values so practical magnitude is never obscured by sample count.
- **Reproducibility:** Pin all NumPy/Python/scikit-learn seeds, save full raw per-step CSVs (`experiments/results/raw_logs.parquet` or `.csv`) + seed-level summary JSONs, and provide a single deterministic verification script.
