# Reproducibility Guide (`CAPER Phase 3 / v0.3.0`)

This guide provides deterministic reproduction commands for every artifact across Draft 1 (`CC-MOR`), Draft 2 (`BRS-EC`), and Phase 3 (`BH-BRS` / `BRS-EC-Cal`).

---

## 1. Environment & Dependency Setup

```powershell
# From workspace root E:\CAPER
e:\CAPER\.venv\Scripts\python.exe --version
e:\CAPER\.venv\Scripts\python.exe -m pip list
```

Core dependencies: `numpy`, `scipy`, `pandas`, `scikit-learn`, `fastapi`, `sqlalchemy`, `pydantic`, `matplotlib`, `pytest`.

---

## 2. Preserving Legacy Draft 1 & Draft 2 Baselines

Git branch history tracks exact separation:
- `main`: Preserves Draft 1 (`CC-MOR`, `caper-v0.1.0`), Draft 2 (`BRS-EC`, `caper-brsec-v0.2.0`), `experiments/results/experiment_summary.json`, `models/difficulty_model/difficulty_regressor.pkl`, and all historical audits (`docs/audit/`, `docs/audit_v2/`, `docs/paper/`).
- `research/phase3-bhbrs`: Implements all Phase 3 non-circular training, decoupled simulations, tests, and v3 experiments without modifying legacy artifacts.

To reproduce legacy Draft 2 benchmarks untouched:
```powershell
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\experiments\run_all_experiments.py
```

---

## 3. Reproducing Phase 3 Non-Circular Training & Experiments

### Step 1: Unsupervised EM-IRT Difficulty Model & Split-Conformal Calibration
```powershell
e:\CAPER\.venv\Scripts\python.exe -m models.difficulty_model_v3.train_difficulty_v3
```
- **Outputs:**
  - `models/difficulty_model_v3/difficulty_em_irt_v3.pkl`
  - `models/difficulty_model_v3/em_irt_metrics_v3.json`
  - `datasets/processed/observable_offline_cohort_v3.csv` (strictly observable features, zero oracle `true_skill`)

### Step 2: Unit, Stability, Identifiability, and Integration Tests
```powershell
e:\CAPER\.venv\Scripts\python.exe -m pytest -v
```

### Step 3: Full 30-Seed Phase 3 Validation Suite (Experiments A–J)
```powershell
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\experiments\v3\run_v3_suite.py --seeds 30 --encounters 30 --start-seed 1000
```
- **Deterministic Seed Map:**
  - Seed `123`: Offline observable cohort (`44` players × `25` encounters, zero oracle labels).
  - Seed `500`: Pre-evaluation development check only (`not included in test suite`).
  - Seeds `1000..1029`: Main 30-seed test benchmark (`8` archetypes × `30` encounters = `7,200` encounters/method).
- **Outputs (`experiments/results_v3/`):**
  - `experiment_summary_v3.json` (complete Exp A–J summary, statistics, hardware provenance, git SHA)
  - `seed1000_detailed_logs_v3.csv` (encounters across all `14` methods for Seed `1000`)
  - `per_seed_summary_v3.csv` (`30` × `14` paired seed aggregates)
  - `plots/v3_baseline_comparison.png`, `v3_diversity_flow_pareto.png`, `v3_ablation_study.png`, `v3_risk_calibration.png`

---

## 4. Platform Verification (FastAPI + React Dashboard)

```powershell
# Start API
e:\CAPER\.venv\Scripts\uvicorn api.main:app --reload --port 8000

# Build / Run Dashboard
cd e:\CAPER\dashboard\caper-dashboard
npm run build
npm run dev
```
