# CAPER Phase 6 — Complete Repository Inventory

**Baseline Commit:** `5eedef7460f4d03d0984b081dc88918613b425f0` (`tag: v0.5.0`)  
**Branch:** `research/phase6-submission-readiness`

---

## 1. Python Codebase Inventory (88 `.py` Files)

- **`algorithm/` (37 files):**
  - Historical v1/v2: `caper.py` (CC-MOR v0.1), `brs_ec.py` (BRS-EC v0.2), `config.py`.
  - `algorithm/player_model/` (7): `bayesian_belief.py`, `behaviour.py`, `capability.py`, `confidence.py`, `profile.py`, `telemetry_features.py`.
  - `algorithm/generation/` (13): `archetypes.py`, `composition.py`, `constraints.py`, `candidate_generator.py`, `difficulty_estimator.py`, `behavioural_suitability.py`, `novelty.py`, `context_evaluator.py`, `adaptive_weights.py`, `objective_evaluator.py`, `posterior_selector.py`, `selector.py`.
  - `algorithm/world_model/` (5): `region.py`, `context.py`, `constraints.py`.
  - `algorithm/v3/` (5): `belief_v3.py`, `bh_brs.py`, `difficulty_model_v3.py`, `selector_v3.py`.
  - `algorithm/v4/` (4): `adaptive_bh_brs.py`, `belief_v4.py`, `ood_calibrator.py`.
- **`api/` (14 files):** FastAPI app (`main.py`, `state.py`, `schemas.py`, `database.py`, `study_db.py`, `study_questionnaires.py`, routes: `encounter.py`, `experiments.py`, `player.py`, `playtest.py`, `study.py`, `world.py`).
- **`models/` (4 files):** `models/difficulty_model/train_difficulty.py` (oracle v2 RF), `models/difficulty_model_v3/train_difficulty_v3.py` (non-oracle EM-IRT v3), `models/behaviour_model/evaluate_clustering.py`.
- **`simulation/` (7 files):** `environment.py`, `outcome_model.py`, `outcome_model_v3.py`, `player_agents.py`, `encounter_runner.py`, `simulator.py`.
- **`experiments/` (16 files):** `baselines/generators.py`, `run_all_experiments.py`, `study_analysis/analyze_human_study.py`, `v3/` (`baselines_v3.py`, `run_v3_suite.py`), `v4/` (`run_v4_suite.py`, `tune_stage3_to_5.py`), `v5/` (8 scripts including `audit_em_irt_and_calibration.py`, `run_v5_independent_eval.py`, `run_v5_ablations_and_generalization.py`, `run_v5_scalability_and_quadrature.py`, `run_v5_power_analysis.py`, `generate_v5_figures_and_tables.py`, `reproduce_all_v5.py`, `v5_common.py`).
- **`tests/` (10 files, 43 tests):** `test_api_integration.py`, `test_bh_brs_v3.py`, `test_brs_ec.py`, `test_experiments_and_baselines.py`, `test_generation_and_caper.py`, `test_phase4_study_and_v4.py`, `test_phase5_math_and_audit.py`, `test_player_model.py`, `test_simulation.py`, `test_world_model.py`.

## 2. Database (`caper.db`) Audit (Verified Read-Only)
- Human study tables exist (`participants=0`, `consent_records=0`, `study_sessions=0`, `questionnaire_responses=0`, `withdrawal_records=0`, `algorithm_decisions=0`, `encounter_events=0`, `playtest_ratings=0`).
- Legacy dev records only: `players=1`, `encounters=43`, `questionnaire_definitions=4`, `study_configurations=1`.
- **Conclusion:** Zero genuine human-study data exist in the repository.

## 3. Non-Python Components
- **Frontend:** `dashboard/caper-dashboard/` (React + Vite).
- **Game Engine Prototype:** `unity_game/CAPERGame/` (C# study workflow + telemetry scripts; `unity_build.log` records headless license block `ExitCode: 198`).
- **Historical & Phase 5 Docs/Papers:** `docs/paper/` (Draft 2), `docs/research_v3/`, `docs/research_v4/`, `docs/research_v5/` (23 Markdown files), `paper/` (`CAPER_IEEE_ToG_Anonymous.pdf` & `CAPER_IEEE_ToG_Full.pdf`, 7 pages each, 5 vector figures, 4 LaTeX tables, 27 cited refs in `references.bib`).
- **Phase 5 Artifacts:** `experiments/results_v5/` (7 files, SHA256 hashes recorded in [`08_ENVIRONMENT_MANIFEST.json`](file:///E:/CAPER/research/phase6/manifests/08_ENVIRONMENT_MANIFEST.json)).
