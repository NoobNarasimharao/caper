# Independent 50-Seed Benchmark Results (CAPER Phase 5)

**Artifact:** [`experiments/results_v5/independent_50seed_benchmark.json`](file:///E:/CAPER/experiments/results_v5/independent_50seed_benchmark.json) & [`independent_50seed_per_seed.csv`](file:///E:/CAPER/experiments/results_v5/independent_50seed_per_seed.csv)  
**Design:** 50 strictly held-out seeds (`2000..2049`) $\times$ 8 synthetic player archetypes $\times$ 30 encounters = **12,000 encounters per method** (zero tuning on seeds `2000..2049`).

---

## 1. Complete Aggregate Results Across All 15 Methods

### Group A & C — Fair Non-Oracle Methods (Zero `true_skill` Label Access)

| Method | Group | Mismatch $\downarrow$ (Mean $\pm$ SD) | Cold $t<4$ $\downarrow$ | Steady $t\ge 4$ $\downarrow$ | Overload $\downarrow$ | Fallback Rate | Flow Hit $\uparrow$ | Unique/Player $\uparrow$ | Skill MAE $\downarrow$ | $H{=}2$ Rate |
|---|---|---|---|---|---|---|---|---|---|---|
| **Fixed Encounter** | Naive | `0.3117 ± 0.0056` | `0.3134` | `0.3114` | `0.1018` | `0.0000` | `0.3063` | `2.73` | `0.2940` | `0.000` |
| **Uniform Random** | Naive | `0.3420 ± 0.0110` | `0.3403` | `0.3423` | `0.1572` | `0.0000` | `0.2161` | `20.00` | `0.2603` | `0.000` |
| **Continuous DDA (Heuristic)** | Non-Oracle DDA | `0.2085 ± 0.0118` | `0.2331` | `0.2047` | **`0.0246`** | `0.0000` | `0.4223` | `9.44` | `0.1725` | `0.000` |
| **Continuous DDA (EM-IRT)** | Non-Oracle DDA | `0.2241 ± 0.0091` | `0.2436` | `0.2211` | `0.0649` | `0.0000` | `0.3463` | `9.31` | `0.1343` | `0.000` |
| **Cold LinUCB** | Non-Oracle Bandit | `0.2635 ± 0.0108` | `0.2958` | `0.2585` | `0.1475` | `0.0000` | `0.3027` | `15.35` | `0.2527` | `0.000` |
| **Warm D-LinUCB** | Non-Oracle Bandit | `0.2647 ± 0.0100` | `0.2736` | `0.2633` | `0.1851` | `0.0000` | `0.2463` | `10.53` | `0.2246` | `0.000` |
| **Warm Thompson Sampling** | Non-Oracle Bandit | `0.2722 ± 0.0116` | `0.2774` | `0.2715` | `0.1690` | `0.0000` | `0.2663` | `14.22` | `0.2316` | `0.000` |
| **Warm FBCA (GP-UCB)** | Non-Oracle Bandit | `0.2390 ± 0.0080` | `0.2442` | `0.2382` | `0.1383` | `0.0000` | `0.3041` | `11.16` | `0.2653` | `0.000` |
| **BRS-EC-Cal $H{=}1$ (Ctrl)** | CAPER Family | `0.2019 ± 0.0079` | `0.2395` | **`0.1962`** | `0.0393` | `0.0078` | `0.4248` | `10.61` | `0.0728` | `0.000` |
| **Always $H{=}2$ BH-BRS** | CAPER Family | **`0.2004 ± 0.0080`** | **`0.2263`** | `0.1965` | `0.0393` | `0.0068` | `0.4308` | `10.53` | **`0.0700`** | `1.000` |
| **Adaptive BH-BRS v0.4 (Frozen)** | CAPER Family | **`0.2004 ± 0.0080`** | **`0.2263`** | `0.1964` | `0.0396` | `0.0065` | **`0.4313`** | `10.57` | `0.0711` | **`0.138`** |

### Group B — Historical Oracle-Trained Methods (Segregated; Cannot Compete Fairly Against Non-Oracle)

| Method | Group | Mismatch $\downarrow$ | Cold $t<4$ $\downarrow$ | Overload $\downarrow$ | Flow Hit $\uparrow$ | Unique $\uparrow$ | Skill MAE $\downarrow$ |
|---|---|---|---|---|---|---|---|
| **CC-MOR v0.1 (Oracle RF)** | Oracle | `0.2966` | `0.2910` | `0.2147` | `0.2339` | `13.37` | `0.2013` |
| **Continuous DDA (Oracle RF)** | Oracle | `0.2027` | `0.2252` | `0.0248` | `0.4213` | `8.33` | `0.1256` |
| **BRS-EC v0.2 (Oracle RF)** | Oracle | `0.1824` | `0.2129` | `0.0300` | `0.4818` | `9.98` | `0.0484` |

---

## 2. Key Scientific Takeaways (Honest Evaluation)

1. **Modest Overall Difference Between Adaptive v0.4 and Matched $H{=}1$ (`0.2004` vs `0.2019`):**
   On 30-step sessions (`diff_mismatch` difference `-0.00157`), the aggregate effect is small because 86.2% of steps sit in steady state where `Adaptive v0.4` switches down to $H=1$ (`steady_mismatch`: `0.1964` vs `0.1962`). However, in the **cold-start regime (`t < 4`)**, active two-step probing reduces mismatch cleanly from `0.2395` to **`0.2263`** (`-0.01327`, Holm $p < 10^{-6}$, paired Hedges' $g = -1.40$), while achieving **statistical parity with Always-$H{=}2$** (`0.2004` vs `0.2004`) at only **13.8%** lookahead activation.
2. **Comparison Against Fair Contextual Bandits & Forward-Matched DDA:**
   Using the *exact same* non-oracle `CalibratedDifficultyModelV3` forward model or warm-start dataset, `Adaptive BH-BRS v0.4` beats `Continuous DDA (EM-IRT)` by `-0.02369` mismatch and `-0.02533` overload, and beats the strongest bandit (`Warm FBCA`) by `-0.03860` mismatch and `-0.09867` overload (`0.0396` vs `0.1383`), thanks to student-$t$ Bayesian skill tracking (`skill_mae = 0.0711` vs `0.1343–0.2653`) and explicit chance constraints.
3. **Important Baseline Nuance (`Continuous DDA (Heuristic)` Safety vs. Accuracy):**
   Simpler deterministic `Continuous DDA (Heuristic)` attains slightly higher mismatch (`0.2085` vs `0.2004`, `p=1e-6`), higher skill error (`0.1725`), and lower diversity (`9.44` vs `10.57`), **yet exhibits lower empirical overload (`0.0246` vs `0.0396`)** because heuristic scoring errs conservatively below target strain. Both stay well below the $\alpha = 0.20$ overload limit, but `Continuous DDA (Heuristic)` should not be mischaracterized as unsafe.
4. **Safety Fallback Accountability:**
   `safety_fallback_triggered` occurred on only **0.65%** of Adaptive v0.4 steps (`0.78%` for $H{=}1$), with `fb_overload_rate = 0.0000` (fallback candidate minimization prevented overload whenever invoked) and `non_fb_overload_rate = 0.03985`.
5. **Oracle Gap Remains (`0.1824` vs `0.2004`):**
   Closing the remaining `~0.018` mismatch gap between non-oracle EM-IRT and oracle-trained `BRS-EC v0.2` reflects fundamental unobservable latent skill noise during cold start.
