using System;
using System.Collections.Generic;

namespace CAPER.Study
{
    [Serializable]
    public class StudyConfigDto
    {
        public string config_version;
        public string study_tier;
        public bool formal_collection_enabled;
        public int encounters_per_block;
        public int rest_break_seconds;
        public bool enable_per_encounter_rating;
        public string ethics_protocol_ref;
    }

    [Serializable]
    public class StudySessionCreateResponseDto
    {
        public string session_id;
        public string participant_id;
        public string consent_id;
        public string status;
        public string study_tier;
        public int encounters_per_block;
        public int rest_break_seconds;
    }

    [Serializable]
    public class StudyEnemySpawnItemDto
    {
        public string archetype_id;
        public int count;
    }

    [Serializable]
    public class StudyEncounterNextRequestDto
    {
        public int block_index;
        public string region_id;
        public string spawn_zone_id;
    }

    [Serializable]
    public class StudyEncounterNextResponseDto
    {
        public string session_id;
        public int block_index;
        public string encounter_id;
        public int encounter_index_in_block;
        public string region_id;
        public string composition_signature;
        public StudyEnemySpawnItemDto[] enemies;
        public float algorithm_inference_ms;
        public float backend_processing_ms;
    }

    [Serializable]
    public class StudyTelemetrySubmitRequestDto
    {
        public string idempotency_key;
        public int block_index;
        public string encounter_id;
        public int encounter_index_in_block;
        public string region_id;
        public float duration_sec;
        public bool completed;
        public bool player_survived;
        public bool abandoned;
        public float damage_taken;
        public float max_health;
        public float damage_dealt;
        public int attacks_landed;
        public int attacks_attempted;
        public int blocks_used;
        public int dodges_used;
        public float resource_spent;
        public float max_resource;
        public int perceived_challenge_rating; // 0 = unset/null serialized cleanly via helper if <= 0
        public float client_rtt_ms;
        public float total_generation_delay_ms;
    }

    [Serializable]
    public class StudyDeviationRequestDto
    {
        public int block_index;
        public string deviation_type;
        public string severity;
        public string description;
    }

    [Serializable]
    public class StudyWithdrawRequestDto
    {
        public string reason;
        public bool delete_telemetry;
    }
}
