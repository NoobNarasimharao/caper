# 05 — Methodology Completeness Audit (Code-to-Manuscript Verification)

Direct inspection of `algorithm/v4/adaptive_bh_brs.py`, `algorithm/v4/belief_v4.py`, `algorithm/v3/belief_v3.py`, `algorithm/v4/ood_calibrator.py`, `models/difficulty_model_v3/train_difficulty_v3.py`, `simulation/outcome_model.py`, `simulation/outcome_model_v3.py`, and `experiments/v5/run_v5_independent_eval.py` caught and corrected **7 concrete documentation mismatches** from Phase 6.1:

| Component | Phase 6.1 Text (Stale/Wrong) | Actual Production Code | Corrected in Phase 6.2? |
|---|---|---|---|
| `lookahead_gamma` | `0.25` | **`1.40`** | **Yes** (Sec. IV-D, Supp. A) |
| `lookahead_top_m` | `5` | **`8`** | **Yes** (Sec. IV-D, Alg. 1, Supp. A) |
| `history_window` | `5` | **`8`** (decay `0.65`) | **Yes** (Sec. IV-C, Supp. A) |
| Base score $J_1(a)$ | Omitted | **`0.50 Q_d + 0.18(1-u_b)Q_b + 0.18 S_div + 0.14 Q_c + 0.09 u_b`** | **Yes** (Eq. 4) |
| Empty-set fallback | `Q_d - 0.55 R_over` | **Restrict to `R_over <= min + 0.025`, maximize `J_total`** | **Yes** (Sec. III, Alg. 1) |
| `skill_hazard` / `local_drift` | `0.045` / `0.025` | **`0.025` / `0.032`** (default in `BeliefConfigV3`) | **Yes** (Sec. IV-B, Fig. S3, Supp. A) |
| `EM-IRT` iterations & split | Implied 12 iters | **`5` cross-fitted iterations**, 26 tr / 9 val / 9 test players | **Yes** (Sec. IV-A, Supp. A) |

Also verified and disclosed explicitly:
- **Screening criterion:** `J_1(a) + 0.15 * sigma_ep(a)` (`adaptive_bh_brs.py:315`).
- **Shared simulator–generator formula:** Both `outcome_model.py` and `adaptive_bh_brs.py` share `0.22 + 0.63*theta` and `sigma_Q = 0.18`.
- **Metric ground-truth reference:** `diff_mismatch`, `flow_hit`, and `overload_violation` are computed against ground-truth region-clipped `D*_true`, not estimated `D*`.
