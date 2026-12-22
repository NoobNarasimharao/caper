# Data Leakage Audit (CAPER Phase 5)

**Scope:** Audit of oracle label access, train/validation/test partitioning, EM-IRT cross-fitting, Study API reconstruction, and Adaptive BH-BRS threshold selection across `v0.1.0`–`v0.4.0`.

---

## 1. Historical Findings & Resolution Status

| Artifact / Pipeline Stage | Audit Finding | Severity | Resolution in Phase 5 |
|---|---|---|---|
| `models/difficulty_model/train_difficulty.py` (`v0.2.0` RF) | Trains regression model directly on simulator `params.true_capability[0]` (`true_skill` oracle label) across 36 players (`seed=42`). | **Critical (Methodological Leakage for `v1`/`v2`)** | Explicitly segregated under **Oracle Historical Baselines** (`cc_mor_oracle`, `brs_ec_oracle`, `continuous_dda_oracle`); excluded from fair non-oracle claims. |
| `models/difficulty_model_v3/train_difficulty_v3.py` (`EM-IRT v0.3.0`) | Zero `true_skill` used in training, initialization, EM updates, or calibration (`audit_only_true_skill` read strictly after inference for logging). Uses `GroupShuffleSplit` by `player_id` and 5-fold `GroupKFold` cross-fitting. | **Verified Clean (Minor Refit Coupling)** | Documented post-val train+val refit with copied `rf_scale=1.36`; tested pre- vs. post-refit explicitly on 120-player cohort. |
| `experiments/v4/run_v4_suite.py` (`_select_frozen_condition_c`, lines 482–549, 679) | Narrowed 14 variants on `dev_seeds 500..504`, **but** performed final selection among 3 candidates (`std>=0.11`, `std>=0.13`, `cold<4\|shift`) using the **30 test seeds (`1000..1029`)**. | **Major (Test-Seed Selection Leakage)** | Policy frozen verbatim as `AdaptiveBhBrsConfig.frozen_v4()` and evaluated on **50 strictly disjoint held-out test seeds (`2000..2049`)** + 20 generalization seeds (`2100..2119`). |
| `experiments/v4/run_v4_suite.py` vs. `algorithm_v4_frozen_config.json` | `run_v4_suite.py` ran `BeliefConfigV4()` default (`preserve_anchor=False`), whereas `frozen_v4` & `api/state.py` specified `preserve_anchor=True`. | **Moderate (Configuration Drift)** | Fixed `BeliefStateV4.simulate_hypothetical_skill_posterior` and benchmarked `Anchor=True` alongside `Anchor=False` sensitivity cleanly. |
| `api/routes/study.py` & `StudyFlowController.cs` | Pydantic keyword mismatch silently dropped telemetry into fallback defaults during Condition B/C updates; `ContinuousDDABaseline` lacked state update. | **Major (Prototype Study Fidelity)** | Patched and verified via regression test `test_study_api_preserves_real_telemetry_and_condition_a_adapts` in [`test_phase5_math_and_audit.py`](file:///E:/CAPER/tests/test_phase5_math_and_audit.py). |

---

## 2. Disjoint Seed Partitioning Policy (Phase 5)

- **EM-IRT Offline Training & Calibration Cohort:** Cohort seed `123` (`44` synthetic players, disjoint from simulation cohorts) — preserved untouched in `models/difficulty_model_v3/`.
- **Multi-Seed Calibration & Identifiability Audit:** Cohort seeds `123, 223, 323, 423, 523`, `901` (`120` players), `950..1001`, `990` ([`audit_em_irt_and_calibration.py`](file:///E:/CAPER/experiments/v5/audit_em_irt_and_calibration.py)).
- **Historical Development & Tuning Seeds (Retired/Preserved):** `42` (`v2`/`v3` legacy), `500..504` (`v4` tuning), `1000..1029` (`v4` selection-touched test suite).
- **Phase 5 Strictly Held-Out Evaluation Seeds:** `2000..2049` (50 seeds $\times$ 8 players $\times$ 30 encounters = 12,000 encounters/method) in [`run_v5_independent_eval.py`](file:///E:/CAPER/experiments/v5/run_v5_independent_eval.py) and `2000..2049` ablations / `2100..2119` generalization in [`run_v5_ablations_and_generalization.py`](file:///E:/CAPER/experiments/v5/run_v5_ablations_and_generalization.py).
- **Zero Tuning Rule:** No hyperparameter, weight, hazard rate, or horizon threshold is altered or selected based on seeds `2000..2049` or `2100..2119`.
