# Experiment Reproducibility & Integrity Audit (`caper-brsec-v0.2.0`)

This document independently verifies the experimental artifacts, logs, scripts, database records, and statistical claims supporting Draft 2 (`BRS-EC`). Every figure below was checked against `experiments/results/experiment_summary.json`, `experiments/results/baseline_simulation_logs.csv`, `models/difficulty_model/difficulty_metrics.json`, `caper.db`, `pytest`, and read-only Python probes executed against the current repository.

---

## 1. Verification Matrix: Draft 2 PDF Claims vs. Actual Artifacts

| Claim in Draft 2 (`CAPER_Conference_Paper.pdf`) | Verified Value in Repository Artifacts | Status | Critical Audit Note |
| :--- | :--- | :--- | :--- |
| `30` independent seeds (`1000..1029`), `8` archetypes, `30` encounters/player = `7,200` encounters/method | Confirmed in `experiment_summary.json` (`n_seeds=30`, `n_encounters_per_player=30`, `n_archetypes=8`, total runtime `461.54 s`) | Verified | `Fixed Baseline` and `Random Constrained` generate `7,200` encounters, and all 10 baselines + 7 ablations run across identical seeds and archetype trajectories. |
| BRS-EC full difficulty mismatch `0.1817 ± 0.0082`, 95% CI `[0.1788, 0.1846]` | Exact match in `experiment_summary.json` | Verified | However, 40% of archetype-level gains come from `Continuous DDA` failing on low-skill players (`D, E, H`); in seed `1000`, `Continuous DDA` beats BRS-EC on archetypes `B`, `C`, and `F`. |
| Cold-start `0.2111`, Flow-hit `0.4814`, Catastrophic mismatch `0.2968` | Exact match in `experiment_summary.json` | Verified | `29.68%` catastrophic mismatch (`|D - D_ideal| > 0.25`) remains large because `50.42%` of BRS-EC steps hit the fallback safe-pool (`65.62%` in steps `0–3`), especially in `village_outskirts` (`48.15%` catastrophic mismatch in seed `1000`). |
| Skill MAE `0.0471`, Behaviour MAE `0.1238`, 95% CI coverage `0.9996` | Exact match in `experiment_summary.json` | Verified (Flawed Metric) | `99.96%` coverage on a nominal `95%` CI means severe **under-confidence / over-coverage**: seed `1000` shows mean `skill_std = 0.1337` (mean CI width `0.524` on a `[0,1]` domain!), inflating safe-set failure rates. |
| Wilcoxon signed-rank `p = 1.8626e-9`, Holm $p \le 1.0058 \times 10^{-7}$, Cliff's $\delta = -1.0$ vs all `9` baselines | Exact match in `experiment_summary.json` | Verified (Over-interpreted) | Comparisons treat seed-level means (`N=30` paired seeds) against baselines where `FBCA`, `Shared LinUCB`, `D-LinUCB`, and `Continuous DDA` lack offline pre-training equivalent to BRS-EC's `900`-row `MLDifficultyModel`. |
| Random Forest (`MAE 0.0459`, `RMSE 0.0752`, `R² 0.9325`) vs Gradient Boosting (`MAE 0.0434`, `RMSE 0.0736`, `R² 0.9352`) | Exact match in `models/difficulty_model/difficulty_metrics.json` (`900` rows in `difficulty_training_dataset.csv`, `GroupShuffleSplit` test group of `9` unseen players) | Verified (Circularity Warning) | RF was chosen over slightly more accurate GBR because tree variance provides heuristic uncertainty (`mean_std = 0.0477`, `mean_err = 0.0459`, Spearman $\rho = 0.54$, $p = 0.0$, empirical `95%` RF coverage `0.8889`). Crucially, offline training labels use **oracle `true_skill`** alongside `actual_difficulty`. |
| Removing `History Novelty` improves full difficulty mismatch (`0.1729` vs `0.1817`, Holm $p = 5.59 \times 10^{-8}$) | Exact match in `experiment_summary.json` | Verified | Proves myopic diversity scoring actively fights difficulty suitability on every encounter rather than harmonizing over multiple steps. |
| Adding greedy InfoRatio (`Safe-IDER`) yields `0.1823` mismatch (`p_holm = 0.458` vs BRS-EC) | Exact match in `experiment_summary.json` | Verified | Shows naive one-step active exploration does not outperform myopic BRS-EC, motivating finite-horizon sequential planning instead of greedy BALD/InfoRatio bonuses. |
| Uninstrumented CPU latency `2.933 ms` mean / `2.032 ms` median / `6.600 ms` p95 / `7.529 ms` max (`400` calls), traced `28.393 ms`, peak memory `1911.12 KB` | Exact match in `experiment_summary.json`; baseline table mean `3.549 ms` | Verified | Fast enough (`< 4 ms` uninstrumented) to afford a tightly pruned finite-horizon (`H=2`) lookahead without breaking real-time game frame budgets. |
| Live Unity integration latency (`33.46 ms` mean / `43` DB rows, all `4` regions) | Verified directly via `sqlite3` on `caper.db`: `unity_player_01` has `43` encounters (`42` completed), all `4` regions present, `mean generation_latency_ms = 33.464 ms` (`first 41 mean = 34.298 ms`) | Verified (Scope Distinction) | `generation_latency_ms` in `caper.db` measures FastAPI server endpoint processing time (inference + DB read/write), **not** end-to-end Unity HTTP client round-trip time (`CaperClient.cs` does not record client RTT). |
| Test suite health | Executed `e:\CAPER\.venv\Scripts\python.exe -m pytest`: `30 passed in 2.56s` | Verified | Functional regression tests pass cleanly without error. |

---

## 2. Deep-Dive Audit Findings

### 2.1 Seed-1000 Archetype & Region Disaggregation (`baseline_simulation_logs.csv`)

Aggregate 30-seed means obscure dramatic heterogeneity across archetypes and regions. Inspecting `seed=1000` directly yields:

| Archetype | BRS-EC Mismatch | Continuous DDA | FBCA | Shared LinUCB | CC-MOR | Key Takeaway |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `A_high_cap_aggressive` | **0.2827** | 0.2870 | 0.2875 | 0.3164 | 0.3287 | Near-tie among top 3 (`0.2827–0.2875`). |
| `B_high_cap_defensive` | 0.2735 | **0.2679** | 0.2883 | 0.2903 | 0.2959 | **Continuous DDA beats BRS-EC.** |
| `C_medium_cap_balanced` | 0.1799 | **0.1636** | 0.2168 | 0.2051 | 0.2277 | **Continuous DDA beats BRS-EC.** |
| `D_low_cap_aggressive` | **0.0507** | 0.1665 | 0.2080 | 0.1954 | 0.2805 | BRS-EC excels (`skill_mae`: `0.0449` vs DDA `0.4801`). |
| `E_low_cap_defensive` | **0.0504** | 0.1533 | 0.1837 | 0.2165 | 0.2689 | BRS-EC excels (`skill_mae`: `0.0614` vs DDA `0.4547`). |
| `F_medium_cap_evasive` | 0.2250 | **0.2064** | 0.2108 | 0.2265 | 0.2402 | **Both DDA and FBCA beat BRS-EC.** |
| `G_high_cap_evasive_res` | **0.3014** | 0.3210 | 0.3163 | 0.3176 | 0.3520 | Narrow lead over FBCA & Shared LinUCB. |
| `H_low_cap_balanced` | **0.0634** | 0.1681 | 0.2602 | 0.2580 | 0.2851 | BRS-EC excels (`skill_mae`: `0.0290` vs DDA `0.5317`). |

- **Regional disparity (Seed 1000, BRS-EC):**
  - `rocky_mountains`: `actual=0.5783`, `ideal=0.6350`, mismatch `0.1464`, catastrophic `14.58%`, tail risk `0.1909`.
  - `ancient_ruins`: `actual=0.5157`, `ideal=0.5781`, mismatch `0.1541`, catastrophic `16.67%`, tail risk `0.2109`.
  - `northern_forest`: `actual=0.3622`, `ideal=0.5225`, mismatch `0.2009`, catastrophic `27.78%`, tail risk `0.3818`.
  - `village_outskirts`: `actual=0.3026`, `ideal=0.4946`, mismatch `0.2064`, catastrophic **`48.15%`**, tail risk `0.3508`.

Why does `village_outskirts` have `48.15%` catastrophic mismatch and `northern_forest` `27.78%`? Because `village_outskirts` has only `9` valid regional compositions and `northern_forest` has `11` (all comparatively low-threat), so medium/high-skill players (`ideal = 0.49–0.64`) **cannot physically reach `D_ideal`** inside starter zones regardless of algorithm—making symmetric constraint enforcement pointless and highlighting the asymmetry between starter-zone ease vs. mid/late-zone overload.

### 2.2 Baseline Fairness & Information Asymmetry Audit

In `experiments/baselines/generators.py`, baselines operate under **unequal prior knowledge**:

1. **BRS-EC & CC-MOR & Fixed-MOO & Pareto Knee** leverage the pre-trained `MLDifficultyModel` (`difficulty_training_dataset.csv`, `900` trajectories) trained offline with ground-truth simulator `true_skill`.
2. **FBCA, Shared LinUCB, D-LinUCB, Continuous DDA** receive **zero offline warm-start** from those `900` simulator encounters: `FBCA` starts with an empty GP (`20`–`30` runtime encounters total per episode), and `LinUCB`/`D-LinUCB` start with $I$-initialized ridge weights.
3. Consequently, BRS-EC gets a massive **900-sample offline structural head start** over its strongest Bayesian (`FBCA`) and bandit (`D-LinUCB`) competitors. A scientifically fair comparison requires either:
   - Offline pre-training `FBCA` / `LinUCB` / `D-LinUCB` on the same `900` offline records (projected to observable features only), **and**
   - Removing oracle `true_skill` labels from `BRS-EC`'s own offline training pipeline via latent EM/IRT calibration.

### 2.3 Simulator Circularity & Observation-Model Coupling

Inspecting `simulation/outcome_model.py`, `algorithm/player_model/telemetry_features.py`, and `experiments/run_all_experiments.py` reveals two subtle couplings:

1. **Strain Formula Coupling:**
   - The simulator synthesizes `health_loss`, `resource_spent`, `duration_s`, `defeat` from `actual_difficulty`, and BRS-EC's telemetry feature extractor maps those exact four quantities (`0.42*hl + 0.28*res + 0.25*clip(dur/65) + 0.25*fail`) back into $y_t$.
   - Testing robustness by perturbing observation weights to `(0.55, 0.20, 0.15, 0.35)` with `dur/45.0` yields `mean |y_exact - y_perturbed| = 0.0219` (max `0.1043`). While `Exp 9` in `experiment_summary.json` includes a `simulator_assumption_sweep` over `(0.10, 0.20)` to `(0.22, 0.30)` showing BRS-EC stays stable (`0.1872 -> 0.1800`), the strain mapping weights themselves were never decoupled in the baseline evaluation.
2. **Monotonicity & Unseen-Player Generalization:**
   - Across all `92` valid regional compositions, `MLDifficultyModel` exhibits `0/92` non-monotonic upward difficulty bumps `> 0.01` as skill rises from `0.0` to `1.0`. On `9` held-out players (`GroupShuffleSplit`), `RF` uncertainty correlates meaningfully with error (Spearman $\rho = 0.54$, $p = 0.0$), yet empirical `95%` RF prediction-interval coverage is `0.8889` (`< 95%`), whereas BRS-EC's posterior skill CI coverage is `0.9996` (`> 99.9%`). Thus uncertainty calibration is inconsistent across model layers.

### 2.4 Why Removing History Novelty Improves Difficulty Mismatch (`0.1729` vs `0.1817`)

- `Full BRS-EC`: mismatch `0.1817`, catastrophic `0.2968`, consecutive similarity `0.6801`, unique/player `9.729`.
- `w/o History Novelty`: mismatch **`0.1729`** (Holm $p = 5.59 \times 10^{-8}$), catastrophic **`0.2744`**, consecutive similarity `0.8921`, unique/player `5.975`.

**Diagnosis:** Within `village_outskirts` (`9` valid compositions) and `northern_forest` (`11` compositions), only `1–3` compositions lie near a player's `D_ideal`. Because BRS-EC applies a **linear per-step novelty bonus** (`0.22 * Q_n`) at every step inside the myopic utility, it repeatedly pushes selection away from the best difficulty match into mismatched alternatives just to avoid repeating the previous encounter. A trajectory-level diversity policy or multi-step horizon lookahead would spend diversity only when two candidates have near-equivalent cumulative difficulty/information value.

### 2.5 Why `Safe-IDER` (`+ InfoRatio`) Was Not Significantly Better (`0.1823` vs `0.1817`, $p = 0.458$)

In `experiment_summary.json`, `BRS-EC + InfoRatio (Safe-IDER)` adds an immediate information-ratio bonus to myopic BRS-EC, yielding `0.1823` mismatch vs `0.1817` (`p_holm = 0.458`). Because it was bolted onto a **single-step greedy objective without a future value function**, probing at step $t$ has no explicit reward for making step $t+1$ better—and after step `5`, once skill variance shrinks, any lingering information term merely perturbs difficulty selection without long-horizon payoff.

---

## 3. Reproducibility & Experimental Protocol Checklist

1. **Deterministic Seeds:** `experiment_summary.json` is cleanly reproducible from fixed seeds (`1000..1029`), `n_seeds=30`, `total_runtime_sec=461.54`.
2. **Code Verification:** `pytest` runs cleanly (`30 passed in 2.56s`) on unmodified code.
3. **Required Corrections Before Any New Paper Submission:**
   - Remove oracle `true_skill` labels from offline $\hat{D}$ training (`EM/IRT` latent calibration).
   - Provide offline warm-start parity to `FBCA` and `D-LinUCB`.
   - Separate evaluation simulator telemetry/strain mechanics from inference observation weights (`Decoupled Combat Simulator`).
   - Report per-region and per-archetype tables explicitly rather than hiding `village_outskirts` feasibility ceilings inside global averages.
   - Replace CI coverage inflation (`99.96%`) with true conformal/calibrated empirical coverage (`~95%`).
