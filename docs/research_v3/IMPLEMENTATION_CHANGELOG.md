# Implementation Changelog (`main` Draft 1/2 -> `research/phase3-bhbrs` v0.3.0)

**Git Branch:** `research/phase3-bhbrs` (branched cleanly from `main`, which preserves Draft 1 `CC-MOR v0.1.0` & Draft 2 `BRS-EC v0.2.0` unmodified).

---

## Summary of Commits & File Changes

1. **Baseline Preservation Snapshot (`main`):**
   - Committed complete untouched Draft 1 & Draft 2 algorithms, trained `difficulty_regressor.pkl` (`v2`), datasets, `experiment_summary.json`, Unity prototype, dashboard, and `docs/audit/` + `docs/audit_v2/`.

2. **Phase 3 Non-Circular Calibration & Core Algorithm (`7b9cace`):**
   - `algorithm/v3/difficulty_model_v3.py`: Extracted `CalibratedDifficultyModelV3`, `ConformalCalibrationStats`, `build_v3_difficulty_features`, region-grid batch precomputation.
   - `models/difficulty_model_v3/train_difficulty_v3.py`: Implemented 5-fold GroupKFold unsupervised EM-IRT training (`ZERO true_skill labels`), rank-preserving quantile IRT anchoring, and held-out player split-conformal variance calibration (`rf_scale=1.36`, `obs_noise_sigma=0.035`). Generates `observable_offline_cohort_v3.csv` & `em_irt_metrics_v3.json`.
   - `algorithm/v3/belief_v3.py`: Implemented `BeliefStateV3` with log-space `K=4` Truncated BOCPD (`SkillHypothesis` + `StyleHypothesis`), reflective tridiagonal neighbor drift kernel (eliminating `5%` uniform dilution floor), Student-$t$ likelihood using conformal variance, and non-mutating `simulate_hypothetical_skill_posterior`.
   - `algorithm/v3/selector_v3.py`: Implemented `PosteriorSelectorV3` with region-grid table caching (`0.05` behaviour quantization), asymmetric overload chance constraint + minimax fallback transparency (`safe_pool_size == 0 <=> safety_fallback_triggered`), submodular concave archetype coverage, and 3-point Gauss-Hermite $H=2$ closed-loop Blackwell VoI lookahead.
   - `algorithm/v3/bh_brs.py`: Implemented `BhBrsEngine` supporting both `caper-bhbrs-v0.3.0` (`enable_lookahead=True`) and exact matched control `caper-brsec-cal-v0.3.0` (`enable_lookahead=False`).
   - `simulation/outcome_model_v3.py`: Implemented `DecoupledOutcomeModelV3` with independent combat mechanics, perturbed telemetry strain weights (`0.50, 0.22, 0.16, 0.28`, `52s`), `commander*elite` synergy, and alternative target curves (`shifted_linear`, `sigmoid`).
   - `simulation/encounter_runner.py` & `simulation/simulator.py`: Added additive step log provenance (`safe_pool_size`, `rejected_unsafe_count`, `safety_fallback_triggered`, `overload_violation`, `lookahead_voi`, `skill_shift_prob`, `style_shift_prob`, `skill_ci_low`, `skill_ci_high`).
   - `experiments/v3/baselines_v3.py`: Implemented `WarmDLinUCBBaseline` and `WarmFBCABaseline` warm-started cleanly from observable offline telemetry without oracle `true_skill`.
   - `tests/test_bh_brs_v3.py`: Added unit/stability/outlier/fallback/lookahead property tests (`34` total suite tests passing).

3. **Reproducible 30-Seed Experimental Suite (`af92ae2` -> `d26d9d7`):**
   - `experiments/v3/run_v3_suite.py`: Executed full `Exp A–J` suite (`30` seeds `1000..1029`, `960.36 s` runtime), generating `experiments/results_v3/experiment_summary_v3.json`, `seed1000_detailed_logs_v3.csv`, `per_seed_summary_v3.csv`, and 4 summary figures.

4. **CAPER Platform Integration (`5e5520d`):**
   - `algorithm/player_model/profile.py`: Added persistent `bhbrs_belief_state` alongside `brsec_belief_state`.
   - `api/database.py`: Added safe additive `ALTER TABLE encounters ADD COLUMN diagnostics_json TEXT` migration preserving all 43 pre-existing Unity rows in `caper.db`.
   - `api/schemas.py`, `api/state.py`, `api/main.py`: Added versioned algorithm routing (`"bhbrs"`, `"brsec_cal"`, `"brsec"`, `"ccmor"`), default active `caper-bhbrs-v0.3.0`, and full belief/fallback/VoI response metadata.
   - `api/routes/encounter.py`, `api/routes/player.py`, `api/routes/experiments.py`: Routed multi-version generation/completion/telemetry and served full `v3` experiment & EM-IRT calibration payloads cleanly.
   - `dashboard/caper-dashboard/src/api.js`, `App.jsx`: Added algorithm version switcher, skill posterior grid chart, credible bounds & shift probability readout, fallback/safety/VoI badges in Explainability, EM-IRT conformal & risk reliability cards, and updated 30-seed experiment tables (`npm run build` verified cleanly).
   - `tests/test_api_integration.py`: Verified end-to-end persistence and version switching across all 4 algorithm versions (`34 passed in 2.65s`).
