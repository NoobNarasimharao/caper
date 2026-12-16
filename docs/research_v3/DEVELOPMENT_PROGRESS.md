# Phase 3 Development & Validation Progress Log

**Target Architecture:** `BH-BRS (caper-bhbrs-v0.3.0)` + matched $H=1$ control `BRS-EC-Cal (caper-brsec-cal-v0.3.0)`  
**Preserved Baselines:** `CC-MOR (caper-v0.1.0)`, `BRS-EC (caper-brsec-v0.2.0)`

---

## Stage Tracker

- [x] **Stage 1:** Read all nine `docs/audit_v2/` audit documents and inspected repository, simulator, API, DB, tests, Unity scripts, and React dashboard (`e:\CAPER` has no `.git` repo; all existing Draft 1 & Draft 2 code, datasets, models, and `experiment_summary.json` confirmed intact).
- [x] **Stage 2:** Created `AUDIT_IMPLEMENTATION_MATRIX.md` classifying every finding (`P0`, `P1`, `P2`, `P3`, `Rejected`).
- [x] **Stage 3:** Created `AUDIT_RESOLUTION_REPORT.md` resolving likelihood double-counting, CI coverage vs. RF variance, target linearity vs. decoupled simulator testing, and fallback transparency.
- [ ] **Stage 4:** Preserve existing algorithm versions cleanly via versioned `v3` namespaces (`models/difficulty_model_v3/`, `algorithm/v3/`, `simulation/outcome_model_v3.py`, `experiments/v3/`).
- [ ] **Stage 5:** Train & conformally calibrate non-circular EM-IRT difficulty model (zero oracle `true_skill` labels); implement `BH-BRS` and matched `BRS-EC-Cal`.
- [ ] **Stage 6:** Write comprehensive unit, numerical-stability, regression, and integration tests; verify with `pytest`.
- [ ] **Stage 7:** Build decoupled combat simulator + warm-started baseline parity (`FBCA-Warm`, `D-LinUCB-Warm`).
- [ ] **Stage 8:** Execute full 30-seed experimental suite (`Exp A`–`Exp J`) and collect calibrated CSV/JSON metrics and figures.
- [ ] **Stage 9:** Perform statistical validation (Holm-Bonferroni, Cliff's delta, bootstrap CIs) and causal `H=2` vs. `H=1` ablation analysis.
- [ ] **Stage 10:** Integrate versioned `BH-BRS` and `BRS-EC-Cal` into FastAPI backend, SQLite, and React dashboard while preserving `Unity`, `BRS-EC`, and `CC-MOR`.
- [ ] **Stage 11:** Complete all 20 required documents in `docs/research_v3/`.
- [ ] **Stage 12:** Produce Final Research Verdict (Section 20 Q&A) and verify all deliverables.
