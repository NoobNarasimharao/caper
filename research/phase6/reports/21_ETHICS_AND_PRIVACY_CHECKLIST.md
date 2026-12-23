# CAPER Phase 6 — Research Ethics & Privacy Checklist

| Item | Requirement | Verified Repository Status |
|---|---|---|
| **Institutional Ethics / IRB Approval** | Required before any human recruitment or formal session | **Not obtained** — must be secured by author prior to enabling study |
| **Formal Data Collection Gate** | Default disabled in backend & DB | **PASS** (`formal_collection_enabled = False`; `0` participants in `caper.db`) |
| **No Fabricated Human Data** | Zero simulated players presented as human | **PASS** (verified directly in `caper.db` and manuscript text) |
| **Pseudonymization & PII Separation** | UUID tokens in DB; zero emails/names stored | **PASS** (`study_db.py` schema stores pseudonymous participant IDs & action counts only) |
| **Informed Consent & Withdrawal** | Explicit consent table & withdrawal records | **PASS** (tables implemented in `api/study_db.py`; text draft ready in `docs/research_v4/`) |
| **Credential & Secret Hygiene** | Zero hardcoded API keys, tokens, or personal credentials | **PASS** (no secrets in git history/tracked Phase 5–6 files) |
| **Author Identity & Funding Integrity** | No invented affiliations, co-authors, or grants | **PASS** (`author_config.tex` uses confirmed single-author info; funding/acknowledgments omitted pending confirmation) |
| **AI-Assisted Writing Disclosure** | IEEE PSPB Operations Manual compliance | **Pending Author Entry** (placeholder tracked in `30_IEEE_SUBMISSION_CHECKLIST.md`) |
