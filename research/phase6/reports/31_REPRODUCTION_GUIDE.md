# CAPER Phase 6 — Reproduction Guide

## 1. Environment Setup
- **Reference Platform:** Windows 11 (`10.0.26300`), Python `3.14.7`, 16 logical CPU cores, `7.73 GB` RAM (CPU-only).
- **Exact Lock File:** Use [`research/phase6/reproducibility/requirements-phase6-lock.txt`](file:///E:/CAPER/research/phase6/reproducibility/requirements-phase6-lock.txt) (NOT loose legacy `requirements.txt`, which lists outdated upper bounds for `numpy`, `pandas`, and `pytest` and omits `psutil`).

## 2. Regenerating Excluded Offline Model Artifacts
```powershell
.\.venv\Scripts\python.exe models\difficulty_model_v3\train_difficulty_v3.py
```

## 3. Reproducing Phase 5 & Phase 6 Checks
```powershell
# 1. Automated tests (48 tests: 43 baseline + 5 Phase 6 invariants)
.\.venv\Scripts\python.exe -m pytest -q

# 2. Exact Phase 5 deterministic subset check (max diff <= 1.11e-16)
.\.venv\Scripts\python.exe research\phase6\reproducibility\verify_phase5_repro.py

# 3. Independent unrounded statistical reanalysis
.\.venv\Scripts\python.exe research\phase6\statistics\reanalyze_phase5_stats.py

# 4. Mathematical & numerical boundary checks
.\.venv\Scripts\python.exe research\phase6\mathematics\verify_math_boundaries.py

# 5. Citation cross-verification
.\.venv\Scripts\python.exe research\phase6\literature\verify_citations.py

# 6. Preregistered 30-seed falsification suite (seeds 3000..3029)
.\.venv\Scripts\python.exe research\phase6\experiments\run_phase6_falsification.py --workers 6

# 7. Disjoint 10-seed hyperparameter sensitivity sweep (seeds 3100..3109)
.\.venv\Scripts\python.exe research\phase6\robustness\run_phase6_sensitivity.py
```

## 4. Compiling Dual Phase 6 IEEE ToG PDFs
```powershell
cd research\phase6\manuscript
pdflatex CAPER_Phase6_ToG_Anonymous.tex
bibtex CAPER_Phase6_ToG_Anonymous
pdflatex CAPER_Phase6_ToG_Anonymous.tex
pdflatex CAPER_Phase6_ToG_Anonymous.tex
```
Repeat identically for `CAPER_Phase6_ToG_Full.tex`.
