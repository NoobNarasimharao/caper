# Telemetry Data Dictionary — CAPER Human Playtest Study

| Column / Field | Type | Unit / Range | Origin | Definition |
|---|---|---|---|---|
| `session_id` | string | `S-...` | Backend | Pseudonymous session identifier |
| `participant_id` | string | `P-...` | Backend | Pseudonymous participant ID (zero PII) |
| `study_tier` | enum | `pilot\|formal` | Backend | Dataset tier strictly isolated from automated tests |
| `is_automated_test` | bool | `true\|false` | Backend | True only for automated synthetic verification runs |
| `block_index` | int | `1, 2, 3` | Backend | Counterbalanced within-subject period number |
| `condition_id` | enum | `Condition_A/B/C` | Backend | Assigned experimental algorithm arm |
| `algorithm_version` | string | e.g. `caper-bhbrs-v0.4.0` | Engine | Exact algorithm build identifier |
| `encounter_id` | string | `SE-...` | Backend | Unique encounter identifier |
| `idempotency_key` | string | UUID / key | Unity Client | Prevents duplicate rows under network retries |
| `encounter_index_in_block` | int | `1..N` | Unity / API | Step number inside isolated block (`1..3` = early/cold phase) |
| `region_id` | string | region slug | Unity | Arena context (`northern_forest`, `ancient_ruins`, `rocky_mountains`) |
| `composition_signature` | string | e.g. `scoutx2\|guardx1` | Engine | Selected enemy archetype squad |
| `duration_sec` | float | seconds ($>0$) | Unity `Stopwatch` | Monotonic active combat elapsed time |
| `completed` / `player_survived` / `abandoned` | bool | `0\|1` | Unity | Encounter resolution outcomes |
| `health_loss_ratio` | float | $[0, 1]$ | Unity | Clamped `damage_taken / max_health` |
| `resource_consumption` | float | $[0, 1]$ | Unity | Clamped `resource_spent / max_resource` |
| `observed_gameplay_strain` | float | $[0, 1]$ | Python (`extract_observed_difficulty`) | Composite combat difficulty strain derived from HP loss, resource spend, duration, and failure |
| `perceived_challenge_rating` | int \| null | `1..7` or null | Unity | Participant single-item probe (`null` if probe skipped/disabled; never fabricated) |
| `overload_flag` | bool | `0\|1` | Backend | True iff player died OR `observed_gameplay_strain > target_difficulty + 0.25` |
| `lookahead_horizon_used` | int | `1\|2` | Engine | Adaptive gating decision executed for this step |
| `lookahead_voi` | float | $\ge 0$ | Engine | Expected closed-loop Value of Information |
| `tail_risk` | float | $[0, 1]$ | Engine | Predicted overload probability $R_{\text{over}}(E)$ |
| `safety_fallback_triggered` | bool | `0\|1` | Engine | Explicit indicator that safe feasible set was empty |
| `server_inference_ms` | float | ms | Python `perf_counter_ns` | Pure encounter optimization time (`generate_encounter`) |
| `backend_processing_ms` | float | ms | Python `perf_counter_ns` | Total FastAPI handler time (DB hydration + decision + commit) |
| `client_rtt_ms` | float \| null | ms | Unity `Stopwatch` | Network HTTP round-trip measured on client (`StudyApiClient`) |
| `total_generation_delay_ms` | float \| null | ms | Unity `Stopwatch` | Total Unity-observed wait from request start until spawn readiness |
