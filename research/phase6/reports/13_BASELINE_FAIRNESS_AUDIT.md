# CAPER Phase 6 — Baseline Fairness Audit

| Audit Criterion | Fixed / Random | Continuous DDA (Heur. / EM-IRT) | Cold LinUCB | Warm D-LinUCB / Warm TS / Warm FBCA | Oracle v1/v2 (`CC-MOR`, `BRS-EC`, `DDA-Oracle`) | `BRS-EC-Cal H=1` / `Always H=2` / `Adaptive v0.4` |
|---|---|---|---|---|---|---|
| **Identical Candidate Pools** | Yes | Yes | Yes | Yes | Yes | Yes |
| **Identical Evaluation Seeds** | Yes (`2000..2049`) | Yes | Yes | Yes | Yes | Yes |
| **Equivalent Offline Info (No `true_skill`)** | Yes | Yes (`EM-IRT` uses identical `ml_v3`) | Yes (cold) | Yes (`observable_offline_cohort_v3.csv`) | **NO (segregated Oracle)** | Yes (`ml_v3`) |
| **Safety Constraint Access** | No | No | No | No | `BRS-EC` partial | Yes ($\alpha=0.20$) |
| **Hyperparameter Parity** | Fixed | Standard default (`gain_k=0.45`) | Default `alpha=0.45` | Down-weighted warm prior (`~12 eff. enc.`) | Legacy v1/v2 | Frozen v0.4.0 |
| **Compute Budget** | `<0.1 ms` | `<0.5 ms` | `<1 ms` | `~1–3 ms` | `~2–4 ms` | `3.89–7.40 ms` |

## Fairness Assessment & Nuances
1. **Forward-Model Matched DDA (`continuous_dda_em_irt`):** Adding this baseline removes the unfair advantage of comparing Bayesian EM-IRT against heuristic DDA. Adaptive BH-BRS still beats it cleanly (`0.2004` vs `0.2241`, `50/50` seeds).
2. **Contextual Bandits (`Warm D-LinUCB`, `Warm TS`, `Warm FBCA`):** All receive the identical observable offline CSV used for EM-IRT, down-weighted so online personalization adapts. *Caveat:* Bandits lack explicit Student-$t$ changepoint resets and asymmetric chance constraints, and linear/RBF kernels are less expressive than the cross-fitted RF surrogate on non-linear archetype interactions.
3. **Rule-Based Heuristic DDA (`continuous_dda_heuristic`):** Remains a surprisingly competitive, ultra-cheap baseline (`0.2085` mm, **`0.0246` overload** — safer than Adaptive v0.4's `0.0396`!). It is **not** weakened and is prominently reported.
4. **Matched $H{=}1$ Control (`brs_ec_cal_h1`):** Verified bit-identical to `H=2` when `lookahead_gamma=0.0` (exact pool, weights, calibration, and anchor parity).
