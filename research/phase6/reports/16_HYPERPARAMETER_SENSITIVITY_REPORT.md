# CAPER Phase 6 — Hyperparameter Sensitivity Report

**Artifact:** [`sensitivity_10seed_results.json`](file:///E:/CAPER/research/phase6/robustness/sensitivity_10seed_results.json)  
**Seeds:** `3100..3109` ($N = 10$ paired seeds, strictly disjoint from evaluation seeds `2000..2049` and `3000..3029`).  
**Rule:** Exploratory sensitivity only — frozen v0.4.0 defaults remain unchanged in confirmatory claims.

| Parameter | Values Tested | Key Observed Behavior (`diff_mismatch`, `overload`, `h2_rate`) | Stability Classification |
|---|---|---|---|
| **`skill_hazard` (Nominal)** | `0.0, 0.01, 0.045, 0.10, 0.20, 0.35` | Monotonically degrades from `0.2007` (`h=0`) to `0.2235` (`h=0.35`); `h2_rate` explodes from `0.133` to `0.924` at `h=0.35` | **Sensitive above `0.10`** |
| **`skill_hazard` (Jumps $\pm 0.30$)** | `0.0, 0.01, 0.045, 0.10, 0.20, 0.35` | Improves dramatically from `0.2581/0.1304` (`h=0`) to `0.2330/0.0737` (`h=0.20`), then worsens (`0.2384`) at `0.35`. Frozen `h=0.045` sits near the Pareto knee (`0.2029` nom, `0.2361` jumps, `0.150` $H{=}2$). | **Core Pareto Knob** |
| **`alpha_overload`** | `0.05, 0.10, 0.20, 0.35, 0.50, 1.00` | Clean monotonic safety knob: `0.05` $\to$ `0.2068/0.0079`, `0.10` $\to$ `0.2026/0.0150`, `0.20` $\to$ `0.2037/0.0346`, `1.00` $\to$ `0.2024/0.0404` | **Stable & Intuitive** |
| **`lookahead_gamma`** | `0.0, 0.10, 0.25, 0.50, 1.00` | Flat full-session curve (`0.2038–0.2045`), overload `0.0338–0.0358`, `h2_rate=0.140` | **Very Stable** |
| **`shift_prob_threshold`** | `0.05, 0.10, 0.20, 0.35, 0.50` | Flat mismatch (`0.2033–0.2037`); `h2_rate` drops smoothly `0.247 -> 0.164 -> 0.139 -> 0.134` | **Very Stable** |
| **`w_n` (Diversity Weight)** | `0.0, 0.07, 0.14, 0.25, 0.40` | Low mismatch up to `0.25` (`0.2010–0.2047`), degrades at `0.40` (`0.2095`); overload drops `0.0379 -> 0.0304` | **Stable in `[0.07, 0.25]`** |
| **`cold_steps_limit`** | `0, 2, 4, 6, 8` | Mismatch `0.2030–0.2041`; linear `h2_rate` scaling `0.007 -> 0.072 -> 0.139 -> 0.205 -> 0.271` | **Very Stable** |
