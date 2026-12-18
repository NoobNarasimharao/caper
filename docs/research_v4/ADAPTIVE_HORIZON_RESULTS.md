# Stage 3 Empirical Results & Condition C Freeze Decision

**Artifacts:** [dev_tuning_stage3_to_5.json](file:///E:/CAPER/experiments/results_v4/dev_tuning_stage3_to_5.json), [experiment_summary_v4.json](file:///E:/CAPER/experiments/results_v4/experiment_summary_v4.json), [baseline_adaptive_comparison_v4.csv](file:///E:/CAPER/experiments/results_v4/baseline_adaptive_comparison_v4.csv), [algorithm_v4_frozen_config.json](file:///E:/CAPER/experiments/results_v4/algorithm_v4_frozen_config.json)

---

## 1. Dev-Seed Sweep Results (`seeds 500..504`, Strictly Disjoint From Test)

- `always_h1`: `H2% = 0.00%`, `mm = 0.1982`, `cold = 0.2422`, `step3 = 0.0817`, `step4 = 0.0957`, `mae = 0.0780`.
- `always_h2`: `H2% = 100.00%`, `mm = 0.1971`, `cold = 0.2299`, `step3 = 0.0194`, `step4 = 0.0236`, `mae = 0.0728`.
- `std_gated_0.11`: `H2% = 29.50%`, `mm = 0.1962`, `cold = 0.2299`, `step3 = 0.0194`, `step4 = 0.0236`, `mae = 0.0732`.
- `std_gated_0.13`: `H2% = 21.50%`, `mm = 0.1962`, `cold = 0.2299`, `step3 = 0.0194`, `step4 = 0.0549` *(note: early Step-4 dropoff observed!)*.
- `cold_or_shift_4`: `H2% = 13.67%`, `mm = 0.1961`, `cold = 0.2299`, `step3 = 0.0194`, `step4 = 0.0236`, `mae = 0.0744`.
- `entropy_gated_0.72` (`H2% = 31.83%`, `cold = 0.2299`) and `info_gated_0.055` (`H2% = 29.92%`, `cold = 0.2299`) tied on cold-start accuracy but offered no speed advantage over `std_gated_0.11` or `cold_or_shift_4`.

---

## 2. Independent 30-Seed Validation (`seeds 1000..1029`, `7,200` Encounters/Method)

| Method | H=2 Rate | Overall Mismatch | Cold Mismatch | Latent MAE | Step-3 MAE | Step-4 MAE | Overload | 300-Q Micro Mean / p95 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `BRS-EC-Cal H=1` (Control) | 0.00% | 0.2030 | 0.2352 | 0.0744 | 0.1048 | 0.0662 | 0.0303 | 7.740 / 20.841 |
| `BH-BRS v0.3.0` (Always H=2) | 100.00% | 0.2012 | 0.2221 | 0.0711 | **0.0417** | **0.0281** | 0.0299 | 15.554 / 30.190 |
| `Adaptive BH-BRS (std>=0.11)` | 32.65% | **0.2010** | **0.2221** | **0.0711** | **0.0417** | **0.0281** | 0.0306 | 9.908 / 29.445 |
| `Adaptive BH-BRS (std>=0.13)` | 24.94% | 0.2011 | 0.2223 | 0.0713 | 0.0429 | 0.0414 | 0.0301 | 9.244 / 28.700 |
| **`Adaptive BH-BRS (cold<4\|shift)`** | **13.86%** | **0.2010** | **0.2221** | 0.0722 | **0.0417** | **0.0281** | **0.0300** | **3.624 / 8.414** |

### Holm–Bonferroni Paired Wilcoxon Contrasts (30 Seeds)
- `Adaptive BH-BRS (cold<4|shift)` vs `BRS-EC-Cal H=1 (Control)`:
  - Cold-start mismatch: $\Delta = -0.0130$, Cliff's $\delta = -0.3467$, $p_{\text{Holm}} < 10^{-6}$
  - Overall latent MAE: $\Delta = -0.0022$, Cliff's $\delta = -0.2289$, $p_{\text{Holm}} = 0.001357$
  - Overall mismatch: $\Delta = -0.0020$, Cliff's $\delta = -0.1244$, $p_{\text{Holm}} = 0.028223$
- `Adaptive BH-BRS (cold<4|shift)` vs `BH-BRS v0.3.0 (Always H=2)`:
  - Cold-start mismatch: $\Delta = 0.0000$, Cliff's $\delta = 0.0000$, $p_{\text{Holm}} = 1.00$ (indistinguishable cold-start performance!)
  - Simulation mean latency: $\Delta = -5.9168\text{ ms}$, Cliff's $\delta = -0.6089$, $p_{\text{Holm}} < 10^{-6}$
  - Note: Overall full-trajectory `skill_mae` shows a tiny `+0.0011` trade-off (`0.0722` vs `0.0711`, $p_{\text{Holm}} = 0.048858$) because steady-state steps $t \ge 4$ skip minor VoI refinements; meanwhile `std>=0.11` matches `0.0711` identically (`p_Holm = 1.0`) at `32.65%` H=2 rate (`7.892 ms` sim / `9.908 ms` microbench).

---

## 3. Formal Human-Study Freeze Selection (`algorithm_v4_frozen_config.json`)

- **`Adaptive BH-BRS (std>=0.13)` Rejected (`qualifies: false`):** Step-4 MAE regressed (`0.0414` vs `0.0281` target).
- **Winner (`qualifies: true`, lowest latency):** **`Adaptive BH-BRS (cold<4|shift)`** (`caper-bhbrs-v0.4.0`, `cold_steps_limit = 4`, `shift_prob_threshold = 0.20`), retaining **100.0%** of Step-3 & Step-4 starter-zone identifiability (`0.0417` and `0.0281`) and identical cold-start mismatch (`0.2221`), cutting H=2 activations to `13.33%–13.86%` and reducing 300-query microbenchmark mean latency to **`3.624 ms` (`p95 = 8.414 ms`)**—crucial for interactive 6-encounter human playtest blocks (`Condition_C`).
