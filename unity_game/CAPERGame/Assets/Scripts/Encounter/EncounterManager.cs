using System;
using System.Collections.Generic;
using UnityEngine;
using CAPER.Enemies;
using CAPER.Integration;
using CAPER.Player;
using CAPER.UI;

namespace CAPER.Encounter
{
    public class EncounterManager : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private string playerId = "unity_player_01";
        [SerializeField] private PlayerController player;
        [SerializeField] private CaperClient caperClient;
        [SerializeField] private EncounterSpawner spawner;
        [SerializeField] private GameHUD hud;
        [SerializeField] private float abandonDistance = 42f;

        [Header("Human Playtest Study")]
        [SerializeField] private string studySessionId = "";
        [SerializeField] private string studyCondition = "";
        [SerializeField] private string algorithmVersion = "bhbrs";

        private readonly List<EnemyController> _activeEnemies = new List<EnemyController>();
        private EncounterGenerateResponseDto _currentPlan;
        private PlayerProfileDto _latestProfile;
        private Vector3 _encounterCenter;
        private bool _isEncounterActive;
        private bool _isRequesting;

        public bool IsEncounterActive => _isEncounterActive;
        public EncounterGenerateResponseDto CurrentPlan => _currentPlan;
        public PlayerProfileDto LatestProfile => _latestProfile;

        public void SetStudyCondition(string newPlayerId, string newSessionId, string conditionLabel, string algorithm)
        {
            if (!string.IsNullOrEmpty(newPlayerId)) playerId = newPlayerId;
            studySessionId = newSessionId ?? "";
            studyCondition = conditionLabel ?? "";
            algorithmVersion = string.IsNullOrEmpty(algorithm) ? "bhbrs" : algorithm;
        }

        private async void Start()
        {
            if (caperClient != null)
            {
                _latestProfile = await caperClient.RegisterPlayerAsync(playerId);
                hud?.UpdateDebugOverlay(_latestProfile, _currentPlan, caperClient.LastErrorMessage);
            }
        }

        private void Update()
        {
            if (!_isEncounterActive || player == null) return;

            if (!player.IsAlive)
            {
                CompleteCurrentEncounter(completed: false, abandoned: false, survived: false);
                return;
            }

            if (Vector3.Distance(player.transform.position, _encounterCenter) > abandonDistance)
            {
                CompleteCurrentEncounter(completed: false, abandoned: true, survived: true);
            }
        }

        public async void RequestAndStartEncounter(string regionId, string spawnZoneId, Transform[] spawnPoints)
        {
            if (_isEncounterActive || _isRequesting || player == null || spawner == null) return;
            _isRequesting = true;

            EncounterGenerateResponseDto plan = null;
            if (caperClient != null)
            {
                plan = await caperClient.GenerateEncounterAsync(playerId, regionId, spawnZoneId, algorithmVersion);
            }

            // Explicit documented fallback if FastAPI is unreachable; never masked as CAPER output.
            if (plan == null)
            {
                string err = caperClient != null ? caperClient.LastErrorMessage : "CaperClient missing";
                Debug.LogWarning($"[CAPER] Using documented offline fallback encounter. Reason: {err}");
                plan = BuildDocumentedOfflineFallback(regionId, spawnZoneId);
            }

            _currentPlan = plan;
            _isEncounterActive = true;
            _isRequesting = false;
            _encounterCenter = spawnPoints != null && spawnPoints.Length > 0 ? spawnPoints[0].position : player.transform.position;

            var spawned = spawner.SpawnEncounter(plan, spawnPoints, player.transform);
            _activeEnemies.Clear();
            _activeEnemies.AddRange(spawned);

            int totalCount = 0;
            foreach (var e in _activeEnemies)
            {
                totalCount++;
                e.OnEnemyDefeated += HandleEnemyDefeated;
            }

            player.Telemetry.BeginEncounter(
                encounterId: plan.encounter_id,
                totalEnemies: Mathf.Max(1, totalCount),
                difficultyHint: plan.predicted_difficulty,
                maxHealth: player.MaxHealth,
                maxStamina: player.MaxStamina
            );

            hud?.SetEncounterTotal(totalCount);
            hud?.UpdateDebugOverlay(_latestProfile, _currentPlan, caperClient != null ? caperClient.LastErrorMessage : "", _activeEnemies.Count);
        }

        private void HandleEnemyDefeated(EnemyController enemy)
        {
            enemy.OnEnemyDefeated -= HandleEnemyDefeated;
            _activeEnemies.Remove(enemy);
            player.Telemetry.RecordEnemyDefeated();
            hud?.UpdateDebugOverlay(_latestProfile, _currentPlan, caperClient != null ? caperClient.LastErrorMessage : "", _activeEnemies.Count);

            if (_activeEnemies.Count == 0 && _isEncounterActive)
            {
                CompleteCurrentEncounter(completed: true, abandoned: false, survived: player.IsAlive);
            }
        }

        private async void CompleteCurrentEncounter(bool completed, bool abandoned, bool survived)
        {
            _isEncounterActive = false;

            // Clean up any remaining enemies if player fled or died.
            foreach (var rem in _activeEnemies)
            {
                if (rem != null) Destroy(rem.gameObject);
            }
            _activeEnemies.Clear();

            var telemetry = player.Telemetry.FinishEncounter(completed, abandoned, survived);
            if (caperClient != null)
            {
                telemetry.client_rtt_ms = caperClient.LastGenerateRttMs;
            }
            telemetry.study_session_id = string.IsNullOrEmpty(studySessionId) ? null : studySessionId;
            telemetry.condition_label = string.IsNullOrEmpty(studyCondition) ? algorithmVersion : studyCondition;
            if (!survived || completed)
            {
                player.ResetForEncounter();
                if (completed && survived)
                {
                    FloatingCombatText.Spawn(
                        player.transform.position + Vector3.up * 1.6f,
                        "+100 HP RESTORED",
                        new Color(0.20f, 0.85f, 0.55f)
                    );
                }
            }

            if (caperClient != null && _currentPlan != null && !_currentPlan.isFallback)
            {
                await caperClient.CompleteEncounterAsync(playerId, telemetry);
                _latestProfile = await caperClient.GetPlayerProfileAsync(playerId);
            }

            hud?.NotifyEncounterOutcome(completed, abandoned, survived);
            hud?.UpdateDebugOverlay(_latestProfile, _currentPlan, caperClient != null ? caperClient.LastErrorMessage : "", _activeEnemies.Count);
        }

        private EncounterGenerateResponseDto BuildDocumentedOfflineFallback(string regionId, string spawnZoneId)
        {
            return new EncounterGenerateResponseDto
            {
                encounter_id = $"fallback_{Guid.NewGuid().ToString("N").Substring(0, 8)}",
                player_id = playerId,
                region_id = regionId,
                spawn_zone_id = spawnZoneId,
                composition_signature = "guard:1|scout:1",
                enemies = new[]
                {
                    new EnemySpawnDto { archetype_id = "scout", count = 1, combat_role = "skirmisher_flanker" },
                    new EnemySpawnDto { archetype_id = "guard", count = 1, combat_role = "frontline_guard" }
                },
                predicted_difficulty = 0.35f,
                novelty_score = 0.0f,
                context_validity = true,
                selection_explanation = "OFFLINE FALLBACK: FastAPI backend unreachable; spawned documented static fallback squad.",
                algorithm_version = "offline-fallback",
                isFallback = true
            };
        }
    }
}
