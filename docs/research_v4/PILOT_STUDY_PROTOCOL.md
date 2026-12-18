# Pilot Study Protocol (Technical & Feasibility Readiness)

**Target Sample:** `N_pilot = 6 to 12` consenting adult participants (1–2 complete 6-order Latin-square blocks), strictly tagged `study_tier = "pilot"`.  
**Strict Separation Rule:** Pilot participant data is used ONLY to validate feasibility, calibrate rest/probe UX, and detect bugs—it is **NOT pooled** into formal confirmatory hypothesis testing unless explicitly amended and re-approved in the IRB protocol prior to pilot launch.

---

## Pilot Evaluation Checklist

1. **Controls & Tutorial Clarity:** Verify participants master attack, block (`RMB`/`Shift`), and dodge (`Space`) inside the unscored Practice Arena without accidental enemy defeat loops or camera confusion.
2. **Session Duration & Fatigue:** Measure actual wall-clock time (`started_at -> completed_at`); confirm total elapsed time remains within `30–45 minutes` and `>= 30 s` rest breaks alleviate wrist/attention fatigue.
3. **Per-Encounter Challenge Probe Intrusiveness:** Inspect `perceived_challenge_rating` completion behavior and participant feedback (`technical_issues_note`); if participants report breaking combat flow, toggle `enable_per_encounter_rating = False` via `study_configurations` **prior** to formal freeze.
4. **Questionnaire Comprehension:** Verify median completion time of `post_block_fss_imi` and check for ceiling/floor anomalies or UI clipping on standard resolutions.
5. **Telemetry Completeness & Split Latency:** Confirm zero missing `idempotency_key`, `client_rtt_ms`, or `server_inference_ms` values across all pilot encounters (`encounters_completed == target_encounters`).
6. **Condition Isolation Audit:** Spot-check `player_state_snapshots` at `step_index = 1` of Blocks 2 and 3 to verify skill posterior & encounter history re-initialize identically to Block 1 priors.

---

## Post-Pilot Freeze Gate
Upon successful pilot completion, **freeze and commit**:
- Condition C algorithm binary/weights (`algorithm_v4_frozen_config.json`, `git_sha`),
- Unity standalone Windows build checksum & scene binary,
- `study_configurations` (`encounters_per_block`, `rest_break_seconds`, `enable_per_encounter_rating`),
- Exact questionnaire schema (`caper-q-v1.0`), statistical analysis script (`analyze_human_study.py`), and recruitment eligibility rules.
