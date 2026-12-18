# CAPER Within-Subjects Human Playtest Study Protocol

**Status:** Pre-Ethics Draft (`formal_collection_enabled = False`, pending supervisor & IRB/REC approval).

---

## 1. Study Design Summary

- **Design:** Three-condition randomized crossover (within-subjects), fully counterbalanced across all $3! = 6$ Latin-square orders (`ABC, ACB, BAC, BCA, CAB, CBA`).
- **Conditions (Blinded to Participants as Part 1, Part 2, Part 3):**
  - **Condition A:** `Continuous DDA` (Conventional scalar adaptive encounter difficulty baseline).
  - **Condition B:** `BRS-EC-Cal` ($H=1$ Bayesian matched control sharing identical `EM-IRT`, `K-BOCPD`, overload constraint, and submodular diversity).
  - **Condition C:** `Adaptive BH-BRS` (`caper-bhbrs-v0.4.0`, frozen `cold<4|shift` closed-loop Blackwell lookahead with OOD safety wrapper).
- **Workload:** `6` encounters per condition block (`18` formal encounters/participant across `3` blocks + `1` unscored practice encounter).
- **Expected Duration:** `30–45 minutes` total (Consent/Setup `5 min`, Tutorial+Practice `4 min`, `3` Blocks $\times$ `~6 min`, Surveys `8 min`, `2` mandatory $\ge 30\text{ s}$ rest breaks).

---

## 2. Eligibility Criteria

- **Inclusion Criteria:** Consenting adults ($\ge 18$ years), fluent in written English instructions, comfortable using standard Windows keyboard/mouse 3D third-person controls (`WASD` + Mouse Look), normal or corrected-to-normal vision.
- **Exclusion Criteria:** Under 18 years old, inability to read instructions safely, severe photosensitive epilepsy history triggered by 3D game motion, or non-consent.

---

## 3. Procedure & State Isolation

1. Participant reads [PARTICIPANT_INFORMATION_DRAFT.md](file:///E:/CAPER/docs/research_v4/PARTICIPANT_INFORMATION_DRAFT.md) and completes digital adult/consent confirmation (`consent_records` stored separately from gameplay telemetry).
2. Issued pseudonymous ID (`P-XXXXXXXX`) and random pre-assigned Latin-square order (locked in backend before gameplay starts).
3. Completes non-PII pre-study gaming experience questionnaire (`background_pre`), interactive controls tutorial, and unscored Practice Arena.
4. Plays Block 1, Block 2, and Block 3 (`Part 1`, `Part 2`, `Part 3`) with isolated fresh belief priors/history, optional `1–7` per-encounter challenge probe, validated FSS + IMI + exploratory post-block survey, and $\ge 30\text{ s}$ mandatory rest breaks between blocks.
5. Completes neutral post-study comparison (`final_comparison`) and sees transparent debriefing statement.

---

## 4. Stopping, Attrition, & Missing-Data Rules

- **Voluntary Withdrawal:** Allowed unconditionally at any step via Pause (`Esc`) or bottom button, with opt-in telemetry deletion (`delete_telemetry=True`).
- **Anti-Peeking Blinding Guard:** During active formal collection (`formal_collection_enabled=True`), `hide_comparative_outcomes=True` locks comparative admin outcome dashboards until `N_complete >= target` is reached (no optional stopping on emerging trends).
- **Incomplete Blocks:** Participants missing $\ge 1$ complete condition block are excluded from confirmatory paired Wilcoxon / Friedman lists and reported transparently in the CONSORT/attrition log; minor single-encounter technical restarts are logged in `protocol_deviations`.
