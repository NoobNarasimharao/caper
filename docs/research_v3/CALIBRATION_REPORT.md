# Uncertainty, Confidence & Risk Calibration Report (`v3`)

This report audits three layers of uncertainty across CAPER v3: (1) Offline EM-IRT surrogate intervals, (2) Online Bayesian skill credible intervals, and (3) Predictive asymmetric overload risk probabilities (`Exp G`).

---

## 1. Surrogate Model Split-Conformal Calibration (`em_irt_metrics_v3.json`)

- **Group-Separated Data (`seed=123`):** `25` train players, `9` unseen validation players (`calibration split`), `10` unseen held-out test players (`zero true_skill access`).
- **Validation Calibration (`N_val = 9` players, remaining encounters 12..24):**
  - Raw Random Forest inter-tree std empirical 95% coverage: **`85.47%`** (under-covering, confirming Draft 2 audit findings).
  - Conformal fitted parameters: **`rf_scale = 1.36`**, calibrated observation noise **`obs_noise_sigma = 0.035`** (replacing heuristic `0.09`).
  - Calibrated validation coverage: **`96.58%`**.
- **Held-Out Unseen Test Players (`10` players):**
  - `test_mae = 0.0467`, `test_rmse = 0.0699`, `test_r2 = 0.9306`, latent rank-anchored skill Pearson correlation `r = 0.9117`.
  - Raw RF test coverage: `92.31%`; Conformal test coverage: `99.23%`.

---

## 2. Closed-Loop Credible Interval Calibration (`Exp B` & `Exp F`)

| Evaluation Regime | Method | Empirical 95% CI Cov | Mean 95% CI Width | Skill MAE | Diagnosis |
|---|---|---|---|---|---|
| Original Sim (`30` seeds) | `BRS-EC (Draft 2)` | `99.96%` | `0.5279` | `0.0454` | Severe under-confidence (5%/step uniform dilution) |
| Original Sim (`30` seeds) | `BRS-EC-Cal (H=1)` | `89.25%` | `0.4188` | `0.0744` | Width `-20.7%` narrower; mild under-coverage from EM-IRT latent offset |
| Original Sim (`30` seeds) | **`BH-BRS (H=2)`** | **`90.83%`** | **`0.4118`** | **`0.0711`** | Tightest well-calibrated interval (`width -22.0%` vs Draft 2) |
| Decoupled Shifted (`30` seeds) | `BH-BRS (H=2)` | **`92.22%`** | `0.4593` | `0.0759` | Naturally widens when strain weights decouple |
| Unseen 6 Profiles (`15` seeds) | `BH-BRS (H=2)` | **`97.36%`** | `0.4867` | **`0.0702`** | Reliable out-of-distribution generalization vs Draft 2 (`99.91%`, width `0.6390`) |
| Unseen 6-Arch Catalog (No ML) | `BH-BRS (H=2)` | `66.17%` | `0.4363` | `0.1748` | **Unaddressed gap:** Heuristic fallback std (`0.085`) under-covers brand-new enemy archetypes |

---

## 3. Asymmetric Overload Risk Calibration Curve (`Exp G`, `2,400` Encounters)

| Predicted Overload Prob Bin $R_{\text{over}}$ | Sample Count | Mean Predicted Prob | Observed Overload Rate (`actual > ideal + 0.25`) | Notes |
|---|---|---|---|---|
| `[0.00, 0.05)` | `1,451` | `0.0110` | `0.0041` | Very tightly controlled low-risk zone |
| `[0.05, 0.12)` | `549` | `0.0857` | `0.0419` | Conservative by `~2x` (`safe margin`) |
| `[0.12, 0.20)` | `383` | `0.1557` | `0.0836` | Upper safe tier well below threshold (`20%`) |
| `[0.20, 1.00)` *(Fallback triggered)* | `17` | `0.2414` | `0.0000` | Minimax fallback cleanly contained overload on all 17 fallback steps |

- **Overall `Exp G` Overload Violation Rate:** **`2.54%`** (`0.0254`)
- **Overall Safety Fallback Rate:** **`0.71%`** (`0.0071`) across 2,400 encounters (`0.60%` across 7,200 encounters in Exp D) — down from `50.42%` in Draft 2!
- **Expected Calibration Error (ECE):** **`0.0274`** (conservative calibration: predicted overload upper-bounds actual overload risk across every bin!).
