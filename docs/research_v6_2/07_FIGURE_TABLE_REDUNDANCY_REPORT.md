# 07 — Figure and Table Redundancy Report

| Element | Disposition | Rationale |
|---|---|---|
| **Fig. 1 (`fig1_architecture.pdf`)** | **ADDED (Main)** | New vector closed-loop architecture diagram matching `AdaptiveBhBrsEngine` exactly; fixes absence of visual pipeline overview |
| **Fig. 2 (`fig2_benchmark50.pdf`)** | **RETAINED (Main)** | Visualizes cold-start vs full-session CIs and overload constraint $\alpha = 0.20$ (complements Table I) |
| **Fig. 3 (`fig3_calibration.pdf`)** | **RETAINED (Main)** | Essential convergence/sign-flip and 120-player reliability diagram (no table duplicate) |
| **Fig. 4 (`fig4_latency_scaling.pdf`)** | **RETAINED (Main)** | Visualizes median/mean/p95 spread and linear uncached pool scaling (complements Table II) |
| **Old Ablation Plot** | **MOVED → Supp. Fig. S1** | Avoided duplicating Table III while preserving 95% CI forest bars in Supplement F |
| **Old Generalization Plot** | **MOVED → Supp. Fig. S2** | Avoided duplicating Table IV while preserving visual comparison & failure markers (`*`) in Supplement F |
| **Old Sensitivity Plot** | **MOVED → Supp. Fig. S3** | Secondary hyperparameter sweep; key knee/monotonicity summarized in RQ4 |
| **Table I** | **RETAINED (Main)** | All 15 evaluated algorithms, simplified names, bold non-oracle winners (ties shared) |
| **Table II** | **RETAINED (Main)** | Controlled algorithm-only vs separate HTTP service timing (reordered to match RQ2!) |
| **Table III** | **RETAINED (Main)** | Single-component 50-seed ablations (reordered to match RQ3!) |
| **Table IV** | **RETAINED (Main)** | All 11 generalization scenarios with failure regimes marked (reordered to match RQ4!) |

*All 4 main figures, all 4 main tables, and Algorithm 1 appear in exact reading order before `References`.*
