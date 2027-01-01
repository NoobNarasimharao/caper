export type AppMode = 'landing' | 'free_play' | 'study' | 'dashboard';

export type StudyTier = 'free_play' | 'pilot' | 'formal' | 'automated_test';

export type ConditionId = 'Condition_A' | 'Condition_B' | 'Condition_C';

export type AlgorithmId = 'continuous_dda' | 'caper_h1' | 'caper_adaptive_h2' | 'offline_fallback';

export type RegionId = 'northern_forest' | 'rocky_mountains' | 'ancient_ruins' | 'village_outskirts';

export interface TerrainCharacteristics {
  foliage_density: number;
  elevation_variance: number;
  chokepoint_factor: number;
  visibility: number;
  cover_density: number;
}

export interface SpawnZone {
  zone_id: string;
  label: string;
  center: [number, number, number];
  radius: number;
  max_spawn_points: number;
}

export interface RegionConfig {
  region_id: string;
  display_name: string;
  environment_type: string;
  terrain: TerrainCharacteristics;
  available_factions: string[];
  allowed_archetypes: string[];
  min_enemies: number;
  max_enemies: number;
  min_difficulty: number;
  max_difficulty: number;
  spawn_zones: SpawnZone[];
  archetype_caps: Record<string, number>;
  preferred_archetypes: string[];
  allow_mixed_factions: boolean;
  compatible_faction_pairs: Array<[string, string]>;
  default_prior_difficulty: number;
}

export interface EnemyBehaviourConfig {
  aggression: number;
  flank_tendency: number;
  guard_tendency: number;
  dodge_tendency: number;
  command_aura?: number;
}

export interface EnemyArchetype {
  archetype_id: string;
  display_name: string;
  difficulty_weight: number;
  combat_role: string;
  max_health: number;
  attack_damage: number;
  movement_speed: number;
  attack_range: number;
  attack_cooldown: number;
  detection_radius: number;
  allowed_regions: string[];
  factions: string[];
  behaviour_config: EnemyBehaviourConfig;
  preferred_terrain: string;
  mobility: number;
}

export interface BehaviourVector {
  aggressive: number;
  defensive: number;
  balanced: number;
  evasive: number;
  resource_conscious: number;
}

export interface EncounterHistoryEntry {
  encounter_id: string;
  region_id: string;
  composition: Record<string, number>;
  timestamp: string;
  predicted_difficulty: number | null;
  completed: boolean | null;
  player_survived: boolean | null;
  algorithm_version: string | null;
}

export interface EncounterTelemetry {
  encounter_id: string;
  completed: boolean;
  abandoned: boolean;
  player_survived: boolean;
  combat_duration_sec: number;
  damage_dealt: number;
  damage_received: number;
  damage_mitigated: number;
  offensive_actions: number;
  defensive_actions: number;
  evasive_actions: number;
  resources_consumed: number;
  resources_available: number;
  player_max_health: number;
  enemies_defeated: number;
  total_enemies: number;
  encounter_difficulty_hint: number;
  client_rtt_ms?: number | null;
  study_session_id?: string | null;
  condition_label?: string | null;
}

export interface SerializedTree {
  f: number[];
  t: number[];
  l: number[];
  r: number[];
  v: number[];
}

export interface DifficultyModelV3Json {
  model_version: string;
  archetype_order: string[];
  skill_col_idx: number;
  n_estimators: number;
  calibration: {
    rf_scale: number;
    obs_noise_sigma: number;
    target_coverage: number;
    empirical_val_coverage: number;
    raw_rf_val_coverage: number;
  };
  ood: {
    heuristic_base_sigma: number;
    ood_z_threshold: number;
    ood_inflation_slope: number;
    ctx_mean: number[];
    ctx_std: number[];
  };
  trees: SerializedTree[];
}

export interface DifficultyModelV1Json {
  model_version: string;
  model_type: string;
  archetype_order: string[];
  residual_std: number;
  n_estimators: number;
  trees: SerializedTree[];
}

export interface GeneratedEncounterPlan {
  encounter_id: string;
  region_id: string;
  spawn_zone_id: string | null;
  composition: Record<string, number>;
  faction_assignment: Record<string, string>;
  composition_signature: string;
  total_enemies: number;
  predicted_difficulty: number;
  baseline_difficulty: number;
  target_difficulty: number;
  difficulty_uncertainty: number;
  difficulty_suitability: number;
  behavioural_suitability: number;
  novelty_score: number;
  context_score: number;
  total_score: number;
  tail_risk: number;
  safe_pool_size: number;
  rejected_unsafe_count: number;
  safety_fallback_triggered: boolean;
  lookahead_voi: number;
  lookahead_horizon_used: 1 | 2;
  posterior_entropy: number;
  skill_mean: number;
  skill_std: number;
  skill_ci_low: number;
  skill_ci_high: number;
  skill_shift_prob: number;
  style_shift_prob: number;
  behaviour_estimate: BehaviourVector;
  behaviour_uncertainty: number;
  generation_latency_ms: number;
  algorithm_version: string;
  selection_explanation: string;
  is_fallback: boolean;
}

export interface SessionEncounterRecord {
  idempotency_key: string;
  encounter_id: string;
  block_index: number; // 0 in free play, 1..3 in study
  encounter_index_in_block: number;
  condition_id: ConditionId | 'free_play';
  algorithm_id: AlgorithmId;
  algorithm_version: string;
  region_id: string;
  composition: Record<string, number>;
  composition_signature: string;
  total_enemies: number;
  predicted_difficulty: number;
  target_difficulty: number;
  experienced_strain: number;
  overload_flag: boolean;
  difficulty_uncertainty: number;
  tail_risk: number;
  safe_pool_size: number;
  rejected_unsafe_count: number;
  safety_fallback_triggered: boolean;
  lookahead_horizon_used: 1 | 2;
  lookahead_voi: number;
  generation_latency_ms: number;
  skill_mean_before: number;
  skill_std_before: number;
  skill_mean_after: number;
  skill_std_after: number;
  skill_ci_low_after: number;
  skill_ci_high_after: number;
  skill_shift_prob_after: number;
  style_shift_prob_after: number;
  behaviour_after: BehaviourVector;
  perceived_challenge_rating: number | null;
  telemetry: EncounterTelemetry;
  novelty_score: number;
  is_fallback: boolean;
  recorded_at: string;
}

export interface QuestionnaireSubmissionRecord {
  idempotency_key: string;
  questionnaire_id: string;
  questionnaire_version: string;
  block_index: number | null;
  condition_id: ConditionId | null;
  responses: Record<string, string | number>;
  subscales: Record<string, unknown>;
  response_duration_sec: number;
  submitted_at: string;
}

export interface ExportedSession {
  schema_version: 'caper-web-export-v1.0';
  participant_id: string;
  session_id: string;
  study_tier: StudyTier;
  is_automated_test: boolean;
  condition_order: string | null; // e.g. 'ABC' in study, null in free play
  status: 'active' | 'completed' | 'withdrawn';
  block_assignments: Array<{
    block_index: number;
    neutral_label: string;
    condition_id: ConditionId;
    algorithm_id: AlgorithmId;
  }>;
  background: Record<string, string | number> | null;
  encounters: SessionEncounterRecord[];
  questionnaires: QuestionnaireSubmissionRecord[];
  started_at: string;
  completed_at: string | null;
  withdrawn_at: string | null;
  withdrawal_reason: string | null;
  consent_metadata?: {
    consent_confirmed: boolean;
    adult_age_confirmed: boolean;
    ethics_status: string;
    protocol_version: string;
    consented_at: string;
  };
}
