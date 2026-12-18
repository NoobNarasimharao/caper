# Pre-Recruitment Ethics & Governance Readiness Checklist

Must reach 100% completion BEFORE switching `formal_collection_enabled = True` in `study_configurations`:

- [ ] Faculty research supervisor review of [HUMAN_STUDY_PROTOCOL.md](file:///E:/CAPER/docs/research_v4/HUMAN_STUDY_PROTOCOL.md) completed.
- [ ] Institutional Review Board (IRB) / Research Ethics Committee (REC) application submitted with customized [PARTICIPANT_INFORMATION_DRAFT.md](file:///E:/CAPER/docs/research_v4/PARTICIPANT_INFORMATION_DRAFT.md) & [INFORMED_CONSENT_DRAFT.md](file:///E:/CAPER/docs/research_v4/INFORMED_CONSENT_DRAFT.md).
- [ ] Official institutional approval letter / reference number entered into `ethics_protocol_ref` via `POST /api/study/config`.
- [ ] Pilot study (`N = 6–12`) executed strictly under `study_tier="pilot"`, tutorial clarity, session length, and per-encounter probe intrusiveness verified, and protocol frozen ([PILOT_STUDY_PROTOCOL.md](file:///E:/CAPER/docs/research_v4/PILOT_STUDY_PROTOCOL.md)).
- [ ] Confirmed zero PII stored in SQLite (`participants`, `study_sessions`, `encounter_events`, `questionnaire_responses`).
- [ ] Verified `consent_records` table excluded from CSV/JSON research exports (`GET /api/study/admin/export`).
- [ ] Verified `formal_collection_enabled=False` currently blocks unauthorized formal enrollments (`HTTP 403` verified in automated tests).
- [ ] Researcher Admin Key rotated away from local default `caper-research-admin-local` via `CAPER_RESEARCHER_KEY` environment variable prior to lab deployment.
- [ ] Verified `hide_comparative_outcomes=True` enforces anti-peeking blinding lock during active formal enrollment.
