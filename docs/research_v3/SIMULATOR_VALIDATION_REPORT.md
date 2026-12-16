# Simulator Validation & Fairness Audit Report (`v3`)

This report documents the synthetic combat simulation environments, dataset separation invariants, baseline information parity fixes, and sensitivity assumptions for CAPER Phase 3.

---

## 1. Resolving Audit Vulnerability 1 (Circularity & Oracle Privilege)

### What Draft 2 (`v0.2.0`) Did Wrong
1. `models/difficulty_model/train_difficulty.py` generated 900 encounters and trained `RandomForestRegressor` using oracle simulator **`params.true_capability`** labels.
2. `algorithm/player_model/telemetry_features.py:229-247` (`extract_observed_difficulty`) and `simulation/outcome_model.py:160-164` (`actual_experienced_difficulty`) used identical strain formula weights (`0.42, 0.28, 0.25, 0.25`, `dur_norm = 65.0`).
3. `experiments/baselines/generators.py` gave `BRS-EC`, `CC-MOR`, `Fixed-MOO`, and `Pareto Knee` access to the 900-sample oracle-trained model, while `FBCA`, `Shared LinUCB`, `D-LinUCB`, and `Continuous DDA` started cold with zero offline data.

### Phase 3 Corrections Implemented
1. **Non-Circular Cross-Fitted EM-IRT Surrogate (`models/difficulty_model_v3/train_difficulty_v3.py`):**
   - `beta_p_000 .. beta_p_043` (`44` players × `25` encounters = `1,100` samples, seed `123`) split via strict zero-overlap `GroupShuffleSplit` into `25` train (`625` rows), `9` conformal-validation (`225` rows), and `10` held-out unseen test (`250` rows) players.
   - Zero oracle `true_skill` or `true_capability` values are accessed during initialization, 5-fold GroupKFold cross-fitted EM iterations, or split-conformal calibration (`rf_scale = 1.36`, `obs_noise_sigma = 0.035`).
   - Verified unseen held-out test metrics (`em_irt_metrics_v3.json`): `test_mae = 0.0467`, `test_rmse = 0.0699`, `test_r2 = 0.9306`, `audit_test_latent_skill_corr = 0.9117`, monotonicity violations `0 / 92`.

2. **Decoupled Evaluation Combat Simulator (`simulation/outcome_model_v3.py`):**
   - Perturbed strain observation formula: weights `(w_hp=0.50, w_res=0.22, w_dur=0.16, fail_bump=0.28)` with `dur_norm = 52.0s` — strictly mismatched against CAPER's internal extractor (`0.42, 0.28, 0.25, 0.25, 65.0s`).
   - Distinct combat physics: `count_pressure_slope = 0.19` (vs `0.16`), non-linear `commander × elite` synergy multiplier (`1.15x`), distinct HP/DPS scaling constants (`420/60` vs `430/62`).
   - Alternative unknown true player target curves tested in Experiment F:
     - `shifted_linear`: `clip(0.25 + 0.58 * true_skill)` (unknown intercept & slope relative to CAPER's `0.22 + 0.63 * theta`).
     - `sigmoid`: `clip(0.18 + 0.68 / (1 + exp(-5.2 * (true_skill - 0.52))))` (non-linear S-curve).

3. **Baseline Offline Information Parity (`experiments/v3/baselines_v3.py`):**
   - Retained original cold baselines (`Shared LinUCB Cold`, `D-LinUCB Cold`, `FBCA Cold`, `CC-MOR Draft 1`, `BRS-EC Draft 2`) **and** added **`D-LinUCB (Warm-Obs)`** + **`FBCA (Warm-Obs)`** pre-trained strictly on the exact same observable `train+val` cohort (`observable_offline_cohort_v3.csv`, zero `true_skill` labels).

---

## 2. Explicit Separation of Proxy vs. Ground-Truth Constructs

- **Simulated Experience Proxies:** `actual_experienced_difficulty` (`combat strain`), `satisfaction_proxy`, and `tactical_engagement_proxy` are mechanistic simulator outputs—they are never reported as human subjective enjoyment.
- **Train / Validation / Dev / Test Isolation:**
  - Offline EM-IRT & baseline warm-start training/calibration: Seed `123` (`44` `beta_p_*` synthetic agents).
  - Dev-seed algorithm verification (`VoI`, cache discretization): Seed `500` (`sim_player_A..H`).
  - Final evaluation benchmark (`Exp B–J`): Seeds `1000..1029` (`sim_player_A..H` + `6` unseen archetypes `unseen_1..6` + unseen `frostpeak_citadel` region).
