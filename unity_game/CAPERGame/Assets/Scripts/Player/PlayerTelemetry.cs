using System;
using UnityEngine;

namespace CAPER.Player
{
    [Serializable]
    public class EncounterTelemetryPayload
    {
        public string encounter_id;
        public bool completed;
        public bool abandoned;
        public bool player_survived;
        public float combat_duration_sec;
        public float damage_dealt;
        public float damage_received;
        public float damage_mitigated;
        public int offensive_actions;
        public int defensive_actions;
        public int evasive_actions;
        public float resources_consumed;
        public float resources_available;
        public float player_max_health;
        public int enemies_defeated;
        public int total_enemies;
        public float encounter_difficulty_hint;
        public float client_rtt_ms;
        public string study_session_id;
        public string condition_label;
    }

    public class PlayerTelemetry : MonoBehaviour
    {
        private string _activeEncounterId = "";
        private float _startTime;
        private float _damageDealt;
        private float _damageReceived;
        private float _damageMitigated;
        private int _offensiveActions;
        private int _defensiveActions;
        private int _evasiveActions;
        private float _resourcesConsumed;
        private float _resourcesAvailable = 100f;
        private float _playerMaxHealth = 100f;
        private int _enemiesDefeated;
        private int _totalEnemies;
        private float _difficultyHint = 0.5f;
        private bool _tracking;

        public void BeginEncounter(string encounterId, int totalEnemies, float difficultyHint, float maxHealth, float maxStamina)
        {
            _activeEncounterId = encounterId;
            _startTime = Time.time;
            _damageDealt = 0f;
            _damageReceived = 0f;
            _damageMitigated = 0f;
            _offensiveActions = 0;
            _defensiveActions = 0;
            _evasiveActions = 0;
            _resourcesConsumed = 0f;
            _resourcesAvailable = Mathf.Max(1f, maxStamina);
            _playerMaxHealth = Mathf.Max(1f, maxHealth);
            _enemiesDefeated = 0;
            _totalEnemies = Mathf.Max(1, totalEnemies);
            _difficultyHint = Mathf.Clamp01(difficultyHint);
            _tracking = true;
        }

        public void RecordOffensiveAction(float staminaCost)
        {
            if (!_tracking) return;
            _offensiveActions++;
            _resourcesConsumed += Mathf.Max(0f, staminaCost);
        }

        public void RecordDefensiveAction(float staminaCost)
        {
            if (!_tracking) return;
            _defensiveActions++;
            _resourcesConsumed += Mathf.Max(0f, staminaCost);
        }

        public void RecordEvasiveAction(float staminaCost)
        {
            if (!_tracking) return;
            _evasiveActions++;
            _resourcesConsumed += Mathf.Max(0f, staminaCost);
        }

        public void RecordResourceRegenerated(float amount)
        {
            if (!_tracking || amount <= 0f) return;
            _resourcesAvailable += amount;
        }

        public void RecordDamageDealt(float amount)
        {
            if (!_tracking) return;
            _damageDealt += Mathf.Max(0f, amount);
        }

        public void RecordDamageTaken(float received, float mitigated)
        {
            if (!_tracking) return;
            _damageReceived += Mathf.Max(0f, received);
            _damageMitigated += Mathf.Max(0f, mitigated);
        }

        public void RecordEnemyDefeated()
        {
            if (!_tracking) return;
            _enemiesDefeated++;
        }

        public EncounterTelemetryPayload FinishEncounter(bool completed, bool abandoned, bool survived)
        {
            _tracking = false;
            return new EncounterTelemetryPayload
            {
                encounter_id = _activeEncounterId,
                completed = completed,
                abandoned = abandoned,
                player_survived = survived,
                combat_duration_sec = Mathf.Max(0.1f, Time.time - _startTime),
                damage_dealt = _damageDealt,
                damage_received = _damageReceived,
                damage_mitigated = _damageMitigated,
                offensive_actions = _offensiveActions,
                defensive_actions = _defensiveActions,
                evasive_actions = _evasiveActions,
                resources_consumed = _resourcesConsumed,
                resources_available = _resourcesAvailable,
                player_max_health = _playerMaxHealth,
                enemies_defeated = _enemiesDefeated,
                total_enemies = _totalEnemies,
                encounter_difficulty_hint = _difficultyHint
            };
        }
    }
}
