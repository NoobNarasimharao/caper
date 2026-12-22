# Human Crossover Evaluation Protocol (IRB-Ready Future Study Plan)

**Deployment Gate Status:** **`formal_collection_enabled = False`** — formal participant recruitment and data collection remain strictly disabled until institutional ethics (IRB) approval, faculty supervision, and interactive licensed Unity Editor Play-mode validation are complete. **Zero human participant data have been collected or simulated as real.**

---

## 1. Study Design & Counterbalancing
- **Design:** Single-session randomized **3-condition within-subjects crossover** (3 conditions $\times$ 6 encounters/condition = 18 encounters; optional extended `T=10` variant documented in [`POWER_ANALYSIS_REPORT.md`](file:///E:/CAPER/docs/research_v5/POWER_ANALYSIS_REPORT.md)):
  - **Condition A:** `Continuous DDA` (`ContinuousDDABaseline` with live strain adaptation verified in Phase 5).
  - **Condition B:** `BRS-EC-Cal H=1` (EM-IRT + K-BOCPD + asymmetric chance constraint, strictly one-step lookahead).
  - **Condition C:** `Adaptive BH-BRS v0.4.0` (cold-or-shift gated two-step GH3 EVSI proxy).
- **Counterbalancing:** Participants assigned uniformly across all **6 balanced condition orders** (`ABC, ACB, BAC, BCA, CAB, CBA`) using modulo-balanced server assignment. Participants remain blind to condition labels (`Blinded Block 1/2/3`).
- **Sample Size Targets:** Minimum `N = 24` for large effects ($d_z \ge 0.70$), **`N = 36`** interim, and **`N = 48`** confirmatory (8 full Latin-square blocks, $>83\%$ Holm-adjusted power at $d_z = 0.50$).

## 2. Eligibility, Privacy & Anonymization
- **Inclusion Criteria:** Adults aged $\ge 18$ years providing written informed consent, normal or corrected-to-normal vision, able to play third-person keyboard/mouse combat encounters for 20–30 minutes.
- **Exclusion Criteria:** Self-reported photosensitive epilepsy, severe motion/simulation sickness, or inability to provide informed consent.
- **Privacy & Anonymization:** Pseudonymous UUID tokens (`study_p_<hash>`) replace any real names/emails; SQLite (`caper.db`) stores strictly behavioral action counts, scalar ratings, and condition assignments with zero PII. Consent forms are stored offline separately from study databases.
- **Voluntary Withdrawal:** Participants may pause or withdraw at any moment via on-screen quit control without penalty; withdrawn partial sessions are flagged and purged upon request prior to aggregate release.

## 3. Instruments & Measures
- **In-Game Telemetry:** Combat duration, damage dealt/received, offensive/defensive/evasive action counts, resource consumption, encounter completion/survival, difficulty mismatch, empirical overload (`> target + 0.25`).
- **Per-Block Subjective Measures (Likert 1–7 & GEQ-aligned subscales from IJsselsteijn et al., 2013):**
  1. Perceived Challenge Fit (1 = far too easy, 4 = optimal match, 7 = overwhelmingly difficult).
  2. Engagement & Immersion.
  3. Flow State (challenge-skill balance, focus).
  4. Perceived Encounter Variety / Non-Repetition.
  5. Adaptation Responsiveness / Fairness.
- **Post-Session Comparison & Usability:** Blind forced preference ranking across Blocks 1–3 + System Usability Scale (SUS) / short UI usability probe.

## 4. Preregistered Hypotheses & Statistical Analysis Plan
- **H1 (Telemetry Overload Safety):** `Conditions B & C` exhibit significantly lower empirical overload rate ($D > D^* + 0.25$) than `Condition A`.
- **H2 (Cold-Start Challenge Alignment):** `Condition C` achieves lower cold-start ($t < 4$) perceived/objective challenge mismatch than `Condition B` and `Condition A`.
- **H3 (Perceived Variety & Engagement):** `Conditions B & C` yield higher perceived variety and engagement than `Condition A`.
- **Analysis Pipeline ([`analyze_human_study.py`](file:///E:/CAPER/experiments/study_analysis/analyze_human_study.py)):** Within-subject paired comparisons (Friedman omnibus followed by Holm-Bonferroni corrected Wilcoxon signed-rank tests + linear mixed-effects sensitivity check controlling for condition order and period/carryover effects).

## 5. Pilot Study & Pre-Launch Gate Checklist
1. [ ] Institutional Ethics / IRB Exemption or Approval Letter secured.
2. [ ] Licensed Unity Editor executes `CAPER -> Attach Phase 4 Study Workflow` on `CAPER_Prototype.unity` and completes live Play-mode dry runs across all 6 orders (`is_automated_test = True`).
3. [ ] Pilot ($N=6$, 1 complete Latin square) checks encounter pacing fatigue, telemetry timestamp integrity, and UI readability prior to enabling `formal_collection_enabled = True`.
