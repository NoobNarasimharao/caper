# Independent Evaluation Protocol (CAPER Phase 5)

**Objective:** Eliminate test-set selection leakage, oracle surrogate bias, and unmatched baseline disadvantages by evaluating the **frozen** `Adaptive BH-BRS v0.4.0` policy (`AdaptiveBhBrsConfig.frozen_v4()`, `BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5)`) on strictly held-out random seeds.

---

## 1. Strictly Disjoint Partitioning
- **Offline Surrogate Training & Calibration (`v3` preserved):** Seed `123` (`44` players, zero `true_skill` access).
- **Stage 3–5 Policy Exploration (Historical `v4`):** Dev seeds `500..504`, selection-touched seeds `1000..1029` (retired from confirmatory claims).
- **Confirmatory Held-Out Benchmark ([`run_v5_independent_eval.py`](file:///E:/CAPER/experiments/v5/run_v5_independent_eval.py)):** **50 independent seeds (`2000..2049`)** $\times$ 8 extended synthetic archetypes $\times$ 30 encounters = **12,000 encounters per method**.
- **Single-Component Ablation Suite ([`run_v5_ablations_and_generalization.py`](file:///E:/CAPER/experiments/v5/run_v5_ablations_and_generalization.py)):** Paired across exact same **50 seeds (`2000..2049`)**.
- **Out-of-Distribution Generalization Stress Suite:** **20 independent seeds (`2100..2119`)** across 11 stress regimes.

---

## 2. Fair Baseline Taxonomy

### Group A — Non-Oracle Baselines (No Access to `true_skill`)
1. `fixed`: Deterministic fixed-rule baseline.
2. `random`: Uniform random valid encounter selection.
3. `continuous_dda_heuristic`: Proportional strain DDA using deterministic heuristic difficulty estimator.
4. `continuous_dda_em_irt`: **Forward-Model Matched** Continuous DDA using the identical non-oracle `CalibratedDifficultyModelV3` surrogate via [`V3DifficultyEstimatorAdapter`](file:///E:/CAPER/experiments/v5/v5_common.py).
5. `feature_shared_linucb`: Cold online contextual bandit.
6. `warm_d_linucb`: Discounted non-stationary LinUCB warm-started on `observable_offline_cohort_v3.csv`.
7. `warm_fbca`: GP-UCB functional Bayesian contextual bandit warm-started on `observable_offline_cohort_v3.csv`.
8. `warm_thompson_sampling`: Bayesian linear Thompson Sampling matched feature-for-feature to `WarmDLinUCBBaseline` ([`WarmThompsonSamplingBanditBaseline`](file:///E:/CAPER/experiments/v5/v5_common.py)).

### Group B — Historical Oracle Baselines (Clearly Segregated; Not Fairly Comparable)
9. `cc_mor_oracle` (`CaperEngine` + oracle RF `difficulty_regressor.pkl`), `brs_ec_oracle` (`BrsecEngine` + oracle RF), `continuous_dda_oracle` (`ContinuousDDABaseline` + oracle RF).

### Group C — Non-Oracle CAPER Bayesian Family
10. `brs_ec_cal_h1`: Matched $H=1$ control (`horizon_mode="fixed_h1"`, `preserve_anchor=True`).
11. `always_h2_bh_brs`: Always $H=2$ lookahead (`horizon_mode="fixed_h2"`, `preserve_anchor=True`).
12. `adaptive_bh_brs_frozen`: **Frozen v0.4.0** (`cold_steps_limit=4`, `shift_prob_threshold=0.20`, `preserve_anchor=True`).
13. `adaptive_bh_brs_no_anchor`: Sensitivity variant (`preserve_anchor=False`) matching `run_v4_suite.py` runtime default.

---

## 3. Experimental Unit & Statistical Inference Plan
- **Experimental Unit:** Each independent **simulation seed** ($N=50$ paired observations averaging across 8 diverse players $\times$ 30 encounters = 240 steps/seed), avoiding pseudoreplication across correlated encounters.
- **Statistics Computed:** Seed-level mean, SD, median, IQR, 95% bootstrap CIs (3,000 resamples), paired Wilcoxon signed-rank $p$-values with **Holm-Bonferroni** family-wise error correction across comparators and core metrics, **Cliff's $\delta$**, and paired-differences **Hedges' $g$**.
- **Separate Safety & Horizon Logging:** `safety_fallback_triggered` (`fallback_rate`), `fb_overload_rate`, `non_fb_overload_rate`, cold-start ($t<4$) vs. steady-state ($t\ge 4$) mismatch, and empirical `h2_rate`.
