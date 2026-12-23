# CAPER Phase 6 — Robustness Analysis

Synthesizes Phase 5 generalization (`2100..2119`, 20 seeds) and Phase 6 preregistered falsification (`3000..3029`, 30 seeds):

## 1. Stable Operating Regions (Verified Robust)
- **Nominal & Long-Horizon Stationary (`T=30`, `T=60`):** Zero hazard accumulation (`T=60`: `0.2011 / 0.0360` vs `T=30`: `0.2015 / 0.0336`).
- **Severe Telemetry Noise & Dropout (`sigma=0.25`, `40%` missing):** Maintains clear advantage over `Continuous DDA (EM-IRT)` (`0.2147` vs `0.2355`; `0.2045` vs `0.2235`) and matched `H=1`.
- **Short Cold-Start Sessions (`T=4`, `T=6`):** Strongest advantage of Adaptive BH-BRS over `H=1` (`T=4`: `0.2269` vs `0.2385`; `T=6`: `0.2163` vs `0.2285`).
- **Extreme Novice Cohort (`true_skill in [0.10, 0.22]`):** Robust recovery (`0.1298` vs `0.2025` for `ddaIRT` and `0.1500` for `ddaHeur`).

## 2. Fragile Operating Regions & Failure Boundaries
- **Abrupt Bidirectional Skill Jumps ($\pm 0.30$):** Both `Continuous DDA (EM-IRT)` (`0.2345`) and `Heuristic DDA` (`0.2262`) beat `Adaptive BH-BRS` (`0.2420`) on mismatch; sensitivity shows $h \in [0.10, 0.20]$ reduces jump error to `0.2330` at the expense of higher stationary mismatch (`0.2057–0.2138`) and excessive $H{=}2$ activation (`26–66%`).
- **Unseen Content (`frostpeak_citadel` + 2 new archetypes, zero refit):** `Continuous DDA (EM-IRT)` outperforms on both mismatch (`0.2508` vs `0.2559`) and overload (`0.0500` vs `0.0613`).
- **Overload vs. Heuristic DDA:** Simple rule-based DDA maintains lower raw overload in `10/12` stress scenarios (e.g., `0.0010` vs `0.0292` at `T=4`), though Adaptive BH-BRS achieves better mismatch and variety.
