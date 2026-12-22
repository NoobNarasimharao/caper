# Master Research Audit (CAPER Phase 5)

**Subject:** Comprehensive technical, mathematical, statistical, and publication-readiness audit of CAPER (`v0.1.0` through `Adaptive BH-BRS v0.4.0`).  
**Target Publication Venue:** *IEEE Transactions on Games* (ToG) — Traditional Subscription Route (Simulation-Based Full Paper, $\le 10$ Pages).

---

## 1. Executive Summary of Audit Findings & Fixes Implemented

Across the full repository (Python algorithm core, EM-IRT offline modeling, simulation environments, Unity C# prototype, FastAPI/SQLite backend, React dashboard, and legacy Draft 2 manuscript), Phase 5 uncovered and resolved **7 high/medium methodological and engineering issues**:

| # | Area | Finding | Severity | Remediation Implemented |
|---|---|---|---|---|
| 1 | **Phase 4 Horizon Selection Leakage** | `run_v4_suite.py` chose the winning frozen policy among 3 candidates on the 30 test seeds (`1000..1029`). | **Major** | Froze `AdaptiveBhBrsConfig.frozen_v4()` and ran fresh independent **50-seed benchmark (`2000..2049`)** + **20-seed generalization (`2100..2119`)**. |
| 2 | **`horizon_mode` Silent Fallback Bug** | Unknown string `"fixed_h1"` silently fell through `_should_activate_h2()` to `return True` (`H=2` 100% of time!). | **High (Caught in Latency Bench)** | Updated `_should_activate_h2()` in [`adaptive_bh_brs.py`](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py) to raise `ValueError` on unknown modes and accept `"always_h1"` / `"always_h2"`. |
| 3 | **Anchor Propagation Inconsistency** | `BeliefStateV4` lacked overridden `simulate_hypothetical_skill_posterior`, causing drift inconsistency with `preserve_anchor=True` and `observation_count == 0`. | **Moderate** | Implemented exact method override in [`belief_v4.py`](file:///E:/CAPER/algorithm/v4/belief_v4.py) and added regression verification. |
| 4 | **`H=1` Control Pool Parity** | `H=2` and `H=1` scored slightly mismatched pools in edge branches. | **Moderate** | Patched [`selector_v3.py`](file:///E:/CAPER/algorithm/v3/selector_v3.py) and [`adaptive_bh_brs.py`](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py) so `H=2` with $\gamma=0$ equals `H=1` bit-for-bit. |
| 5 | **Study API Telemetry Drop & Condition A** | Wrong Pydantic kwargs silently dropped Unity telemetry into defaults; `ContinuousDDABaseline` did not adapt in `/api/study/*`. | **Critical (Prototype)** | Fixed schema mapping & SQLite persistence in [`study.py`](file:///E:/CAPER/api/routes/study.py), [`study_db.py`](file:///E:/CAPER/api/study_db.py), [`generators.py`](file:///E:/CAPER/experiments/baselines/generators.py), [`StudyFlowController.cs`](file:///E:/CAPER/unity_game/CAPERGame/Assets/Scripts/Study/StudyFlowController.cs). |
| 6 | **Theoretical Over-Claiming** | Lookahead claimed global Blackwell monotonicity (`-0.125` unclipped VoI exists near constraint boundary) & diversity claimed Nemhauser $(1-1/e)$ guarantee. | **Major (Scientific Framing)** | Corrected terminology to **heuristic non-negative EVSI proxy** and **normalized concave-coverage marginal diversity score** across docstrings and manuscript. |
| 7 | **Latency Inversion & Calibration Anomaly** | Phase 4 `Adaptive (3.624 ms) < H=1 (7.740 ms)` and `99.23%` coverage were measurement/finite-sample artifacts. | **Major (Empirical Accuracy)** | Re-benchmarked cleanly (`H=1: 3.89 ms < Adaptive: 4.28 ms < H=2: 7.40 ms`) and resolved `99.23%` across 5 seeds (`0.869–0.992`, mean `0.954`; 120-player `0.9544`). |

---

## 2. Verification Summary

- **Automated Regression Suite:** `43` tests passing (`38` existing + `5` Phase 5 math/audit tests in [`test_phase5_math_and_audit.py`](file:///E:/CAPER/tests/test_phase5_math_and_audit.py); rerun verified at completion).
- **Traceability:** Every verified equation, empirical claim, and honest failure case maps directly to versioned artifacts in `experiments/results_v5/` ([`SCIENTIFIC_CLAIM_TRACEABILITY.md`](file:///E:/CAPER/docs/research_v5/SCIENTIFIC_CLAIM_TRACEABILITY.md)).
- **Remaining Blockers Requiring Human Action:** Live interactive Unity Editor Play-mode validation (`ExitCode: 198` license blocker in headless batchmode), IRB ethics approval before enabling human study collection, and confirmation of co-authorship/funding metadata for the final Full ToG manuscript.
