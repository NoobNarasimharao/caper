# Phase 4 Simulation Regression Report (30 Independent Seeds)

**Artifact:** [experiment_summary_v4.json](file:///E:/CAPER/experiments/results_v4/experiment_summary_v4.json) | `git_sha: 8db6e38` | `30 seeds (1000..1029)` | `7,200` encounters/method.

---

## 1. Main Baseline & Adaptive-Horizon Comparison (Standard Simulator, 30 Seeds)

| Method | Difficulty Mismatch (CI95) | Cold Mismatch | Latent MAE | Overload Rate | CI95 Coverage | Unique Squads | Mean Lat (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `Continuous DDA` (Cond A) | 0.2234 `[0.2204, 0.2260]` | 0.2387 | 0.2676 | 0.0711 | 0.5831 | 8.78 | 1.988 |
| `BRS-EC v0.2` (Draft 2) | 0.1830 `[0.1805, 0.1855]` | 0.2107 | 0.0454 | 0.0244 | 0.9996 | 9.90 | 5.303 |
| `Warm FBCA` | 0.2394 `[0.2361, 0.2427]` | 0.2427 | 0.2684 | 0.1317 | 0.5889 | 10.84 | 0.977 |
| `Warm D-LinUCB` | 0.2612 `[0.2569, 0.2652]` | 0.2641 | 0.2331 | 0.1728 | 0.6639 | 10.16 | 0.860 |
| `BRS-EC-Cal H=1` (Cond B) | 0.2030 `[0.2003, 0.2057]` | 0.2352 | 0.0744 | 0.0303 | 0.8925 | 10.43 | 5.229 |
| `BH-BRS v0.3.0 (Always H=2)` | 0.2012 `[0.1986, 0.2038]` | 0.2221 | 0.0711 | 0.0299 | 0.9083 | 10.30 | 12.270 |
| `Adaptive BH-BRS (std>=0.11)` | 0.2010 `[0.1983, 0.2037]` | 0.2221 | 0.0711 | 0.0306 | 0.9010 | 10.31 | 7.892 |
| `Adaptive BH-BRS (std>=0.13)` | 0.2011 `[0.1983, 0.2039]` | 0.2223 | 0.0713 | 0.0301 | 0.9017 | 10.32 | 7.425 |
| **`Adaptive BH-BRS (cold<4\|shift)` (Frozen Cond C)** | **0.2010** `[0.1981, 0.2038]` | **0.2221** | 0.0722 | 0.0300 | 0.9007 | 10.34 | **6.353** |

---

## 2. Decoupled Non-Circular Simulators (30 Seeds x 2)

On both **`decoupled_shifted_linear`** and non-linear **`decoupled_sigmoid_target`**:
- **`decoupled_shifted_linear` (`30` seeds, `7,200` enc/method):**
  - `Continuous DDA`: Mismatch `0.2317`, Cold `0.2482`, Overload `0.0854`, MAE `0.2609`.
  - `BRS-EC-Cal H=1`: Mismatch `0.2120`, Cold `0.2464`, Overload `0.0546`, MAE `0.0804`.
  - `BH-BRS v0.3.0 (Always H=2)`: Mismatch `0.2118`, Cold **`0.2361`**, Overload `0.0586`, MAE **`0.0759`**.
  - `Adaptive BH-BRS (std>=0.11)`: Mismatch **`0.2105`**, Cold **`0.2361`**, Overload `0.0557`, MAE `0.0760`.
- **`decoupled_sigmoid_target` (`30` seeds, `7,200` enc/method):**
  - `Continuous DDA`: Mismatch `0.2511`, Cold `0.2676`, Overload `0.1017`, MAE `0.2609`.
  - `BRS-EC-Cal H=1`: Mismatch `0.2172`, Cold `0.2505`, Overload `0.0682`, MAE `0.0804`.
  - `BH-BRS v0.3.0 (Always H=2)`: Mismatch `0.2179`, Cold **`0.2410`**, Overload `0.0704`, MAE **`0.0759`**.
  - `Adaptive BH-BRS (std>=0.11)`: Mismatch **`0.2166`**, Cold **`0.2410`**, Overload **`0.0667`**, MAE `0.0760`, latency `11.292 ms` vs `16.090 ms`.

*(Note: `BRS-EC v0.2` shows lower mismatch on the original simulator solely because its `ml_v2` model was trained directly with oracle `true_skill` labels, which Phase 3's audit disqualified as non-deployable leakage; all Phase 3/4 `H=1`/`H=2`/Adaptive comparisons strictly enforce non-oracle EM-IRT parity.)*
