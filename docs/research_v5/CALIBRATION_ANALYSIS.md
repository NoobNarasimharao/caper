# Uncertainty Calibration Analysis (CAPER Phase 5)

**Audit Output:** [`experiments/results_v5/em_irt_calibration_audit.json`](file:///E:/CAPER/experiments/results_v5/em_irt_calibration_audit.json)

---

## 1. Resolution of the Reported `99.23%` Test Coverage Anomaly

In `models/difficulty_model_v3/em_irt_metrics_v3.json` (`seed=123`), `calibrated_test_coverage = 0.9923` (`129/130`) for a nominal `0.95` prediction interval raised concern regarding artificial interval inflation or finite-sample distortion. Our multi-seed and large-cohort audits resolve the anomaly precisely:

1. **Methodological Deviation from True Split Conformal:**
   `CalibratedDifficultyModelV3.calibrate_conformal` computes a parametric normal scaling heuristic (`1.96 * sqrt((rf_scale * max(rf_std, 0.02))^2 + obs_sigma^2)`) swept across `rf_scale in [0.6, 2.2]`, rather than computing the exact split-conformal quantile $q_{1-\alpha} = \mathrm{Quantile}_{\lceil (n+1)(1-\alpha)\rceil / n}(|y_i - \hat{\mu}_i| / \hat{\sigma}_i)$.
2. **Clustered Finite-Sample Test Variance (10 Players = 130 Non-Exchangeable Points):**
   Across 5 independent 44-player cohort seeds (`123, 223, 323, 423, 523`), empirical 95% test coverage varies sharply:

| Seed | `rf_scale` | Val Coverage (N=117) | Raw RF Test Cov | Heuristic Refit 95% Cov | Exact Split-Conformal 95% Cov |
|---|---|---|---|---|---|
| `123` | `1.64` | `0.9658` | `0.9462` | **`0.99231`** | **`0.99231`** |
| `223` | `0.76` | `0.9658` | `0.9231` | `0.96923` | `0.97692` |
| `323` | `1.06` | `0.9658` | `0.7692` | `0.96154` | `0.96923` |
| `423` | `1.16` | `0.9658` | `0.8846` | `0.97692` | `0.98462` |
| `523` | `0.72` | `0.9658` | `0.8231` | **`0.86923`** | `0.90000` |
| **Mean** | --- | `0.9658` | `0.8692` | **`0.9538`** | **`0.9646`** |

   - On `seed=123`, even exact split-conformal yields `0.99231` on that particular 10-player split, while on `seed=523` heuristic coverage drops to **`0.86923`** (`-8.1%` below nominal!). Across seeds, the average heuristic coverage (`0.9538`) is almost identical to nominal `0.95`.

---

## 2. Large-Cohort Calibration Metrics (120 Players, Seed `901`)

Evaluating `30+` held-out test players isolates true calibration behavior from small-sample noise:

| Uncertainty Estimator | 95% Cov | 80% Cov | Mean Width (95%) | Winkler Score $\downarrow$ | Gaussian NLL $\downarrow$ | Overload ECE $\downarrow$ | Overload Brier $\downarrow$ |
|---|---|---|---|---|---|---|---|
| `raw_rf_uncalibrated` | `0.9003` | `0.7379` | `0.1379` | `0.3331` | `-1.3037` | `0.0287` | `0.0254` |
| `heuristic_calibrated_pre_refit` | `0.9687` | `0.8974` | `0.1924` | `0.3432` | `-1.6326` | `0.0300` | `0.0255` |
| `heuristic_calibrated_post_refit` | **`0.9544`** | `0.8746` | **`0.1830`** | **`0.3189`** | **`-1.6864`** | **`0.0250`** | **`0.0246`** |
| `exact_split_conformal_pre_refit` | `0.9687` | `0.9031` | `0.1972` | `0.3411` | `-1.6402` | `0.0308` | `0.0253` |

- Uncalibrated RF tree variance significantly **under-covers** (`0.9003` at 95%, `0.7379` at 80%) because RF tree disagreement misses irreducible observation noise $\sigma_{\text{obs}}$.
- Post-refit scaling yields well-calibrated 95% coverage (`0.9544`), lowest Winkler interval score (`0.3189`), lowest Gaussian NLL (`-1.6864`), and low overload probability calibration error (**ECE = `0.0250`**, **Brier = `0.0246`**), although 80% intervals remain slightly conservative (`0.8746` vs nominal `0.80`) due to heavier-than-Gaussian tail variance or sub-Gaussian residual concentration in the interior.

---

## 3. Distinction Between Uncertainty Quantities & Distribution-Shift Limitations

- **Predictive Interval ($\hat{\mu} \pm z_{1-\alpha/2}\hat{\sigma}_{\text{tot}}$):** Covers future encounter strain observation $y_{\text{new}} \in \mathbb{R}$ (`95.44%` on 120-player cohort).
- **Bayesian Credible Interval (`skill_ci_low`, `skill_ci_high`):** Equal-tailed posterior credible interval over latent player skill $\theta_t$ on grid $c_1,\dots,c_{31}$ given observations $y_{1:t}$.
- **Assumptions Violated Under Deployment:** Standard split-conformal coverage guarantees (Lei et al., 2018) assume **exchangeability** across $(X_i, Y_i)$ tuples. Within CAPER, (i) repeated encounters within a player session are **not exchangeable** (coupled via shared latent $\theta_i$ and history-dependent features), and (ii) active encounter selection introduces **policy-induced covariate shift** relative to the random exploration cohort `seed=123`. Under heavy shift on saved `v3` (`uniform_fresh`, `skewed_low`, `bimodal`, `high_noise_shift`), coverage stays `0.9692–0.9897` via wider `v3` test intervals (`mean_width_95 = 0.277–0.314`) and `overload_ece` remains `0.0113–0.0298`, at the cost of higher Winkler score under high noise (`0.4464`).
