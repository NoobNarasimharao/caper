# Implementation Impact Analysis: Migrating CAPER from CC-MOR to BRS-EC

This document assesses the exact code, database, API, Unity, dashboard, and test changes required to adopt **BRS-EC** while preserving **CC-MOR (`caper-v0.1.0`)** as a reproducible baseline. (No code modifications are made during this audit phase.)

---

## 1. Module Preservation vs. Modification Matrix

| Layer / File | Status | Required Action |
|---|---|---|
| `algorithm/world_model/` (`region.py`, `context.py`, `constraints.py`) | **Preserve 100%** | Zero changes needed; Module C hard/soft validation remains intact. |
| `algorithm/generation/archetypes.py`, `composition.py`, `constraints.py`, `candidate_generator.py`, `context_evaluator.py`, `behavioural_suitability.py` | **Preserve 100%** | Module D candidate enumeration and `Qc`/`Qb` evaluators remain intact. |
| `algorithm/generation/novelty.py` | **Minor Upgrade** | Add optional smooth exponential novelty mode (`exp(-kappa_n * combined_sim)`) while retaining original clipped mode for `CC-MOR` baseline backward compatibility. |
| `algorithm/generation/difficulty_estimator.py` | **Preserve + Extend** | Keep `MLDifficultyModel` & `DifficultyEstimator`; retrain `difficulty_regressor.pkl` with decoupled `[theta_c, b_hat]` features (or keep legacy feature order for CC-MOR and add `BRSECFeatureBuilder`). |
| `algorithm/player_model/telemetry_features.py` | **Extend** | Add `extract_observed_difficulty(telemetry)` (pure physical strain $y_t^{\text{diff}}$) and clean action-count / resource-ratio extractor without mixing `A, D, R` into capability. Keep existing `extract_capability_features` intact for CC-MOR baseline. |
| `algorithm/player_model/capability.py`, `confidence.py`, `behaviour.py` | **Preserve for CC-MOR** | Keep untouched so `CaperEngine` (`caper-v0.1.0`) remains bit-reproducible as Baseline H. |
| `algorithm/player_model/bayesian_belief.py` | **NEW Module** | Implement `BayesianPlayerBelief` (21-point skill grid filter with Student-$t$ likelihood + Bayes-factor shift mixing + independent Dirichlet-Multinomial/Beta playstyle filter). |
| `algorithm/generation/posterior_selector.py` | **NEW Module** | Implement `PosteriorSafeSelector` computing $\bar{Q}_d(E)$, $R_{\text{tail}}(E)$, $\mathcal{E}_{\text{safe}}(t)$, and $(1-u_b(t)) Q_b(E)$. |
| `algorithm/brs_ec.py` | **NEW Module** | Implement `BrsecEngine` (`algorithm_version = "caper-brsec-v0.2.0"`) conforming to the same `EncounterGeneratorProtocol` and `GeneratedEncounter` response contract as `CaperEngine`. |
| `algorithm/caper.py`, `algorithm/generation/adaptive_weights.py`, `objective_evaluator.py`, `selector.py` | **Preserve** | Kept intact for CC-MOR baseline reproducibility. |

---

## 2. Database Schema & API Impact

### SQLite Database (`api/database.py`)
- **Backward-Compatible Approach (Recommended):** `PlayerORM.profile_json` and `EncounterORM.weights_json` / `confidence_json` already store flexible JSON blobs!
  - Store serialized `BayesianPlayerBelief` inside `profile_json` (or an additive nullable column `belief_json` if SQLite migration is desired; storing under `profile_json["brsec_belief"]` avoids breaking existing `caper.db` rows!).
  - Store `tail_risk` and `shift_probability` inside `confidence_json` / `weights_json` without breaking any existing SQL columns.

### FastAPI Schemas & Routes (`api/schemas.py`, `api/state.py`, `api/routes/encounter.py`)
- **Preserve all 9 existing REST endpoints** (`/api/player/register`, `/api/player/telemetry`, `/api/encounter/generate`, `/api/encounter/complete`, `/api/encounter/history/{id}`, `/api/world/regions`, `/api/enemies/archetypes`, `/api/experiments`, `/api/health`).
- **Additive Backward-Compatible Extensions:**
  - `AppServices` can support `engine_mode: Literal["brsec", "ccmor"] = "brsec"` (defaulting to BRS-EC while allowing `ccmor` comparison).
  - Map BRS-EC belief summary (`hat_theta_c`, `sigma_c`, `b_hat`, `1 - sigma_c_norm`, `1 - u_b`) cleanly onto existing `CapabilitySnapshot`, `BehaviourSnapshot`, and `confidence_summary` fields, plus optional extra fields (`tail_risk`, `skill_shift_prob`, `style_shift_prob`).

---

## 3. Unity 6.7 Prototype Impact

- **Zero Breaking Changes Required:** `CaperClient.cs` deserializes `EncounterGenerateResponseDto` using `JsonUtility.FromJson`, which automatically ignores new additive JSON fields and reads `enemies`, `composition_signature`, `predicted_difficulty`, `target_difficulty`, `selection_explanation`, and `generation_latency_ms` unchanged!
- **Optional Future Improvement (Phase 2+):** Add client-side `Stopwatch` measurement around `PostJsonAsync` in `CaperClient.cs` if reporting true client HTTP RTT separately from server inference time.

---

## 4. React Dashboard Impact (`dashboard/caper-dashboard/`)

- **Preserve all 5 existing tabs** (`Overview`, `Player Modelling`, `Encounter History`, `Experiment Comparison`, `Algorithm Explainability`).
- Existing charts bind to `capability`, `behaviour`, `capability_confidence`, `behaviour_confidence`, `weights_used`, and `experiments` JSON keys. By mapping BRS-EC posterior means and certainties (`1 - u_c`, `1 - u_b`) to those keys and adding optional badges for `Tail Risk` and `Shift Prob`, the existing React UI remains 100% functional without redesigning the frontend.

---

## 5. Simulation, Baselines & Test Suite Impact

### Simulation & Baselines (`simulation/`, `experiments/`)
- Update `simulation/simulator.py` to log **ground-truth** `true_ideal_difficulty` and `true_difficulty_mismatch = |actual_difficulty - true_ideal_difficulty|` explicitly alongside `internal_target_difficulty`.
- Update `simulation/outcome_model.py` to add tactical role interaction mechanics (shield/flank/mobility effects) and widen achievable high-tier difficulty range so high-skill players are not ceiling-clamped.
- Add `ContinuousDDABaseline`, `FeatureSharedLinUCB`, `DLinUCBBaseline`, `FBCABaseline`, `FixedWeightMOOBaseline`, `ParetoKneeBaseline`, and `SafeIDERVariant` to `experiments/baselines/generators.py`.
- Harmonize `n_encounters = 30`, `dwell_steps = 6`, `n_seeds = 30` across all experiments in `experiments/run_all_experiments.py`, adding Holm-Bonferroni correction and Cliff's delta.

### Tests (`tests/`)
- Keep all 24 existing tests passing for legacy `CaperEngine` (CC-MOR).
- Add new unit/integration test modules: `tests/test_brs_ec_belief.py` (Bayes normalization, zero-action stability, playstyle-shift isolation from skill, easy-win non-inflation), `tests/test_posterior_selector.py` (tail-risk safe filtering, fallback when safe set empty, < 5 ms latency), and `tests/test_new_baselines.py`.
