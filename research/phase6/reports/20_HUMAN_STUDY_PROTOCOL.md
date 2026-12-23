# CAPER Phase 6 — Human Study Protocol & External Validity Audit

**Verified Status of Human Data (`caper.db`):** **`participants = 0`, `consent_records = 0`, `study_sessions = 0`, `questionnaire_responses = 0`, `withdrawal_records = 0`.**  
No genuine human-subject evaluation has been conducted. Formal data collection remains strictly disabled (`formal_collection_enabled = False`).

## 1. Study Design Summary (Future Work)
- **Research Questions:**
  - RQ1: Do `Conditions B & C` reduce perceived/observed overload spikes relative to `Condition A` (`Continuous DDA`)?
  - RQ2: Does `Condition C` (`Adaptive BH-BRS v0.4.0`) improve cold-start challenge alignment and engagement compared to matched `H=1` (`Condition B`)?
  - RQ3: Does concave diversity improve perceived variety without hurting perceived fairness?
- **Design:** Within-subjects $3 \times 3$ crossover (`A`: Continuous DDA, `B`: BRS-EC-Cal $H{=}1$, `C`: Adaptive BH-BRS v0.4.0), counterbalanced across all **6 balanced Latin-square orders** (`ABC, ACB, BAC, BCA, CAB, CBA`).
- **Block Length:** `T = 6` encounters/condition isolates cold-start differences (`66.87%` $H{=}2$ activation, `C-B = -0.00953`), but `T = 10–12` is needed to evaluate steady-state hysteresis or mid-session shifts.
- **Sample Size (Verified Non-Central $t$ + Wilcoxon ARE):**
  - `N = 24`: 80% Holm-adjusted ($\alpha/3 = 0.0167$) power only for $d_z \ge 0.705$.
  - **`N = 36`**: 80% Holm-adjusted power for $d_z \ge 0.5625$.
  - **`N = 48`**: 83.2% Holm-adjusted power for classic medium effect $d_z = 0.50$ (recommended confirmatory target).
- **Eligibility & Withdrawal:** Adults $\ge 18$ years, written informed consent, no self-reported photosensitive epilepsy/severe motion sickness. One-click withdrawal flags and deletes partial session data on request.
- **Instruments:** Live action telemetry (`raw_telemetry_json`), GEQ-aligned 1–7 Likert subscales (challenge fit, engagement, flow, variety, fairness/responsiveness), forced blind preference ranking, and SUS usability probe.
- **Impact of Absence on Publication:** Materially limits claims about **subjective human player experience** (flow, enjoyment, frustration). Simulation-only claims remain defensible for an algorithmic/empirical *IEEE Transactions on Games* paper if clearly scoped and framed honestly.
