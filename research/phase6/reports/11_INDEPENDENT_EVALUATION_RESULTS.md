# CAPER Phase 6 — Independent Evaluation Results (Seeds `3000..3029`)

**Artifact:** [`falsification_30seed_results.json`](file:///E:/CAPER/research/phase6/experiments/falsification_30seed_results.json)  
**Protocol:** [`10_FROZEN_EXPERIMENTAL_PROTOCOL.md`](file:///E:/CAPER/research/phase6/preregistration/10_FROZEN_EXPERIMENTAL_PROTOCOL.md) (committed at `18bb62c` prior to execution).

---

## 1. Cross-Scenario Results (`Mean Mismatch / Mean Overload Rate`, $N = 30$ Seeds)

| Scenario | Adaptive BH-BRS v0.4 | BRS-EC-Cal $H{=}1$ | Continuous DDA (EM-IRT) | Continuous DDA (Heur.) | Primary Outcome |
|---|---|---|---|---|---|
| **`nominal_control`** | `0.2015 / 0.0336` | `0.2030 / 0.0332` | `0.2238 / 0.0618` | `0.2095 / 0.0240` | Confirms cold-start win & Always-$H{=}2$ parity (`13.97%` $H{=}2$) |
| **`abrupt_bidirectional_jumps`** | `0.2420 / 0.0872` | `0.2427 / 0.0862` | **`0.2345`** `/ 0.1038` | **`0.2262 / 0.0606`** | **Replicated failure:** reactive DDA adapts faster |
| **`gradual_skill_drift`** | `0.2274 / 0.0724` | `0.2280 / 0.0699` | `0.2342 / 0.1008` | **`0.2272 / 0.0454`** | Tied with heuristic DDA on mismatch; higher overload |
| **`extreme_noise_025`** | **`0.2147`** `/ 0.0475` | `0.2152 / 0.0465` | `0.2355 / 0.0836` | `0.2199 /` **`0.0451`** | Robust under extreme $\sigma=0.25$ noise |
| **`sparse_short_T4`** | `0.2269 / 0.0292` | `0.2385 / 0.0344` | `0.2412 / 0.0740` | **`0.2267 / 0.0010`** | Strong cold gain vs $H{=}1$ (`-0.0116`); heuristic DDA ties w/ `0.1%` overload |
| **`extreme_low_skill_novices`** | **`0.1298`** `/ 0.1071` | `0.1309 / 0.1125` | `0.2025 / 0.2479` | `0.1500 /` **`0.0947`** | Large gain over EM-IRT DDA & heuristic mm |
| **`extreme_high_skill_experts`** | **`0.3201`** `/ 0.0000` | `0.3215 / 0.0000` | `0.3208 / 0.0000` | `0.3433 / 0.0000` | Ceiling-limited by region $D_{\max}$ |
| **`unseen_6arch_frostpeak`** | `0.2559 / 0.0613` | `0.2567 / 0.0606` | **`0.2508`** `/ 0.0500` | `0.2544 /` **`0.0241`** | **Replicated failure:** worse mm & overload than DDA |
| **`delayed_telemetry_1step`** | `0.2015 / 0.0336` | `0.2030 / 0.0332` | `0.2238 / 0.0618` | `0.2095 / 0.0240` | *Script defect noted (`P6-12`): `delay_steps=1` equals synchronous update* |
| **`missing_obs_40pct`** | **`0.2045`** `/ 0.0340` | `0.2072 / 0.0342` | `0.2235 / 0.0647` | `0.2114 /` **`0.0276`** | Strong resilience under 40% dropout |
| **`calibration_mismatch_overconf`** | **`0.2002 / 0.0247`** | `0.2013 / 0.0217` | `0.2238 / 0.0618` | `0.2095 / 0.0240` | $0.5\times$ narrower $\sigma$ reduced overload vs nominal |
| **`long_horizon_T60_stationary`** | **`0.2011`** `/ 0.0360` | `0.2021 / 0.0366` | `0.2229 / 0.0629` | `0.2079 /` **`0.0265`** | No runaway hazard accumulation over $T=60$ |

## 2. Exact Preregistered Hypothesis Verdicts

- **H1 (Cold-Start Lookahead vs. $H{=}1$):** **CONFIRMED** (`nominal_control`: `0.2269` vs `0.2385`, $\Delta = -0.01155$, 95% CI `[-0.01407, -0.00920]`, exact Wilcoxon $p = 3.73 \times 10^{-9}$, $g = -1.631$, `29/30` seeds won).
- **H2 (Parity with Always-$H{=}2$ at $<25\%$ $H{=}2$):** **CONFIRMED** ($\Delta = +0.0000054$, 95% CI `[-0.00101, +0.00113]`, $p = 0.919$, $H{=}2$ rate = **`13.97%`**).
- **H3 (Non-Dominance / Replicated Failure Regimes):** **CONFIRMED** (both `abrupt_bidirectional_jumps`: $\Delta = +0.00747$, $p = 3.90 \times 10^{-5}$, and `unseen_6arch_frostpeak`: $\Delta = +0.00501$, $p = 0.0087$, overload $\Delta = +0.01130$, $p = 0.0036$ replicated against `continuous_dda_em_irt`).
- **H4 (Extreme Prior Mismatch):** **PARTIALLY CONFIRMED** (extreme experts capped by region $D_{\max}$ at `0.3201`; extreme novices handled well by Student-$t$ tracking at `0.1298`, beating `ddaIRT` `0.2025`, though overload rises to `10.71%`).
- **H5 (1-Step Delayed Telemetry):** **INCONCLUSIVE / SCRIPT DEFECT (`P6-12`)** (`delay_steps=1` applied at start of `step+1` matched synchronous execution exactly; `delay_steps=2` is needed to simulate true 1-step stale feedback).
- **H6 (`0.5x` Overconfident $\sigma$ Calibration Mismatch):** **CONTRADICTED / REVERSED** (when surrogate mean $\hat{\mu}$ is accurate, halving $\sigma_{\text{tot}}$ tightened Gaussian tails and *reduced* overload from `0.0336` to `0.0247` instead of increasing it).
