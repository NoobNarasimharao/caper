# Study API Documentation (`/api/study/*`)

**Router Source:** [study.py](file:///E:/CAPER/api/routes/study.py) | Preserves full backward compatibility with all existing `/api/player/*`, `/api/encounter/*`, `/api/world/*`, and `/api/experiments/*` endpoints.

---

## Participant-Facing Endpoints (Strictly Blinded)

| Method & Route | Purpose & Guarantees |
|---|---|
| `GET /api/study/config` | Returns active `config_version`, `formal_collection_enabled` gate, `encounters_per_block`, `rest_break_seconds`, `enable_per_encounter_rating`, and full versioned questionnaire schemas. |
| `POST /api/study/session/create` | Validates adult/consent checkboxes (`400` if false), enforces `formal_collection_enabled` gate (`403` on formal tier if disabled), creates separated `ConsentRecordORM`, pre-assigns balanced 6-order Latin square `ABC..CBA`, and creates isolated blocks (`Part 1`, `Part 2`, `Part 3`). Returns zero algorithm identifiers. |
| `GET /api/study/session/{session_id}` | Returns neutral workflow step, block completion counters, and completed questionnaire list (blind). |
| `POST /api/study/session/{session_id}/start` | Verifies active consent and transitions `created -> active`. |
| `POST /api/study/session/{session_id}/block/start` | Enforces sequential block completion (`1 -> 2 -> 3`, else `409`) and resets isolated block slot engine state. |
| `POST /api/study/session/{session_id}/encounter/next` | Hydrates **only** current block history, runs assigned Condition engine, logs `AlgorithmDecisionORM` + server latency (`algorithm_inference_ms`, `backend_processing_ms`), and returns blinded squad list. |
| `POST /api/study/session/{session_id}/telemetry` | **Idempotent** via `idempotency_key`; updates isolated block belief posterior, stores `StudyEncounterEventORM` + `PlayerStateSnapshotORM`, and records `client_rtt_ms` + `total_generation_delay_ms`. Rejects missing/withdrawn sessions (`409`). |
| `POST /api/study/session/{session_id}/block/complete` | Marks block complete; records minor/moderate `ProtocolDeviationORM` if ended early. |
| `POST /api/study/session/{session_id}/questionnaire` | **Idempotent** via `idempotency_key`; validates Likert bounds (`422` on invalid input) and scores FSS/IMI subscales cleanly. |
| `POST /api/study/session/{session_id}/deviation` | Logs technical error, timeout, or stuck recovery event. |
| `POST /api/study/session/{session_id}/complete` | Verifies all 3 blocks finished (`409` otherwise) and marks session completed. |
| `POST /api/study/session/{session_id}/withdraw` | Unconditional withdrawal at any step; creates `WithdrawalRecordORM` tombstone and permanently purges telemetry/snapshots/questionnaires when `delete_telemetry=true`. |

---

## Researcher-Only Endpoints (`X-CAPER-Researcher-Key` Required -> `403` Otherwise)

| Method & Route | Purpose & Safeguards |
|---|---|
| `POST /api/study/config` | Updates study flags (`formal_collection_enabled`, `hide_comparative_outcomes`, `ethics_protocol_ref`, block length). |
| `GET /api/study/admin/sessions?tier=...` | Lists sessions filtered strictly by `pilot`, `formal`, `automated_test`, or `all`. |
| `GET /api/study/admin/session/{session_id}/detail` | Complete per-session encounter timeline, Bayesian belief snapshots, FSS/IMI scores, deviations, and split latencies. |
| `GET /api/study/admin/summary?tier=...` | Cohort metrics & condition comparison; **locks comparative outcomes** when `tier=formal` & `hide_comparative_outcomes=True`. |
| `GET /api/study/admin/export?tier=...&table=...&fmt=...` | Downloads `csv` or `json` across `encounters`, `questionnaires`, `sessions`, or `manifest`; excludes `consent_records` and automated-test sessions from research tiers. |
