# Next Research Roadmap (`BRS-EC v0.2.0` -> `BH-BRS v0.3.0`)

**Governance Rule:** Do **not** overwrite Draft 1 (`docs/audit/`), Draft 2 (`docs/paper/`), or existing `v0.2.0` implementation/artifacts prematurely. Preserve `BRS-EC (v0.2.0)` and `CC-MOR (v0.1.0)` as immutable benchmark baselines throughout all subsequent stages.

---

## Stage 1 — Simulator Decoupling & Non-Circular Data Calibration (Prerequisite)

**Goal:** Eliminate oracle `true_skill` training leakage and telemetry-weight circularity before touching encounter selection logic.

1. **Decoupled Combat Simulator Variant (`simulation/outcome_model_v2.py` or parameterized config):**
   - Introduce independent combat mechanics (archetype-specific stamina drains, non-linear synergy bursts, distinct region environmental modifiers, and randomized strain synthesis weights differing from CAPER's `[0.42, 0.28, 0.25, 0.25]` telemetry vector).
   - Keep the original simulator intact as a backwards-compatibility regression fixture.
2. **Unsupervised EM-IRT Forward Difficulty Training (`models/difficulty_model/`):**
   - Replace `true_skill`-labeled offline regression with an Expectation-Maximization / alternating latent-trait optimization loop estimating player parameters $\hat{\theta}_i$ strictly from historical encounter outcomes and telemetry.
   - Train surrogate $\hat{D}(E, \hat{\theta}, W)$ on inferred traits and calibrate predictive uncertainty via held-out player split-conformal scaling (`GroupShuffleSplit`, target empirical coverage `0.93–0.96`).
   - Verify unseen-player `MAE`, `RMSE`, monotonicity (`0` upward violations across all `92` compositions), and conformal calibration metrics.

**Exit Criterion:** Non-circular `EM-IRT` surrogate calibrated to `95% ± 2%` empirical residual coverage on unseen players without accessing simulator ground-truth `true_skill`.

---

## Stage 2 — Fair Baseline Warm-Starting & Calibration Repair

**Goal:** Ensure apples-to-apples comparisons against `FBCA`, `D-LinUCB`, `Shared LinUCB`, and `Continuous DDA`.

1. **Baseline Information Parity:**
   - Provide `FBCA`, `Shared LinUCB`, and `D-LinUCB` access to the exact same `900`-encounter observable offline dataset (telemetry + compositions + regions, **no** oracle `true_skill`) for GP prior / ridge matrix initialization.
2. **Posterior Temperature / Likelihood Calibration:**
   - Calibrate Bayesian observation noise $\sigma_{\text{obs}}$ and RF uncertainty coupling on held-out trajectories so BRS-EC's posterior `95%` credible intervals drop from `99.96%` (`mean width = 0.524`) to nominal `93%–96%`.
   - Measure baseline fallback rate reduction cleanly before changing the safety constraint itself.

**Exit Criterion:** Calibrated uncertainty intervals verified on held-out telemetry sweeps with Spearman $\rho(\sigma, \text{error}) > 0.45$ and empirical coverage inside `[0.93, 0.96]`.

---

## Stage 3 — Truncated Multi-Hypothesis BOCPD & Asymmetric Overload Safety

**Goal:** Resolve one-step reset forgetting and `50.42%` safe-set collapse.

1. **K-Hypothesis Truncated BOCPD (`algorithm/player_model/`):**
   - Implement `K=4` active run-length hypotheses for both skill ($\theta_c$) and Dirichlet playstyle ($\boldsymbol{\theta}_b$), retaining pre-shift hypotheses during transient noise spikes while rapidly elevating $r_t = 0$ after sustained structural shifts (`skilled_slump`, dual skill+style shift, repeated alternating shifts).
2. **Asymmetric Overload Chance Constraint & Explicit Fallback Policy:**
   - Replace symmetric $\mathbb{P}(|D - D_{\text{ideal}}| > \delta) \le \alpha$ with overload protection $\mathbb{P}(D > D_{\text{ideal}} + \delta_{\text{over}}) \le \alpha_{\text{over}}$ alongside region-specific feasibility ceiling diagnostics (`village_outskirts` `9` compositions, `northern_forest` `11`).
   - Implement deterministic minimax-overload fallback when $\mathcal{S}_t = \emptyset$ and log `safety_fallback` explicitly in telemetry and API schemas.

**Exit Criterion:** Safe-set non-empty rate improves from `49.58%` (`BRS-EC v0.2.0`) to `>= 90%`, false-positive resets on noisy spikes drop significantly vs 1-step reset, and cold-start overload violations drop across starter regions.

---

## Stage 4 — Cached Region-Grid $H=2$ Dual Control (`BH-BRS v0.3.0`)

**Goal:** Implement the core mathematically distinct sequential control mechanism (`SEQUENTIAL_ENCOUNTER_RESEARCH.md`).

1. **Static Region-Grid Surrogate Caching:**
   - Precompute $\mathbf{D}_W \in \mathbb{R}^{|\mathcal{E}_W| \times G}$ and calibrated variance tables $\mathbf{\Sigma}_W$ for all `92` valid compositions across `G=51` grid points, cutting runtime RF inference calls inside `select_encounter()`.
2. **Submodular Window Coverage + $H=2$ Gauss-Hermite Lookahead:**
   - Replace additive immediate novelty penalty (`w_n Q_n`) with concave sliding-window archetype coverage $G_{\text{div}}(E \mid \mathcal{H}_t)$.
   - Implement `S=3` (or `S=5`) Gauss-Hermite quadrature rollout over top-$M_{\text{cand}} \le 6$ safe candidates with nested step-$t+1$ safety checks.
3. **Latency & Memory Profiling:**
   - Benchmark uninstrumented single-step decision latency (`400+` calls) aiming for `< 2.5 ms` mean and `< 5.0 ms` p95 on CPU.

**Exit Criterion:** `BH-BRS` improves joint `(difficulty_mismatch, archetype_diversity)` Pareto frontier over `BRS-EC (v0.2.0)`, eliminating the `w/o History Novelty` trade-off (`0.1729` vs `0.1817`), and resolves `low_easy` identifiability stalls within `<= 3` encounters cleanly within CPU frame budgets.

---

## Stage 5 — Independent Validation Suite & Component Ablations

**Goal:** Rigorously verify causal attribution across all baselines and edge cases on the decoupled simulator.

1. **Full 30-Seed Comparative Suite (`1000..1029`):**
   - Compare **`BH-BRS (v0.3.0)`** directly against **`BRS-EC (v0.2.0)`** (preserved unmodified), **`CC-MOR (v0.1.0)`**, warm-started **`FBCA`**, warm-started **`D-LinUCB`**, **`Shared LinUCB`**, **`Continuous DDA`**, **`Fixed-Weight MOO`**, **`Pareto Knee`**, **`Random Constrained`**, and **`Fixed`**.
2. **Targeted Causal Ablations:**
   - `BH-BRS` vs `H=1` (asymmetric safe + calibrated, no lookahead) -> isolates the exact causal value of `H=2` closed-loop VoI.
   - Submodular window diversity vs immediate linear novelty penalty -> verifies resolution of the `0.1729` vs `0.1817` conflict.
   - `K=4` truncated BOCPD vs 1-step uniform reset vs no regime switching -> isolates transient vs abrupt shift robustness.
   - Symmetric vs asymmetric overload chance constraint -> isolates fallback-rate & starter-zone behavior.
   - Unsupervised EM-IRT calibration vs oracle training -> verifies non-circular generalization.
3. **Out-of-Distribution Stress Tests:**
   - Unseen region constraints, expanded `100+` enemy catalogs, telemetry noise sweeps (`0.04` to `0.24`), and compound dual skill + playstyle reversals.

**Exit Criterion:** Statistically significant (Holm-corrected Wilcoxon + Cliff's $\delta$) improvements attributable specifically to the novel components, reported per-archetype and per-region with honest effect sizes.

---

## Stage 6 — System Integration & Optional Human-Evaluation Pilot (Pre-Submission)

**Goal:** Validate operational readiness and ground simulated suitability metrics against human playtest logs where feasible.

1. **FastAPI + SQLite + Unity Client Sync:**
   - Add `safety_fallback`, `lookahead_voi`, and `belief_entropy` telemetry columns to SQLite logs and record **client-side Unity HTTP round-trip latency** alongside server inference latency in `CaperClient.cs`.
2. **Controlled Human Playtest / Replay Audit:**
   - Since synthetic difficulty mismatch is a simulated proxy rather than lived player enjoyment, collect small-scale controlled human playtest sessions comparing `Continuous DDA`, `BRS-EC (v0.2.0)`, and `BH-BRS (v0.3.0)` on perceived challenge appropriateness and encounter variety before finalizing paper claims.
3. **Draft 3 Paper Preparation (Only After Stages 1–5 Pass):**
   - Prepare new conference manuscript grounded strictly in verified non-circular results, transparent limitations, and preserved Draft 1 & Draft 2 baseline histories.
