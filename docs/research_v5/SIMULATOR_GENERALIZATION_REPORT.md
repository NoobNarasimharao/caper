# Simulator Generalization & Failure Analysis Report (CAPER Phase 5)

**Artifact:** [`experiments/results_v5/generalization_20seed_results.json`](file:///E:/CAPER/experiments/results_v5/generalization_20seed_results.json)  
**Design:** 20 independent seeds (`2100..2119`) across 11 stress-test scenarios evaluating alternative outcome generators, noise misspecification, non-stationarity, missing observations, session lengths, and unseen game content.

---

## 1. Cross-Scenario Benchmark Summary (`Mean Mismatch / Mean Overload Rate`)

| Scenario | Continuous DDA (EM-IRT) | Warm D-LinUCB | BRS-EC-Cal $H{=}1$ | Adaptive BH-BRS v0.4 | Adaptive vs. $H{=}1$ ($p$) | Adaptive vs. DDA ($p$) |
|---|---|---|---|---|---|---|
| **Decoupled Shifted Linear** | `0.2365 / 0.0750` | `0.2735 / 0.2119` | `0.2105 / 0.0583` | **`0.2081 / 0.0575`** | `-0.0024` (`0.033`) | **`-0.0284`** (`2e-6`) |
| **Decoupled Sigmoid** | `0.2436 / 0.0954` | `0.2976 / 0.2479` | `0.2160 / 0.0692` | **`0.2141 / 0.0688`** | `-0.0019` (`0.036`) | **`-0.0295`** (`2e-6`) |
| **Heavy-Tailed Student-$t$ Noise** | `0.2428 / 0.1019` | `0.2805 / 0.2223` | `0.2318 / 0.0798` | **`0.2292 / 0.0758`** | **`-0.0026`** (`0.002`) | **`-0.0137`** (`2e-6`) |
| **High Telemetry Noise ($\sigma{=}0.18$)** | `0.2317 / 0.0758` | `0.2698 / 0.1898` | `0.2147 / 0.0521` | **`0.2125 / 0.0515`** | **`-0.0022`** (`0.003`) | **`-0.0192`** (`2e-6`) |
| **Gradual Skill Drift ($\pm 0.011$/step)** | `0.2318 / 0.0917` | `0.2862 / 0.2233` | `0.2311 / 0.0729` | **`0.2298 / 0.0723`** | `-0.0012` (`0.105`) | `-0.0019` (`0.277`) |
| **Sudden Bidirectional Jumps ($\pm 0.30$)** | **`0.2358`** `/ 0.1000` | `0.2837 / 0.2346` | `0.2454 / 0.0917` | `0.2438 /` **`0.0908`** | `-0.0016` (`0.033`) | **`+0.0080`** (`0.002`) *Failure* |
| **Transient 1–2 Step Slumps ($-0.32$)** | `0.2314 / 0.0871` | `0.2745 / 0.2115` | `0.2146 / 0.0600` | **`0.2115 / 0.0590`** | **`-0.0031`** (`6e-6`) | **`-0.0199`** (`2e-6`) |
| **Missing Observations (`25%` dropout)** | `0.2262 / 0.0704` | `0.2682 / 0.1890` | `0.2084 / 0.0390` | **`0.2061 / 0.0390`** | `-0.0023` (`0.030`) | **`-0.0201`** (`2e-6`) |
| **Short Session ($T{=}6$ Encounters)** | `0.2409 / 0.0677` | `0.2689 / 0.1615` | `0.2285 / 0.0385` | **`0.2163 / 0.0292`** | **`-0.0122`** (`4e-6`) | **`-0.0246`** (`4e-6`) |
| **Long Session ($T{=}45$ Encounters)** | `0.2237 / 0.0642` | `0.2641 / 0.1835` | `0.2036 / 0.0399` | **`0.2020 / 0.0392`** | `-0.0017` (`0.009`) | **`-0.0218`** (`2e-6`) |
| **Unseen Frostpeak + 2 New Archetypes** | **`0.2555 / 0.0475`** | `0.2869 / 0.1128` | `0.2621 / 0.0664` | `0.2601 / 0.0653` | `-0.0021` (`0.004`) | **`+0.0046`** (`0.064`), ov **`+0.0178`** (`0.003`) *Failure* |

---

## 2. Documented Failure Cases & Structural Conditions Favoring Simpler Baselines

1. **Failure Case 1 — Large Bidirectional Step Jumps (`sudden_bidirectional_jumps`, $+0.0080$ worse mismatch than Continuous DDA):**
   When synthetic players experience large sudden ability shifts ($\pm 0.30$ at steps 8 and 18), `Continuous DDA (EM-IRT)` reacts immediately to each observed strain residual (`0.2358` mismatch), outperforming `Adaptive BH-BRS` (`0.2438`, $p=0.002$). CAPER's Student-$t$ ($\nu=4$) outlier robustness and tempered hazard ($h=0.045$) protect against false resets during transient slumps (where CAPER beats DDA cleanly, `0.2115` vs `0.2314`) and heavy-tailed noise (`0.2292` vs `0.2428`), at the direct tradeoff cost of slower re-lock after genuine multi-regime skill reversals. Notice CAPER still preserves marginally lower overload (`0.0908` vs `0.1000`, $p=0.14$).
2. **Failure Case 2 — Unseen Content with Zero Refit (`unseen_6arch_frostpeak`, $+0.0178$ higher overload & $+0.0046$ higher mismatch vs Continuous DDA):**
   When two entirely unseen archetypes (`pyromancer`, `warden`) and high-difficulty alpine region (`frostpeak_citadel`, `min_difficulty=0.32`, only `5` feasible candidates) are introduced without retraining EM-IRT, the OOD surrogate over-relies on summed base difficulty weights and incurs higher empirical overload (`0.0653` vs `0.0475`, $p=0.0026$) than `Continuous DDA`.
3. **Gradual Drift Convergence (`gradual_skill_drift`):** Under continuous monotonic drift ($\pm 0.011$/step), Adaptive BH-BRS mismatch matches `Continuous DDA` (`0.2298` vs `0.2318`, $p=0.277$), though CAPER maintains lower overload (`0.0723` vs `0.0917`, $p=0.001$).
4. **Short-Session Efficacy (`session_T6_short`):** On $T=6$ encounter blocks, `Adaptive BH-BRS` outperforms `BRS-EC-Cal H=1` by **`-0.01219`** mismatch ($p = 3.8 \times 10^{-6}$) and cuts overload (`0.0292` vs `0.0385`), verifying adaptive lookahead remains impactful within brief human-study blocks.
