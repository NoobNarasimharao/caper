# Single-Component Ablation Study Results (CAPER Phase 5)

**Artifact:** [`experiments/results_v5/ablation_50seed_results.json`](file:///E:/CAPER/experiments/results_v5/ablation_50seed_results.json)  
**Design:** 50 paired held-out seeds (`2000..2049`, 240 encounters/seed), changing **one component at a time** from frozen `Adaptive BH-BRS v0.4.0`. Positive $\Delta$ on error/overload means removing that component **worsened** the metric.

---

## 1. Ablation Results Matrix (`N = 50` Paired Seeds)

| Variant | Mean Mismatch | $\Delta$ Mismatch ($g$, $p$) | Cold $t<4$ $\Delta$ | Overload Rate | $\Delta$ Overload ($g$, $p$) | Unique/Player | $\Delta$ Unique | $H{=}2$ Rate |
|---|---|---|---|---|---|---|---|---|
| **Full Adaptive BH-BRS v0.4** | `0.20037` | `0.00000` (ref) | `0.00000` | `0.03958` | `0.00000` (ref) | `10.57` | `0.00` | `0.138` |
| **$-$ EM-IRT (Heuristic Model)** | `0.21422` | **`+0.01385`** ($g=+2.08$, $<10^{-6}$) | `+0.00178` | `0.08383` | **`+0.04425`** ($g=+3.35$, $<10^{-6}$) | `8.79` | `-1.79` | `0.139` |
| **$-$ Chance Constraint ($\alpha{=}1.0$)** | `0.20046` | `+0.00009` ($p=0.41$) | `-0.00143` | `0.04875` | **`+0.00917`** ($g=+0.80$, $<10^{-6}$) | `10.01` | `-0.56` | `0.140` |
| **$-$ Diversity Term ($w_n{=}0$)** | `0.20359` | **`+0.00322`** ($g=+0.73$, $4\times 10^{-6}$) | `+0.00428` | `0.04050` | `+0.00092` ($p=0.50$) | **`7.88`** | **`-2.69`** | `0.140` |
| **$-$ Concave Div (Std Novelty, v3)** | `0.20263` | `+0.00225` ($g=+0.49$, $6\times 10^{-4}$) | `+0.00428` | `0.04075` | `+0.00117` ($p=0.43$) | **`7.93`** | **`-2.65`** | `0.000` |
| **$-$ $H{=}2$ Lookahead ($H{=}1$ Ctrl)** | `0.20195` | `+0.00157` ($g=+0.55$, $4.7\times 10^{-4}$) | **`+0.01327`** ($g=+1.40$) | `0.03933` | `-0.00025` ($p=0.82$) | `10.61` | `+0.04` | `0.000` |
| **$-$ Adaptive Gate (Always $H{=}2$)** | `0.20045` | `+0.00007` ($g=+0.03$, $p=0.75$) | `0.00000` | `0.03933` | `-0.00025` ($p=0.90$) | `10.53` | `-0.05` | `1.000` |
| **$-$ $K$-BOCPD Regime Switching** | `0.19913` | `-0.00124` ($g=-0.33$, $p=0.052$) | `+0.00052` ($p=0.041$) | `0.03908` | `-0.00050` ($p=0.80$) | `10.34` | `-0.23` | `0.133` |
| **$-$ OOD Uncertainty Slope** | `0.20037` | `0.00000` ($p=1.0$) | `0.00000` | `0.03958` | `0.00000` ($p=1.0$) | `10.57` | `0.00` | `0.138` |
| **$-$ Anchor Preservation** | `0.20037` | `0.00000` ($p=1.0$) | `0.00000` | `0.03958` | `0.00000` ($p=1.0$) | `10.57` | `0.00` | `0.138` |

---

## 2. Value-Added vs. Marginal / Conditional Components

- **High-Value Core Pillars:**
  1. **EM-IRT Surrogate:** Single largest driver of both tracking accuracy ($\Delta\text{mm} = -0.0139$) and overload prevention (cuts empirical overload from `8.38%` down to `3.96%`).
  2. **Concave Coverage Diversity (`w_n=0.14`):** Expands encounter variety by **`+2.69` unique encounters/player** (`7.88 -> 10.57`) *while also lowering difficulty mismatch* (`-0.0032`) via informative exploration.
  3. **Asymmetric Chance Constraint ($\alpha=0.20$):** Cuts empirical overload by **`0.92` percentage points** (`4.88% -> 3.96%`) with negligible tracking cost (`0.00009`).
  4. **Adaptive Horizon ($H=2$ Gating):** Delivers the **entire cold-start benefit** of $H=2$ (`-0.0133` at $t<4$) while cutting Always-$H{=}2$ lookahead frequency from `100%` to **`13.8%`** with zero tracking loss.
- **Conditional / Stationary-Tradeoff Components:**
  5. **$K$-BOCPD Regime Switching (`skill_hazard=0.045`):** Under stationary-skill cohorts (where only playstyle shifts at step 12), nonzero hazard diffusion incurs a slight **`0.00124` stationary tracking tax** (`p=0.052`) and `-0.58 pp` flow difference in exchange for minor cold-start & diversity gains.
  6. **OOD Slope & Anchor Preservation:** Neutral (`0.0000`) inside standard 4-region training distributions; OOD penalty is designed specifically for out-of-distribution structural novelty.
