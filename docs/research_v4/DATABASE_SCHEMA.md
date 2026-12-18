# SQLite Research Database Schema (`api/study_db.py`)

**Migration Behavior:** Non-destructive additive tables applied via `ensure_study_schema_indexes()` on `caper.db`, preserving all Phase 1–3 `players`, `encounters`, `playtest_ratings`, and `experiment_runs` records intact.

| Table Name | Role & Key Separation Guarantees |
|---|---|
| `study_configurations` | Versioned study settings (`config_version`, `formal_collection_enabled=False`, `hide_comparative_outcomes=True`, `encounters_per_block`, `rest_break_seconds`, frozen `condition_mapping_json`, `ethics_protocol_ref`). |
| `participants` | Pseudonymous participant registry (`P-XXXXXXXX`, `study_tier`, `is_automated_test`, `status`, non-PII `gaming_experience_json`). |
| `consent_records` | **Strictly isolated** from telemetry/export queries (`consent_id`, `participant_id`, `consent_confirmed`, `adult_age_confirmed`, `protocol_version`, `ethics_status`, `consented_at`). |
| `study_sessions` | Crossover session lifecycle (`session_id`, `condition_order` in `ABC..CBA`, `status`, `current_workflow_step`, `random_seed`, `started_at`, `completed_at`, `withdrawn_at`). |
| `condition_assignments` | Pre-assigned `(session_id, block_index)` -> `(condition_id, neutral_label, algorithm_id, algorithm_version, random_seed)`. |
| `experimental_blocks` | Tracks `isolated_player_slot = "{session_id}__b{idx}_{cid}"` guaranteeing zero cross-condition belief or history leakage. |
| `encounter_events` | Immutable combat telemetry keyed uniquely by `idempotency_key` with `observed_gameplay_strain`, `perceived_challenge_rating` (nullable), `overload_flag`, and within-block diversity indices. |
| `player_state_snapshots` | Step-by-step Bayesian skill posterior (`skill_mean`, `skill_std`, `skill_ci_low`, `skill_ci_high`, `posterior_entropy`), 5-D playstyle snapshot, and K-BOCPD `skill_shift_prob` / `style_shift_prob`. |
| `algorithm_decisions` | Internal selection trace (`lookahead_horizon_used`, `lookahead_voi`, `tail_risk`, `safe_pool_size`, `rejected_unsafe_count`, `safety_fallback_triggered`). |
| `questionnaire_definitions` | Seeded versioned schemas (`background_pre`, `per_encounter_brief`, `post_block_fss_imi`, `final_comparison`). |
| `questionnaire_responses` | Uniquely idempotent participant survey payloads + server-computed validated subscales (`computed_subscales_json`). |
| `latency_measurements` | Separated timing columns (`algorithm_inference_ms`, `backend_processing_ms`, `client_rtt_ms`, `total_generation_delay_ms`). |
| `protocol_deviations` | Audited operational anomalies (`early_block_completion`, `manual_stuck_recovery`, `encounter_fetch_error`, severity). |
| `withdrawal_records` | Permanent withdrawal tombstone (`session_id`, `participant_id`, `delete_telemetry`, `withdrawn_at`). |
