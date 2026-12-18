# Statistical Power Analysis — CAPER Within-Subjects Human Study

**Design:** 3-condition within-subjects crossover (`Condition_A`: Continuous DDA, `Condition_B`: BRS-EC-Cal `H=1` Matched Control, `Condition_C`: Frozen `BH-BRS`/Adaptive `H=2`), distributed across all 6 Latin-square orders (`ABC, ACB, BAC, BCA, CAB, CBA`).  
**Experimental Unit:** Participant (`participant_id`), never individual encounters (repeated encounters within a block are nested within participant).

---

## 1. Scientific Caution on Effect-Size Transportability

Synthetic simulation effect sizes (e.g., Phase 3 `Step 3 MAE: 0.1048 -> 0.0417`) reflect idealized gameplay telemetry and **cannot be assumed to transfer directly to human subjective Likert ratings** (e.g., Flow Short Scale or single-item perceived challenge). Real human participants introduce fatigue, controller learning curves, variable baseline skill, and rating-scale granularity noise. Therefore, power calculations below determine the **Minimum Detectable Effect (MDE)** in standardized paired effect size $d_z = \mu_{\Delta} / \sigma_{\Delta}$ for concrete sample sizes rather than fabricating expected human subjective effect sizes.

---

## 2. Exact Power & MDE Calculations

Computed using Student's $t$ non-central threshold approximation $(t_{N-1,\,1-\alpha/2} + t_{N-1,\,1-\beta}) / \sqrt{N}$ and nonparametric Wilcoxon Signed-Rank Asymptotic Relative Efficiency ($\text{ARE} = 3/\pi \approx 0.9549$ relative to normal theory):

| Complete Sample $N$ | Per-Order $n$ | Paired-$t$ 80% Power MDE ($\alpha=0.05$) | Paired-$t$ 90% Power MDE ($\alpha=0.05$) | Holm ($\alpha=0.0167$, 3 contrasts) 80% MDE | Wilcoxon ARE 80% MDE ($\alpha=0.0167$) |
|---:|---:|---:|---:|---:|---:|
| 18 | 3 | $d_z = 0.701$ | $d_z = 0.812$ | $d_z = 0.829$ | $d_z = 0.849$ |
| 24 | 4 | $d_z = 0.597$ | $d_z = 0.692$ | $d_z = 0.702$ | $d_z = 0.718$ |
| 30 | 5 | $d_z = 0.529$ | $d_z = 0.613$ | $d_z = 0.620$ | $d_z = 0.634$ |
| **36** | **6** | **$d_z = 0.480$** | **$d_z = 0.556$** | **$d_z = 0.561$** | **$d_z = 0.574$** |
| 42 | 7 | $d_z = 0.443$ | $d_z = 0.513$ | $d_z = 0.516$ | $d_z = 0.528$ |
| 48 | 8 | $d_z = 0.413$ | $d_z = 0.478$ | $d_z = 0.481$ | $d_z = 0.492$ |

---

## 3. Within-Participant Correlation Sensitivity ($d$ to $d_z$)

Recall that for standardized mean difference $d = \Delta / \sigma_{\text{between}}$ and within-participant correlation $\rho$,
$$d_z = \frac{d}{\sqrt{2(1-\rho)}}.$$
- If $\rho = 0.50$, $d_z = d$ (no correlation amplification, so `MDE` $d_z = 0.574$ equals between-subject $d = 0.574$).
- If $\rho = 0.70$, $\sqrt{2(1-0.70)} \approx 0.775$, so $d_z = 0.574$ corresponds to raw $d \approx 0.445$.
- If $\rho = 0.25$, $\sqrt{2(1-0.25)} \approx 1.225$, requiring larger raw difference $d \approx 0.703$ at $N=36$.

---

## 4. Attrition Adjustment & Honest Sample-Size Classification

1. **Pilot Target ($N_{\text{pilot}} = 6\text{ to }12$):** Strictly technical/usability feasibility validation (one full 6-order block or two full cycles). Not powered for inferential hypothesis testing; pilot data must NOT be pooled into confirmatory formal counts unless explicitly pre-registered.
2. **Provisional Formal Target ($N_{\text{complete}} = 36$):**
   - Adjusting for conservative ~15%–20% technical attrition or withdrawal implies recruiting **42–48 participants** (`7–8` blocks of 6 orders) to lock `N >= 36` complete 3-block datasets.
   - **Confirmatory Power Verdict:** `N = 36` achieves 80% power (`alpha_Holm = 0.0167`) ONLY for **medium-to-large effects ($d_z \ge 0.574$)**—plausible for comparisons against `Continuous DDA` (`Condition C vs Condition A`) or objective early-block overload/telemetry differences.
   - **Honest Caveat for Subtle `H=2` vs `H=1` Subjective Differences:** Because `Condition_C` (`BH-BRS`) and `Condition_B` (`BRS-EC-Cal`) share identical `EM-IRT`, `K-BOCPD`, overload chance constraints, and submodular diversity—differing only in early lookahead—subjective Likert score differences between `C` and `B` may realistically fall around $d_z \in [0.25, 0.40]$. At `N = 36`, such subtle subjective differences have **under 50% power** and must therefore be interpreted carefully with confidence intervals rather than mischaracterized as null proof ("absence of evidence is not evidence of absence"), unless institutional resources allow scaling enrollment to `N = 60` (`10` per order, Wilcoxon 80% Holm MDE $\approx 0.43$).
