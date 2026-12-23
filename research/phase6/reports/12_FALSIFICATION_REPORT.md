# CAPER Phase 6 — Falsification Report

Dedicated summary of every **failed, reversed, or inconclusive** hypothesis discovered during independent Phase 6 falsification (`3000..3029`).

1. **Failure Mode 1 — Abrupt Bidirectional Skill Jumps ($\pm 0.30$):**
   Adaptive BH-BRS lost to `Continuous DDA (EM-IRT)` (`0.2420` vs `0.2345`, $p = 3.90 \times 10^{-5}$, `6/30` wins) AND to `Continuous DDA (Heuristic)` (`0.2262`, overload `0.0606` vs `0.0872`). Cause: Student-$t$ ($\nu=4$) outlier damping + low hazard (`0.045`) deliberately resist large jumps to suppress false resets.
2. **Failure Mode 2 — Unseen `frostpeak_citadel` + 2 Unseen Archetypes (`pyromancer`, `warden`):**
   Adaptive BH-BRS lost to `Continuous DDA (EM-IRT)` on **both** mismatch (`0.2559` vs `0.2508`, $p = 0.0087$) and overload (`0.0613` vs `0.0500`, $p = 0.0036$), and lost to `Continuous DDA (Heuristic)` on overload (`0.0241`). Cause: zero-shot mapping of unknown archetypes without surrogate retraining + tight 5-candidate pool.
3. **Failure Mode 3 — Conservative Overload Advantage of Simple Rule-Based DDA:**
   Across **10 of 12** scenarios (including `nominal_control`: `0.0240` vs `0.0336`, and `sparse_short_T4`: **`0.0010` vs `0.0292`**!), `Continuous DDA (Heuristic)` recorded **lower empirical overload** than Adaptive BH-BRS. Both stay far below $\alpha = 0.20$, so Adaptive BH-BRS is NOT unsafe — but claims of "safest method" would be false.
4. **Reversed Hypothesis H6 (`calibration_mismatch_overconf`):**
   Shrinking $\hat{\sigma}_{\text{tot}}$ by `0.5x` lowered overload (`0.0336 -> 0.0247`). Because $\hat{\mu}$ is well-calibrated, smaller $\sigma_{\text{tot}}$ sharpens posterior likelihood updates and prevents overly diffused risk margins from forcing awkward boundary selections.
5. **Audit Defect Found in Own Script (`P6-12`, `delayed_telemetry_1step`):**
   In `run_phase6_falsification.py`, queuing an update for `step_idx + 1` executed right *before* step `t+1` selection — identical to synchronous feedback (`0.2015 == 0.2015`). Reported transparently as inconclusive rather than falsely claiming delay robustness.
