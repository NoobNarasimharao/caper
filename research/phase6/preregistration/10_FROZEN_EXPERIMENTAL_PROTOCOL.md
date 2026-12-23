# Phase 6 — Frozen Preregistered Experimental Protocol (Falsification & Sensitivity)

**Status:** FROZEN BEFORE EXECUTION  
**Baseline Commit:** `5eedef7` (`tag: v0.5.0`)  
**Branch:** `research/phase6-submission-readiness`  
**Rule:** No hypothesis, seed range, metric, baseline, threshold, or exclusion criterion may be altered after executing the experiments. Any post-hoc inspection must be explicitly labeled **exploratory**.

---

## 1. Research Hypotheses & Null Hypotheses

| ID | Research Hypothesis ($H_1$) | Null Hypothesis ($H_0$) | Falsification Criterion |
|---|---|---|---|
| **H1 (Cold-Start Lookahead)** | Frozen `Adaptive BH-BRS v0.4.0` reduces cold-start ($t<4$) difficulty mismatch relative to matched `BRS-EC-Cal H=1` across fresh seeds `3000..3029`. | $\mu_{\text{cold}}(C) - \mu_{\text{cold}}(B) \ge 0$ | Fail to reject $H_0$ at Holm-adjusted $p < 0.05$ or $|\Delta| < 0.005$ (minimum meaningful effect). |
| **H2 (Steady-State Adaptive Parity)** | Frozen `Adaptive BH-BRS v0.4.0` matches `Always H=2` in overall mismatch ($|\Delta| < 0.003$) while reducing $H=2$ activation below `25%` on 30-step sessions. | $|\mu_{\text{mm}}(C) - \mu_{\text{mm}}(H2)| \ge 0.003$ or $H2\text{-rate} \ge 0.25$ | Exceeding equivalence margin `0.003` or activation `>= 25%`. |
| **H3 (Falsification of Universal Dominance)** | `Adaptive BH-BRS v0.4.0` is **not** uniformly superior: reactive `Continuous DDA (EM-IRT)` achieves lower mismatch under abrupt bidirectional jumps ($\pm 0.30$) and/or lower overload under unseen archetypes (`frostpeak_citadel` + 2 new archetypes). | `Adaptive BH-BRS` dominates across all 12 stress scenarios. | Directly confirms known boundary conditions rather than hiding them. |
| **H4 (Prior-Bias Fragility)** | Under extreme novice (`true_skill in [0.10, 0.22]`) or expert (`[0.82, 0.96]`) cohorts with uninformative uniform prior, mismatch and overload deteriorate relative to nominal control. | No degradation under extreme prior mismatch. | Quantifies sensitivity to incorrect initial skill prior. |
| **H5 (Telemetry Delay Robustness)** | One-step delayed telemetry degrades `Adaptive BH-BRS` mismatch and overload relative to synchronous updates while remaining safer than `Warm D-LinUCB`. | Zero impact of 1-step delay. | Quantifies real-world network/turn lag impact. |
| **H6 (Calibration Mismatch)** | Artificially halving surrogate predictive std ($0.5\times$) increases empirical overload rate above nominal control despite identical mean predictions. | Overload rate invariant to $0.5\times$ under-dispersion. | Tests whether calibrated uncertainty drives safety. |

---

## 2. Metrics & Minimum Practically Meaningful Effects (MCID)

- **Primary Metrics:**
  1. `diff_mismatch` = $\mathbb{E}[|D_{\text{actual}} - D^*_{\text{true}}|]$ (MCID: `0.005` overall, `0.005` cold-start).
  2. `cold_mismatch` ($t < 4$).
  3. `overload_violation` = $\mathbb{P}(D_{\text{actual}} > D^*_{\text{true}} + 0.25)$ (MCID: `0.01` = 1 percentage point).
- **Secondary Metrics:** `steady_mismatch` ($t \ge 4$), `flow_hit` ($|D_{\text{actual}}-D^*_{\text{true}}| \le 0.15$), `unique_per_player`, `fallback_rate`, `fb_overload_rate`, `h2_rate`, `skill_mae`, `latency_ms`.

---

## 3. Experimental Units, Disjoint Seeds & Sample-Size Justification

- **Experimental Unit:** Each independent **simulation seed** averaging across `8` player profiles (zero encounter-level pseudoreplication).
- **Falsification Suite Seeds:** **`3000..3029`** ($N = 30$ paired seeds, **never used** in Phases 1–5). At $N=30$ paired Wilcoxon signed-rank ($\alpha=0.05$, two-sided), power exceeds `80%` for paired effects $d_z \ge 0.55$.
- **Hyperparameter Sensitivity Seeds:** **`3100..3109`** ($N = 10$ paired seeds, strictly disjoint from `3000..3029` and Phase 5). Never used to select a replacement default for confirmatory reporting.

---

## 4. Twelve Preregistered Falsification Scenarios (`3000..3029`)

1. `nominal_control` — Standard 8-agent cohort, $T=30$ (neutral anchor).
2. `abrupt_bidirectional_jumps` — $\pm 0.30$ step reversals at $t=8, 18$.
3. `gradual_skill_drift` — Continuous slope $+0.012$ / $-0.011$ per step.
4. `extreme_noise_025` — Telemetry noise $\sigma = 0.25$.
5. `sparse_short_T4` — Ultra-short $T=4$ cold-start history.
6. `extreme_low_skill_novices` — True skill $\in [0.10, 0.22]$ (prior mismatch).
7. `extreme_high_skill_experts` — True skill $\in [0.82, 0.96]$ (prior mismatch).
8. `unseen_6arch_frostpeak` — Unseen alpine region + 2 unseen archetypes (`pyromancer`, `warden`), tight pool.
9. `delayed_telemetry_1step` — Feedback applied with 1-encounter lag.
10. `missing_obs_40pct` — 40% random observation dropout.
11. `calibration_mismatch_overconf` — Surrogate predicted $\sigma_{\text{tot}}$ multiplied by `0.5` (overconfident calibration test).
12. `long_horizon_T60_stationary` — Long $T=60$ stationary cohort (measures cumulative $K$-BOCPD hazard tax).

---

## 5. Baselines Compared Equivalently (Zero `true_skill` Leakage)

All scenarios evaluate four non-oracle methods with identical candidates, observations, delays, and dropouts:
- `continuous_dda_heuristic` (rule-based DDA)
- `continuous_dda_em_irt` (forward-matched EM-IRT Continuous DDA)
- `warm_d_linucb` (non-stationary contextual bandit; flex-dim for 6 archetypes)
- `brs_ec_cal_h1` (matched $H=1$ Bayesian control)
- `adaptive_bh_brs_frozen` (frozen v0.4.0: `cold_steps_limit=4`, `shift_prob_threshold=0.20`, `preserve_anchor=True`, `alpha_overload=0.20`)

---

## 6. Statistical Analysis, Stopping & Exclusion Criteria

- **Exclusions:** Zero seeds excluded; zero fallback encounters dropped (`fallback_rate` and `fb_overload_rate` reported separately).
- **Tests:** Two-sided paired Wilcoxon signed-rank tests (exact unrounded $p$-values reported in scientific notation when $<10^{-6}$), Holm-Bonferroni correction across scenarios/comparators, paired bootstrap 95% CIs (`3,000` resamples), paired Hedges' $g$, and Cliff's $\delta$.
- **Computational Budget:** 6 parallel CPU workers (`ProcessPoolExecutor`), estimated wall time ~3–5 minutes for falsification + ~2 minutes for sensitivity sweep.
- **Stopping Rule:** Fixed at `30` falsification seeds and `10` sensitivity seeds; no optional stopping.
