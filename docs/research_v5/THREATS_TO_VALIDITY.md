# Threats to Validity (CAPER Phase 5)

## 1. Internal Validity
- **Test-Seed Selection Bias in Historical `v4`:** Phase 4 narrowed three finalist horizon policies on held-out test seeds `1000..1029`. Phase 5 mitigates this by freezing `AdaptiveBhBrsConfig.frozen_v4()` prior to running 50 completely fresh seeds (`2000..2049`).
- **Configuration Drift Between Runtime & Benchmark:** Historical `run_v4_suite.py` evaluated `preserve_anchor=False` while `api/state.py` froze `preserve_anchor=True`. Phase 5 resolves this by implementing `simulate_hypothetical_skill_posterior` with `preserve_anchor` support and reporting both explicitly.
- **Residual Surrogate Coupling:** Playstyle estimation (`b_hat`) is updated cleanly via discounted Dirichlet-Multinomial filtering, but forward predictions plug in point estimate `b_hat` without integrating out playstyle posterior variance.

## 2. Construct Validity
- **Synthetic Strain & Satisfaction Proxies:** In the absence of completed IRB-approved human gameplay data, outcome difficulty, satisfaction proxy, and tactical engagement proxy remain deterministic/stochastic mathematical functions derived in simulation rather than human psychometric self-reports.
- **Terminology Accuracy:** The one-step lookahead objective `max(0, E[V_1(p_{t+1})] - V_1(p_t))` is an approximate bounded-horizon EVSI proxy rather than globally monotone Blackwell informativeness, because chance constraints induce non-convexity across feasibility boundaries. Similarly, diversity $S_{\text{div}}$ is a normalized concave-coverage marginal score rather than a static set function with $(1-1/e)$ offline approximation bounds.

## 3. External Validity
- **Simulator-to-Real Gap & Human Validation:** Synthetic player cohorts (Gaussian/Student-$t$ noise, scripted step jumps, linear/sigmoid alternative outcome models) cannot guarantee identical behavioral patterns, fatigue curves, or affective engagement in live human players.
- **Cohort Shape Sensitivity of EM-IRT:** Cross-fitted Random Forest EM-IRT relies on an orientation-breaking observable initialization (`strain_rank`) and uniform-spacing quantile anchoring; as verified in [`EM_IRT_IDENTIFIABILITY_REPORT.md`](file:///E:/CAPER/docs/research_v5/EM_IRT_IDENTIFIABILITY_REPORT.md), strong population skill skew degrades out-of-distribution `v3` rank recovery ($r = 0.5074$ on `skewed_low`).
- **Interactive Unity Play-Mode Gap:** Roslyn C# compilation (`csc.dll`) and FastAPI SQLite integration tests verify wire compatibility and persistence, but interactive Unity Editor Play-mode execution remains blocked until activated under an interactive Unity license.

## 4. Conclusion Validity
- **Clustered Non-Exchangeable Steps:** Conformal and Bayesian intervals assume approximate conditional independence or exchangeability across evaluation tuples; multi-step player trajectories violate i.i.d. exchangeability, leading to finite-sample 10-player test coverage variance (`0.869–0.992` across 5 seeds before converging to `0.9544` at $N=120$ players).
- **Seed as Statistical Unit:** All Phase 5 inferential tests (Wilcoxon signed-rank, Holm-Bonferroni, Cliff's $\delta$, paired Hedges' $g$) operate on paired seed-level aggregates ($N=50$) rather than treating correlated within-session encounters ($12{,}000$ steps) as independent samples.
