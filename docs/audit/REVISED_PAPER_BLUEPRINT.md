# Revised Research Paper Blueprint (Target: IEEE CoG / AAAI AIIDE / IEEE ToG)

---

## Proposed Revised Title
**BRS-EC: Bayesian Regime-Switching Forward-Inverse Control for Dynamic Open-World Combat Encounter Recomposition**

*(Alternative subtitle preserving CAPER platform identity: **CAPER: Bayesian Regime-Switching Forward-Inverse Control for Dynamic Open-World Combat Encounter Recomposition**)*

---

## Research Questions (RQs)

- **RQ1 (Skill Inference Accuracy):** Can forward-inverse Bayesian filtering over a learned multi-feature encounter difficulty surface eliminate the easy-win skill inflation observed in heuristic capability estimators across heterogeneous skill tiers?
- **RQ2 (Decoupled Non-Stationarity):** Can independent Bayes-factor regime-switching filters over latent skill and action-share playstyles rapidly adapt to abrupt mid-session tactic shifts without corrupting calibrated skill beliefs?
- **RQ3 (Posterior-Propagated Safe Selection):** Does propagating player-state posterior distributions through the difficulty model to enforce probabilistic tail-risk safety sets improve ground-truth difficulty alignment and safety over certainty-equivalent plug-in shrinkage (CC-MOR), stationary Bayesian adaptation (FBCA), and non-stationary contextual bandits (D-LinUCB)?
- **RQ4 (Multi-Objective & Runtime Feasibility):** Can posterior-safe multi-objective selection maintain sequential compositional diversity and zero contextual invariant violations within a sub-5 ms real-time budget?

---

## Research Hypotheses (Testable & Non-Circular)

- **H1 (Difficulty-Normalized Inference):** Forward-inverse Bayesian skill filtering achieves significantly lower skill estimation MAE and ground-truth difficulty mismatch (`|actual_diff - true_ideal|`) on low- and high-skill archetypes than difficulty-blind EWMA/CC-MOR and scalar DDA.
- **H2 (Decoupled Shift Resilience):** Under an abrupt playstyle shift with fixed skill, decoupled Dirichlet-Multinomial Bayes-factor switching recovers playstyle accuracy within $\le 3$ encounters while keeping skill drift significantly lower than coupled confidence estimators (CC-MOR) and discounted bandits (D-LinUCB).
- **H3 (Posterior Calibration & Tail-Risk Safety):** Posterior-propagated safe-set selection achieves calibrated 95% credible coverage ($\approx 90\text{–}95\%$) and significantly reduces catastrophic difficulty mismatch events ($|y_t^{\text{diff}} - D_{\text{ideal}}| > 0.25$) compared to uncalibrated MOO, FBCA, and CC-MOR.
- **H4 (Sequential Diversity without Difficulty Degradation):** Smooth exponential MMR novelty reduces consecutive similarity and composition repetition compared to Conventional DDA and no-novelty ablations without increasing ground-truth difficulty mismatch.
- **H5 (Zero-Violation Feasibility & Sub-5 ms Latency):** Declarative/structural constraint filtering guarantees 0% contextual violations while batched posterior evaluation executes in $< 5\,\text{ms}$ mean latency on standard CPU hardware.

---

## Specific Contributions (4 Concrete Contributions)

1. **Forward-Inverse Bayesian Skill Grid Filter (`BRS-EC` Inference):** A closed-loop skill estimator that inverts a learned ensemble difficulty model $\hat{D}(E, \theta_c, \mathbf{b}, W)$ via Student-$t$ likelihoods, preventing easy-win skill inflation and propagating model uncertainty $\sigma_{\hat{D}}$.
2. **Decoupled Dual-Filter Regime Switching:** Independent 1-step predictive Bayes-factor hazard switches for combat skill (grid posterior) and non-exclusive playstyle (Dirichlet-Multinomial + Beta posteriors), isolating weapon/tactic shifts from skill calibration.
3. **Posterior-Propagated Probabilistic Safe-Region Selection:** Analytical integration of expected suitability $\bar{Q}_d(E)$ and catastrophic tail-risk $R_{\text{tail}}(E)$ over the active posterior support, replacing heuristic shrinkage and ad-hoc weight formulas with calibrated risk gates.
4. **Open-Source Closed-Loop Benchmark & Engine Integration:** A reproducible 9-baseline, 30-seed non-circular experimental suite (with Holm-Bonferroni & Cliff's $\delta$ statistics) integrated into a live Unity `6000.7.0f1` + FastAPI/SQLite + React stack.

---

## Novelty Statement

> Unlike prior Dynamic Difficulty Adjustment and Experience-Driven PCG methods that rely either on difficulty-blind telemetry heuristics (scalar DDA, CC-MOR), stationary Gaussian Process models over precomputed level archives (FBCA), or unstructured bandit arms (LinUCB, D-LinUCB), **BRS-EC** unifies **(i)** Bayesian likelihood-inversion of a learned combinatorial encounter difficulty model under **independent skill and playstyle regime-switching dynamics**, with **(ii)** **posterior-propagated probabilistic safety gating** over hard-constrained open-world enemy compositions.

---

## Revised 16-Section Paper Structure

1. **Abstract** (~200 words: problem, BRS-EC mechanism, key theoretical/empirical findings, latency, open-source system).
2. **Introduction** (Open-world ambient encounters, pitfalls of scalar DDA & heuristic adaptive weights, RQs & 4 contributions).
3. **Related Work** (DDA & AI Directors; ED-PCG/SBPCG/Constrained PCG/QD; Combat Encounter Generation [Kozma et al. 2021]; Bayesian Adaptation [TrueSkill, FBCA, SafeOpt]; Non-Stationary Bandits [dLinUCB, D-LinUCB]; Sequential Diversity & MOO).
4. **Research Gap and Hypotheses** (Evidence-backed gap synthesis, formal H1–H5).
5. **Problem Formulation** (State spaces $\mathcal{E}_{\text{valid}}(W)$, latent $\theta_c, \boldsymbol{\pi}_b$, ground-truth vs observed quantities, safety & diversity criteria).
6. **Proposed Algorithm: BRS-EC** (Architecture overview, Forward-Inverse Skill Grid Filter, Independent Playstyle Dirichlet-Multinomial Filter, Posterior-Propagated $\bar{Q}_d$ & $\mathcal{E}_{\text{safe}}$, Smooth Sequential Novelty, Pseudocode).
7. **Mathematical Analysis** (Complexity $O(V M_a)$, posterior contraction under stationary skill, Bayes-factor reset dynamics under shifts, edge-case bounds).
8. **System Architecture** (Decoupled FastAPI/SQLite + Modules C/D + BRS-EC + Unity 6.7 + React dashboard).
9. **Implementation** (Python/Cython batching, Unity 6.7 scene/NavMesh/HTTP integration, honest distinction of server inference time vs HTTP RTT).
10. **Experimental Methodology** (Non-circular combat simulator with role-synergy physics, 9 baselines including CC-MOR/FBCA/D-LinUCB/NSGA-II, 30 seeds $\times$ 8 archetypes $\times$ 30 encounters, Holm-Bonferroni & Cliff's $\delta$).
11. **Results** (Experiments 1–6 mapped cleanly to H1–H5; zero fabricated claims—filled strictly after re-running experiments).
12. **Ablation and Sensitivity Analysis** (Experiments 7–9: component ablations, calibration coverage, noise/ceiling/simulator sensitivity, scaling to $K=8, 12$ archetypes).
13. **Discussion** (Multi-objective Pareto trade-offs, when BRS-EC vs FBCA/D-LinUCB excels, lessons from CC-MOR failure modes).
14. **Limitations** (Synthetic simulator assumptions, 1D scalar skill abstraction, need for counterbalanced $N \ge 30$ human user study).
15. **Conclusion** (Summary of validated algorithmic advance and future human-study extension).
16. **References** (25–30 verified peer-reviewed citations across IEEE/ACM/PMLR/Springer).

---

## Experiment-to-Hypothesis Mapping

| Hypothesis | Primary Experiments | Key Metrics & Statistical Criterion |
|---|---|---|
| **H1 (Difficulty-Normalized Inference)** | Exp 1, Exp 3, Exp 6 | True Difficulty Mismatch, Low/High-Skill MAE, Flow-Zone Hit Rate vs EWMA/CC-MOR/DDA (Wilcoxon + Holm, Cliff's $\delta$) |
| **H2 (Decoupled Shift Resilience)** | Exp 3, Exp 4, Exp 6 | Post-shift Playstyle Recovery Steps, Skill-Drift Isolation vs CC-MOR/D-LinUCB/Stationary Bayes |
| **H3 (Posterior Calibration & Safety)** | Exp 1, Exp 4, Exp 7 | 95% Credible Coverage, Uncertainty–Error Spearman $\rho$, Catastrophic Mismatch Rate ($>0.25$) vs FBCA/Fixed-MOO/CC-MOR |
| **H4 (Sequential Diversity)** | Exp 2, Exp 7 | Consecutive Similarity, Unique/Player, Repeat/2-Cycle Rate vs DDA & w/o Novelty ablation |
| **H5 (Feasibility & Latency)** | Exp 5, Exp 8 | 0% Hard Violations vs Unconstrained probe; Mean/p95/max Latency $< 5\,\text{ms}$ |
