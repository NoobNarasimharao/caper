# Statistical Power Analysis & Crossover Block-Length Evaluation (CAPER Phase 5)

**Artifact:** [`experiments/results_v5/power_analysis_results.json`](file:///E:/CAPER/experiments/results_v5/power_analysis_results.json)  
**Study Design:** Within-subjects $3 \times 3$ crossover (`A`: Continuous DDA, `B`: BRS-EC-Cal $H{=}1$, `C`: Adaptive BH-BRS v0.4) counterbalanced across all $3! = 6$ condition orders (`ABC, ACB, BAC, BCA, CAB, CBA`), requiring participant counts $N$ to be exact multiples of `6`.

---

## 1. Exact Paired Sample-Size & Minimum Detectable Effect (MDE) Analysis

Using non-central Student-$t$ power calculations ($\mathrm{power} = 0.80$, two-sided) at both unadjusted ($\alpha = 0.05$) and **Holm-Bonferroni 3-arm multiplicity-adjusted** ($\alpha / 3 = 0.0167$) thresholds, plus Pitman Asymptotic Relative Efficiency ($3/\pi \approx 0.9549$) adjustment for Wilcoxon signed-rank tests:

| Participants ($N$) | MDE $d_z$ ($\alpha{=}0.05$, 80%) | MDE $d_z$ (Holm $\alpha{=}0.0167$, 80%) | Power at $d_z{=}0.50$ ($\alpha{=}0.05$) | Power at $d_z{=}0.50$ (Holm $\alpha{=}0.0167$) |
|---|---|---|---|---|
| `12` (`2` per order) | `0.8887` | `1.0779` | `35.3%` | `19.0%` |
| `18` (`3` per order) | `0.7007` | `0.8342` | `51.6%` | `32.7%` |
| `24` (`4` per order) | `0.5972` | `0.7050` | `65.0%` | `46.2%` |
| `30` (`5` per order) | `0.5292` | `0.6218` | `75.4%` | `58.3%` |
| **`36`** (`6` per order) | `0.4802` | `0.5625` | `83.1%` | `68.5%` |
| **`48`** (`8` per order) | `0.4129` | `0.4818` | **`92.4%`** | **`83.2%`** |
| `60` (`10` per order) | `0.3677` | `0.4282` | `96.8%` | `91.7%` |

- **Required $N$ by Target Standardized Effect ($80\%$ Power, 3-Arm Holm-Adjusted Wilcoxon):**
  - Large effect ($d_z = 0.80$): `21` $\rightarrow$ **`N = 24`** (4 Latin squares).
  - Medium-large effect ($d_z = 0.65$): `30` $\rightarrow$ **`N = 30`** (5 Latin squares).
  - Classic medium effect ($d_z = 0.50$): `48` $\rightarrow$ **`N = 48`** (8 Latin squares — **recommended full-study target** for robust confirmatory power across Holm-adjusted pairwise contrasts).
  - Small-medium effect ($d_z = 0.40$): `73` $\rightarrow$ **`N = 78`**.
- Note: Historical pilot planning estimating `N = 24` achieves 80% Holm-adjusted power **only** for effects $d_z \ge 0.705$ (leaving `46.2%` power at $d_z = 0.50$). Increasing to **`N = 36` (pilot/minimal)** or **`N = 48` (confirmatory)** is therefore essential before live recruitment.

---

## 2. Sufficiency of Six Encounters Per Condition (`T = 6`) for Evaluating Adaptive Horizon

Across 20 independent seeds (`2200..2219`) evaluating study Conditions A, B, and C at block lengths $T \in \{6, 12, 24\}$:

| Block Length | `C` $H{=}2$ Activation Rate | `C - B` Mismatch ($\Delta$, $d_z$) | `C - A` Mismatch ($\Delta$) | `C - A` Overload ($\Delta$) | Condition C Flow Hit vs. B / A |
|---|---|---|---|---|---|
| **`T = 6`** | **`66.87%`** (`4.01/6` steps) | **`-0.00953`** ($d_z = -2.10$) | **`-0.02532`** | **`-0.02813`** | `37.5%` vs `35.0%` / `32.1%` |
| **`T = 12`** | `33.65%` | `-0.00564` ($d_z = -1.96$) | `-0.02626` | `-0.02344` | `42.7%` vs `40.9%` / `34.1%` |
| **`T = 24`** | `17.21%` | `-0.00267` ($d_z = -1.21$) | `-0.02515` | `-0.02187` | `43.6%` vs `42.9%` / `34.1%` |

**Scientific Verdict on `T = 6`:**
1. **Sufficient for Cold-Start Adaptation Proof:** Because `T = 6` spans the exact 4-step cold-start window (`66.87%` $H=2$ activation), Condition C exhibits **maximal separation from matched-$H{=}1$ Condition B** at `T = 6` (`-0.00953`, `3.6x` larger than at `T = 24`), whereas longer blocks dilute cold-start gains.
2. **Insufficient for Steady-State & Changepoint Hysteresis Evaluation:** `T = 6` provides only `2` encounters after cold start (`t = 4, 5`), making it **too short** to observe full steady-state gating convergence (`H=2` dropping below 15%) or mid-session K-BOCPD changepoint recovery. **Recommendation:** Keep `T = 6` for a focused cold-start pilot (3 blocks $\times$ 6 = 18 total encounters, ~12–15 minutes fatigue-safe), or expand to `T = 10–12` in a multi-session study when testing mid-session adaptation shifts.
