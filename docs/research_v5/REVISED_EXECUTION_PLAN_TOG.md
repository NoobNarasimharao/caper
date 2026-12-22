# CAPER Phase 5 — Revised Execution Plan (IEEE Transactions on Games)

**Date:** 2026-12-22  
**Target Venue:** *IEEE Transactions on Games* (ToG) — Full Paper (Traditional Subscription, \$0 APC, $\le$ 10 pages, \$0 overlength fee)  
**Status:** **PAUSED — Awaiting user approval before launching pending computational suites**

---

## 1. Execution Checkpoint Log (Preserved Work vs. Interrupted & Pending)

### 1.1 Completed & Preserved Work
1. **Complete Repository Audit (`v0.1.0`–`v0.4.0`)**: Audited all four algorithm versions, EM-IRT training, Bayesian inference, K=4 BOCPD, Blackwell VoI, adaptive horizon, concave diversity, OOD calibration, simulation models, Unity scripts, FastAPI/SQLite study DB, React dashboard, Draft 2 LaTeX paper, and prior `docs/research_v3`/`v4` reports.
2. **Code & Mathematical Fixes (All Tested, Preserved):**
   - `algorithm/v3/selector_v3.py` & `algorithm/v4/adaptive_bh_brs.py`: Corrected `_submodular_diversity` docstring (normalized concave coverage marginal score rather than static submodular set function with $(1-1/e)$ guarantee); matched `H=2` and `H=1` candidate pools (`candidate_rank_indices = pool_indices`).
   - `algorithm/v4/adaptive_bh_brs.py`: Added `AdaptiveBhBrsConfig.frozen_v4()` (`cold_or_shift_gated`, `cold_steps_limit=4`, `shift_prob_threshold=0.20`).
   - `algorithm/v4/belief_v4.py`: Added `simulate_hypothetical_skill_posterior` respecting `preserve_anchor`, `anchor_min_log_weight=-7.5`, `streak_hazard_temper`, and `observation_count == 0` local drift `0.0`.
   - `experiments/baselines/generators.py`: Added `update_from_strain` and `sync_profile_after_update` to `ContinuousDDABaseline` so Study Condition A adapts cleanly.
   - `api/study_db.py` & `api/routes/study.py`: Added `raw_telemetry_json` and `composition_json` ORM persistence with safe SQLite `ALTER TABLE` migration; fixed silent Pydantic field-name drop when constructing `EncounterTelemetry` and restored fallback `comp_counts`.
   - `unity_game/CAPERGame/Assets/Scripts/Study/StudyFlowController.cs`: Replaced hardcoded `6/8/1/1` action counts with live `playerController.Telemetry` calls; verified Roslyn C# compilation (`csc.dll`, exit code 0). Interactive Unity Play-mode remains blocked by missing interactive Unity Editor license (`ExitCode: 198`).
   - `tests/test_phase5_math_and_audit.py`: Added 5 Phase 5 verification tests (`43 passed in 7.96s` via `pytest -q`).
3. **Quadrature Diagnostic & Completed Experiment (`experiments/results_v5/`):**
   - `experiments/v5/audit_em_irt_and_calibration.py` **COMPLETED** (duration 3m 05s, exit code 0) -> saved [`experiments/results_v5/em_irt_calibration_audit.json`](file:///E:/CAPER/experiments/results_v5/em_irt_calibration_audit.json):
     - Demonstrated 5-seed (`123, 223, 323, 423, 523`) 44-player heuristic 95% coverage variance (`[0.9923, 0.9692, 0.9615, 0.9769, 0.8692]`, mean `0.9538`), proving the reported `99.23%` on seed `123` is a small-sample (`N=130` encounters from `10` players) artifact.
     - Verified 120-player large-cohort convergence: heuristic 95% cov `0.9544` (width `0.1830`, ECE `0.0250`, Brier `0.0246`, NLL `-1.6864`) vs exact split-conformal cov `0.9687` (width `0.1972`, ECE `0.0308`).
     - Discovered **constant-initialization sign-flip non-identifiability** ($r = -0.9491$) and **skewed-cohort degradation** under `rank_uniform` anchoring ($r = 0.5074$ on saved model vs `0.8772` under `mean_var_affine`).
4. **Verified Literature Bibliography:** All core DOIs/metadata verified via web search (González-Duque et al. 2021, Adams & MacKay 2007, Yannakakis & Togelius 2011, Kozma et al. 2021, Russac et al. 2019, Blackwell 1953, Fel'dbaum 1960/1961, Bock & Aitkin 1981, Lei et al. 2018, Nemhauser et al. 1978, Charnes & Cooper 1959, Rainforth et al. 2024, Russo & Van Roy 2018, Hunicke 2005, Zohaib 2018, Togelius et al. 2011, Li et al. 2010, Sui et al. 2015, Gravina et al. 2019, Carbonell & Goldstein 1998, Vovk et al. 2005, Chaloner & Verdinelli 1995, Thompson 1933, Smith & Mateas 2011, IJsselsteijn et al. 2013, Booth 2009, Kaelbling & Lozano-Pérez 2013).
5. **Dual-Version IEEE ToG Manuscript Scaffolding:** Created shared LaTeX template (`paper/manuscript_body.tex`) with dual wrappers `paper/CAPER_IEEE_ToG_Anonymous.tex` and `paper/CAPER_IEEE_ToG_Full.tex`, verified `IEEEtran.cls` availability in MiKTeX, and created `paper/references.bib`.

### 1.2 Smoke Test Failures Resolved & Cancelled Task Record
1. **Smoke Tests Failed & Fixed During Script Preparation:**
   - `experiments/v5/v5_common.py` initial import failure: referenced nonexistent `algorithm.models` & `algorithm.player_model.telemetry` paths -> **FIXED** to `algorithm.generation.archetypes`, `algorithm.generation.composition`, `algorithm.world_model.context`, and `algorithm.player_model.telemetry_features`; replaced non-existent `_build_bandit_context_features` with clean inheritance from `WarmDLinUCBBaseline`; added `.predict()` and `.suitability()` on `V3DifficultyEstimatorAdapter`; replaced `env.config` with `CaperConfig()`.
   - `experiments/v5/run_v5_independent_eval.py` smoke test: `CompositionConstraintEngine()` missing `library` arg -> **FIXED** to `CompositionConstraintEngine(env.library)`. Re-tested 1 seed (`5` steps, all `15` methods) -> **`EVAL SMOKE OK: 15`**.
   - `experiments/v5/run_v5_ablations_and_generalization.py` (`task-314`, 43s): Ablation 1-seed smoke test **PASSED (`ABL OK: 10`)**; Generalization smoke test failed with `FrozenInstanceError` inside `HeavyTailOutcomeModel.simulate` when mutating `out.actual_experienced_difficulty` -> **FIXED** via `dataclasses.replace(out, telemetry=replace(...), actual_experienced_difficulty=new_actual)`. *(Note: post-fix generalization smoke test not yet re-run because experiments were paused per user request.)*
2. **Safely Cancelled Task:**
   - `task-323`: `.\.venv\Scripts\python.exe experiments\v5\run_v5_independent_eval.py --workers 6` — safely killed via `manage_task(kill)` on `2026-12-22`. No partial outputs written to `experiments/results_v5/` (CSV/JSON are written only upon completion).

### 1.3 Pending Computational Experiments & Deliverables (Paused Until User Approval)
1. Smoke-test post-fix `_run_gen_seed(2100)` (`run_v5_ablations_and_generalization.py`) and `run_v5_scalability_and_quadrature.py`.
2. Run **50-seed Independent Evaluation** (`experiments/v5/run_v5_independent_eval.py --workers 6` -> `independent_50seed_benchmark.json`, `independent_50seed_per_seed.csv`).
3. Run **50-seed Single-Component Ablations + 20-seed Simulator Generalization** (`experiments/v5/run_v5_ablations_and_generalization.py --workers 6` -> `ablation_50seed_results.json`, `generalization_20seed_results.json`).
4. Run **Quadrature Sweep & Controlled Latency/Scalability Benchmarks** (`experiments/v5/run_v5_scalability_and_quadrature.py` -> `scalability_and_quadrature.json`).
5. Run **Statistical Power & $T \in \{6, 12, 24\}$ Condition-Length Analysis** (`experiments/v5/run_v5_power_analysis.py` -> `power_analysis_results.json`).
6. Run **Publication Figure & LaTeX Table Generation** (`experiments/v5/generate_v5_figures_and_tables.py` -> 5 vector PDF/PNG figures + 4 `.tex` tables).
7. Write **22 Phase 5 Research Reports** under `docs/research_v5/`.
8. Author and compile **Dual IEEE ToG Journal PDFs** (`paper/CAPER_IEEE_ToG_Anonymous.pdf` and `paper/CAPER_IEEE_ToG_Full.pdf`) strictly $\le$ 10 pages, and update single-command reproducibility driver + verification checks (`pytest`, `npm run build`, C# build).

---

## 2. Roadmap Changes: IEEE CoG $\rightarrow$ IEEE Transactions on Games (ToG)

| Dimension | Previous Target (IEEE CoG) | New Target (IEEE Transactions on Games) |
|---|---|---|
| **Document Class** | `\documentclass[conference]{IEEEtran}` | `\documentclass[journal]{IEEEtran}` |
| **Page Limit (Fee-Free)** | 8 pages hard limit (incl. refs) | **10 pages hard limit** (incl. refs & author bios; excl. online supp.) |
| **Overlength Charges** | Not permitted at CoG | **\$200 USD/page** over 10 pages (must strictly avoid given ₹1,000 budget!) |
| **Publication Fee** | Registration fee | **Traditional hybrid model: \$0 APC**; voluntary \$110/p is strictly optional |
| **Peer Review Model** | Double-anonymous | **Double-anonymous** via ScholarOne (`transactions.games`), plus Anonymous 4OpenScience link |
| **Dual Deliverables** | Single `main.tex` | Shared `manuscript_body.tex` building **`CAPER_IEEE_ToG_Anonymous.pdf`** and **`CAPER_IEEE_ToG_Full.pdf`** |
| **Scope & Positioning** | Simulation + prototype paper | Full **simulation-based journal manuscript**; human crossover protocol + power analysis framed explicitly as **Future Work & Limitations** (no fabricated human data) |
| **Required ToG Disclosures** | Double-anonymous rules | IEEE PSPB AI-use disclosure (in Full Acknowledgments; stripped/anonymized if required or placed in ToG disclosure form) + ToG Supplementary Artifact package |

---

## 3. Revised Execution Order (Upon User Approval)

1. Verify single-seed generalization & scalability smoke runs (fast, ~20s).
2. Run sequential uncontended full suites:
   - `run_v5_independent_eval.py --workers 6`
   - `run_v5_ablations_and_generalization.py --workers 6`
   - `run_v5_scalability_and_quadrature.py` (uncontended single-process + API latency)
   - `run_v5_power_analysis.py`
3. Generate all 5 vector figures (`paper/figures/`) and 4 LaTeX tables (`paper/tables/`).
4. Write all 22 research audit reports under `docs/research_v5/`.
5. Complete `paper/manuscript_body.tex` using exact experimental outputs, compile both `CAPER_IEEE_ToG_Anonymous.pdf` and `CAPER_IEEE_ToG_Full.pdf` via `pdflatex + bibtex`, verify $\le 10$ pages on **both** PDFs (zero mandatory fees!), verify PDF metadata anonymization on `Anonymous.pdf`, and verify full test suite + dashboard build + reproducibility bundle.
