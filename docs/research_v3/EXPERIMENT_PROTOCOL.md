# Reproducible Experiment Protocol (`v3`)

**Execution Entrypoint:** `e:\CAPER\.venv\Scripts\python.exe experiments/v3/run_v3_suite.py --seeds 30 --encounters 30 --start-seed 1000`  
**Outputs Location:** `E:\CAPER\experiments\results_v3\`

---

## 1. Experimental Matrix (Experiments A–J)

| ID | Name | Purpose | Experimental Units & Budget | Primary Metrics |
|---|---|---|---|---|
| **Exp A** | Mathematical Correctness | Verify log-space normalization, finite updates, hypothesis sum=1, fallback flag invariant `(safe_pool_size == 0) <=> safety_fallback_triggered` | Deterministic unit + multi-region novice probes | Max norm error (`< 1e-8`), boolean invariant pass |
| **Exp B** | Player-State Estimation | Measure latent skill & playstyle estimation accuracy, convergence speed, CI95 coverage & width | 30 seeds × 8 archetypes × 30 encounters (`7,200`/method) | `skill_mae`, `behaviour_mae`, `ci95_coverage`, `ci95_width_mean` |
| **Exp C** | Regime-Switching Robustness | Stress-test `BRS-EC v0.2`, `BH-BRS v0.3 (K=4 BOCPD)`, and `No Switch` across 9 scenarios (stationary, 1-step outlier, 2-step streak, abrupt drop, gradual drift, style-only, compound, high noise, alternating builds) | 15 seeds × 26 steps × 9 scenarios (`3,510` encounters/method) | Pre/post `skill_mae`, `post_style_mae`, false-positive shift rate, recovery delay (steps) |
| **Exp D** | Baseline Comparison | Fair comparison across 14 methods (Fixed, Random, Continuous DDA, Shared LinUCB, D-LinUCB Cold/Warm, FBCA Cold/Warm, Fixed-MOO, Pareto Knee, CC-MOR Draft 1, BRS-EC Draft 2, **BRS-EC-Cal H=1 Control**, **BH-BRS H=2 Proposed**) | 30 seeds (`1000..1029`) × 8 archetypes × 30 encounters = `7,200` encounters/method | Mismatch, cold mismatch, overload violation, fallback rate, skill MAE, CI95 coverage, uniqueness, Wilcoxon + Holm $p$ + Cliff's $\delta$ |
| **Exp E** | Causal Ablation Study | Isolate each v3 component independently (`H=2` vs matched `H=1`, BOCPD, posterior propagation, playstyle uncertainty, submodular diversity, asymmetric safety) | 30 seeds × 8 archetypes × 30 encounters (`7,200`/variant) | Paired seed differences + Holm-Bonferroni Wilcoxon $p$ vs Full `BH-BRS` |
| **Exp F** | Out-of-Distribution Generalization | Evaluate zero-oracle transfer to `DecoupledOutcomeModelV3` (`shifted_linear` & `sigmoid`), `6` unseen player archetypes, and `6`-archetype catalog + unseen `frostpeak_citadel` region | 30 seeds (decoupled sims), 15 seeds (6 unseen archetypes), 10 seeds (expanded catalog) | Mismatch, overload rate, skill MAE, CI95 coverage, hard violations |
| **Exp G** | Risk Calibration & Reliability | Audit empirical overload frequency vs predicted `R_over` across probability bins + fallback rates | `3,000` encounters (`10` seeds × `8` × `30`) + bin reliability table | `observed_overload_rate`, `fallback_rate`, `ECE` |
| **Exp H** | Diversity vs Flow Frontier | Measure unique compositions, consecutive cosine similarity, Repeat-1/2, Shannon entropy, Pareto frontier | Included across Exp D & Exp E | `unique_per_player`, `consec_sim`, `repeat_1/2`, `entropy` |
| **Exp I** | Computational Performance | Uninstrumented per-call latency (`mean`, `median`, `p95`, `max`), peak memory (`tracemalloc`), candidate scaling (`15..228`) | `400` calls across 4 regions + scaling sweeps | Wall-clock `ms`, `KB` peak |
| **Exp J** | Sequential Planning Isolation | Direct comparison of `BH-BRS (H=2)` vs matched `BRS-EC-Cal (H=1)` on starter-zone `low_easy` (`0.25` skill in `northern_forest`) identifiability trajectories (`steps 1..8`) | 30 seeds × 8 steps (`240` trajectories/mode) | Step-by-step `skill_std` and `skill_mae` decay |

---

## 2. Statistical Methodology

- **Independent Statistical Unit:** Seed-level cohort aggregate (`N = 30` paired seeds in Exp D & E; `N = 15` in Exp C; `N = 10–30` in Exp F/G/J). Never treat step-level sequential auto-correlated encounters as independent i.i.d. $N=7,200$ observations.
- **Hypothesis Testing:** Two-sided paired Wilcoxon signed-rank tests (`scipy.stats.wilcoxon`), controlled across multiple comparisons with step-down **Holm-Bonferroni** adjusted $p$-values (`_p_holm`), accompanied by non-parametric **Cliff's $\delta$** effect sizes and `2,000`-resample bootstrap 95% confidence intervals.
