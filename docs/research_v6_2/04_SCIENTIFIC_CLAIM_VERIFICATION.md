# 04 — Scientific Claim Verification

| Term / Claim | Previous Framing (P6.1) | Phase 6.2 Verified Framing | Basis |
|---|---|---|---|
| **Leakage-free** | "Leakage-Free Non-Oracle Pipeline" | **Non-oracle, player-disjoint training** (excludes simulator ground-truth skill labels) | More narrowly supported than universal leakage freedom |
| **Calibrated** | Implied guaranteed calibration | **Post-refit uncertainty scaling**; notes small-sample variance `[0.8692, 0.9923]` and i.i.d. violation | `calibration_audit.json`, Supp. G |
| **Preregistered** | "Preregistered falsification" | **Pre-specified 30-seed falsification protocol** (committed prior to execution, internal not OSF-registered) | Avoids implying external public registry |
| **Safe / Safety** | "Overload risk control" / "safe set" | **Predicted overload chance constraint** (`R_over <= alpha`); explicitly distinguishes predicted vs. empirical safety | `adaptive_bh_brs.py`, failure modes |
| **Real-time** | "<5 ms real-time loop" | **`4.28 ms` mean, `11.97 ms` p95 algorithm-only latency** (soft real-time suitability, not hard frame deadline) | `scalability_and_quadrature.json` |
| **Generalizable** | Broad generalization wording | **Generalization within 11 evaluated synthetic regimes**; explicitly reports 2 failure modes | `generalization_20seed_results.json` |
| **Bayesian optimal / Dual control** | "Adaptive Dual-Control Approximation" | **Adaptively gated two-step lookahead**; states explicitly it does *not* solve a globally optimal belief-space MDP | `adaptive_bh_brs.py` |
| **EVSI** | Occasionally unqualified EVSI | **Heuristic non-negative EVSI proxy** (non-convexity probe `-0.125`) | Supp. B |
| **EM-IRT** | "EM-IRT" (implied exact marginal MLE) | **EM-inspired alternating estimation** (Random Forest M-step + rank-reanchored grid E-step) | `train_difficulty_v3.py` |
| **Submodular diversity** | Concave diversity | **Normalized concave-coverage diversity**; explicitly notes $(1-1/e)$ set-function bounds do *not* hold | `adaptive_bh_brs.py` |
| **GEQ variety subscale** | Claimed GEQ had a "variety" subscale | **Corrected:** GEQ core has 7 subscales (Flow, Challenge, Competence, Immersion, Positive Affect, Negative Affect, Tension/Annoyance); **no variety subscale** | IJsselsteijn et al. (2013) verified via web search |
| **Always-`H=2` equivalence** | "Tracking parity" / "matches" | **"No statistically significant full-session mismatch difference was detected"** (`p = 0.752` / Holm `1.0`) | Non-significance ≠ equivalence |
