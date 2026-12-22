# CAPER Phase 5 Reproducibility Guide

**Scope:** Complete instructions and manifests to independently reproduce every mathematical audit, 50-seed evaluation table, ablation, generalization stress test, calibration curve, latency benchmark, vector figure, and IEEE Transactions on Games PDF.

---

## 1. Environment & Dependencies

- **Validated OS / Python:** Windows 11 (`10.0.26300`), Python `3.14.7`, virtual environment `.venv`, 16 logical CPU cores, `7.73 GB` RAM (CPU-only; no GPU required).
- **Dependencies:** Recorded in [`requirements.txt`](file:///E:/CAPER/requirements.txt) (`numpy`, `scipy`, `scikit-learn`, `pandas`, `matplotlib`, `pytest`, `fastapi`, `sqlalchemy`, `psutil`, `uvicorn`).
- **LaTeX Compiler (Optional, for PDF build):** MiKTeX (`pdflatex` + `bibtex` with `IEEEtran.cls`).

---

## 2. Seed Manifests & Historical Isolation

| Experiment Stage | Script | Seed Range | Output Artifact | Historical Data Touched? |
|---|---|---|---|---|
| **Offline EM-IRT Surrogate (Preserved)** | [`train_difficulty_v3.py`](file:///E:/CAPER/models/difficulty_model_v3/train_difficulty_v3.py) | `123` | `models/difficulty_model_v3/difficulty_em_irt_v3.pkl` | Read-only (preserved) |
| **EM-IRT & Calibration Multi-Seed Audit** | [`audit_em_irt_and_calibration.py`](file:///E:/CAPER/experiments/v5/audit_em_irt_and_calibration.py) | `123,223,323,423,523`, `901`, `950..1001`, `990` | [`em_irt_calibration_audit.json`](file:///E:/CAPER/experiments/results_v5/em_irt_calibration_audit.json) | None |
| **50-Seed Independent Benchmark** | [`run_v5_independent_eval.py`](file:///E:/CAPER/experiments/v5/run_v5_independent_eval.py) | `2000..2049` (50 seeds $\times$ 8 players $\times$ 30 enc.) | [`independent_50seed_benchmark.json`](file:///E:/CAPER/experiments/results_v5/independent_50seed_benchmark.json) | None |
| **50-Seed Ablations & 20-Seed Generalization** | [`run_v5_ablations_and_generalization.py`](file:///E:/CAPER/experiments/v5/run_v5_ablations_and_generalization.py) | `2000..2049` (abl.), `2100..2119` (gen.) | [`ablation_50seed_results.json`](file:///E:/CAPER/experiments/results_v5/ablation_50seed_results.json), [`generalization_20seed_results.json`](file:///E:/CAPER/experiments/results_v5/generalization_20seed_results.json) | None |
| **Quadrature & Interleaved Latency/API** | [`run_v5_scalability_and_quadrature.py`](file:///E:/CAPER/experiments/v5/run_v5_scalability_and_quadrature.py) | `42`, `5000..5011`, `3000` | [`scalability_and_quadrature.json`](file:///E:/CAPER/experiments/results_v5/scalability_and_quadrature.json) | None |
| **Power & $T \in \{6,12,24\}$ Verification** | [`run_v5_power_analysis.py`](file:///E:/CAPER/experiments/v5/run_v5_power_analysis.py) | `2200..2219` | [`power_analysis_results.json`](file:///E:/CAPER/experiments/results_v5/power_analysis_results.json) | None |

---

## 3. Single-Command Full Reproduction

Run tests, all Phase 5 benchmarks, figure generation, and LaTeX table generation cleanly using [`reproduce_all_v5.py`](file:///E:/CAPER/experiments/v5/reproduce_all_v5.py):

```powershell
.\.venv\Scripts\python.exe experiments\v5\reproduce_all_v5.py --workers 6
```

To compile both *IEEE Transactions on Games* PDFs (`CAPER_IEEE_ToG_Anonymous.pdf` and `CAPER_IEEE_ToG_Full.pdf`):

```powershell
cd paper
pdflatex CAPER_IEEE_ToG_Anonymous.tex
bibtex CAPER_IEEE_ToG_Anonymous
pdflatex CAPER_IEEE_ToG_Anonymous.tex
pdflatex CAPER_IEEE_ToG_Anonymous.tex

pdflatex CAPER_IEEE_ToG_Full.tex
bibtex CAPER_IEEE_ToG_Full
pdflatex CAPER_IEEE_ToG_Full.tex
pdflatex CAPER_IEEE_ToG_Full.tex
```

---

## 4. Security & Privacy Compliance

- No credentials, API secrets, or personal human-participant records are committed.
- Formal human data collection remains strictly disabled (`formal_collection_enabled = False`).
- Live FastAPI endpoint latency benchmarks run against ephemeral `tempfile.TemporaryDirectory` SQLite databases and leave `caper.db` untouched.
