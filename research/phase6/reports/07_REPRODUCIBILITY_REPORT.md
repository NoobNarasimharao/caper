# CAPER Phase 6 — Independent Reproducibility Report

**Artifacts:** [`08_ENVIRONMENT_MANIFEST.json`](file:///E:/CAPER/research/phase6/manifests/08_ENVIRONMENT_MANIFEST.json), [`phase5_repro_check.json`](file:///E:/CAPER/research/phase6/reproducibility/phase5_repro_check.json), [`requirements-phase6-lock.txt`](file:///E:/CAPER/research/phase6/reproducibility/requirements-phase6-lock.txt)

---

## 1. Exact Phase 5 Reproduction Check (Seeds `2000, 2001, 2002`)

Re-executed all **15 methods $\times$ 30 encounters $\times$ 8 players** across 3 seeds (`2000, 2001, 2002`) using Phase 5's unmodified `run_v5_independent_eval` code and compared `9` primary/secondary metrics per method against the committed `experiments/results_v5/independent_50seed_per_seed.csv`:

- **Total metric comparisons:** `405`
- **Maximum absolute difference:** **`1.1102230246251565e-16`** (IEEE-754 float64 machine epsilon)
- **Mismatches $> 10^{-12}$:** **`0`**
- **Elapsed wall time (1 worker):** `59.83 s`

**Verdict:** Phase 5 results are **bit-reproducible** inside the recorded `.venv` environment (CPU-only, zero GPU dependency).

---

## 2. Reproducibility Risk Found: `requirements.txt` Version Drift

Direct comparison of repository [`requirements.txt`](file:///E:/CAPER/requirements.txt) vs. actual installed runtime packages (`pip freeze`, 214 packages):

| Package | `requirements.txt` Spec | Actual `.venv` Version | Match? |
|---|---|---|---|
| `numpy` | `>=1.26.0,<2.3.0` | **`2.5.1`** | **Mismatch** |
| `pandas` | `>=2.2.0,<3.0.0` | **`3.0.5`** | **Mismatch** |
| `pytest` | `>=8.2.0,<9.0.0` | **`9.1.1`** | **Mismatch** |
| `scipy` | `>=1.13.0,<2.0.0` | `1.18.1` | OK |
| `scikit-learn` | `>=1.5.0,<2.0.0` | `1.9.0` | OK |
| `matplotlib` | `>=3.9.0,<4.0.0` | `3.11.1` | OK |
| `fastapi` | `>=0.115.0,<1.0.0` | `0.141.1` | OK |
| `sqlalchemy` | `>=2.0.30,<3.0.0` | `2.0.51` | OK |
| `psutil` | *(omitted)* | **`7.2.2`** | **Missing** |

**Mitigation:** Exact installed versions are captured in `research/phase6/reproducibility/requirements-phase6-lock.txt` and `08_ENVIRONMENT_MANIFEST.json` alongside SHA-256 hashes of all 7 files in `experiments/results_v5/`.

## 3. Excluded Binary / Large Files
Per `.gitignore`, `models/**/*.pkl` (`difficulty_em_irt_v3.pkl`, `difficulty_regressor.pkl`), `datasets/processed/*.csv`, and `caper.db` are local artifacts not tracked in Git. An independent researcher cloning from GitHub must regenerate `difficulty_em_irt_v3.pkl` by running `python models/difficulty_model_v3/train_difficulty_v3.py` (seed `123`) before running Phase 5/6 evaluation scripts.
