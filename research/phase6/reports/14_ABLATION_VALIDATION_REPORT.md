# CAPER Phase 6 — Ablation Validation Report

Cross-verified directly against `experiments/results_v5/ablation_50seed_results.json` (`N=50` paired seeds `2000..2049`).

| Component Tested | Removal Impact on `diff_mismatch` | Removal Impact on `cold_mismatch` | Removal Impact on `overload` | Removal Impact on `unique` | Phase 6 Value Verdict |
|---|---|---|---|---|---|
| **EM-IRT Surrogate** | `+0.01385` ($g=+2.08$) | `+0.00178` | **`+0.04425`** ($g=+3.35$) | `-1.79` | **Essential Core Pillar** |
| **Concave Diversity (`w_n=0.14`)** | `+0.00322` ($g=+0.73$) | `+0.00428` | `+0.00092` | **`-2.69`** ($g=-4.33$) | **Essential Variety & Exploration Pillar** |
| **Asymmetric Chance Constraint** | `+0.00009` (n.s.) | `-0.00143` | **`+0.00917`** ($g=+0.80$) | `-0.56` | **Essential Safety Pillar** |
| **$H{=}2$ Lookahead (Cold Start)** | `+0.00157` ($g=+0.55$) | **`+0.01327`** ($g=+1.40$) | `-0.00025` (n.s.) | `+0.04` | **High Value in Cold Start / Short Sessions ($T\le 6$)** |
| **Adaptive Horizon Gate** | `+0.00007` ($p=0.75$) | `0.00000` | `-0.00025` | `-0.05` | **High Compute Efficiency Value (`13.8%` vs `100%` $H{=}2$)** |
| **$K$-BOCPD Regime Switching** | **`-0.00124`** ($p=0.052$) | `+0.00052` | `-0.00050` | `-0.23` | **Conditional / Mixed:** minor stationary hazard tax; must verify under jump sensitivity (Stage G) |
| **OOD Uncertainty Slope** | `0.00000` | `0.00000` | `0.00000` | `0.00` | **Neutral In-Distribution** (does not hurt ID; fails to prevent unseen-archetype overload in Frostpeak) |
| **Anchor Preservation** | `0.00000` | `0.00000` | `0.00000` | `0.00` | **Neutral on Standard Cohort** |

**Key Audit Takeaway:** Not every module adds gain on every scenario. **OOD inflation slope** and **anchor preservation** add complexity without measurable benefit on standard 4-region cohorts, and **$K$-BOCPD hazard** imposes a minor stationary tracking tax. Honest IEEE reporting requires keeping these neutral/negative findings visible rather than deleting them.
