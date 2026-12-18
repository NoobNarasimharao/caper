using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.Networking;
using CAPER.Player;
using Debug = UnityEngine.Debug;

namespace CAPER.Integration
{
    [Serializable]
    public class WorldContextPayload
    {
        public string region_id;
        public string spawn_zone_id;
    }

    [Serializable]
    public class EncounterGenerateRequestPayload
    {
        public string player_id;
        public WorldContextPayload world_context;
        public string algorithm = "bhbrs";
    }

    [Serializable]
    public class EnemySpawnDto
    {
        public string archetype_id;
        public int count;
        public string unity_prefab;
        public string combat_role;
        public float max_health;
        public float attack_damage;
        public float movement_speed;
    }

    [Serializable]
    public class WeightsDto
    {
        public float lambda_d;
        public float lambda_b;
        public float lambda_n;
        public float lambda_c;
        public float risk_beta;
    }

    [Serializable]
    public class EncounterGenerateResponseDto
    {
        public string encounter_id;
        public string player_id;
        public string region_id;
        public string spawn_zone_id;
        public string composition_signature;
        public EnemySpawnDto[] enemies;
        public float predicted_difficulty;
        public float baseline_difficulty;
        public float target_difficulty;
        public float difficulty_suitability;
        public float behavioural_suitability;
        public float novelty_score;
        public bool context_validity;
        public float context_score;
        public float total_score;
        public WeightsDto weights_used;
        public string selection_explanation;
        public float generation_latency_ms;
        public string algorithm_version;
        public bool isFallback;
    }

    [Serializable]
    public class EncounterCompleteRequestPayload
    {
        public string player_id;
        public EncounterTelemetryPayload telemetry;
    }

    [Serializable]
    public class CapabilitySnapshotDto
    {
        public float combat_effectiveness;
        public float aggression_tendency;
        public float defensive_tendency;
        public float resource_management;
    }

    [Serializable]
    public class BehaviourSnapshotDto
    {
        public float aggressive;
        public float defensive;
        public float balanced;
        public float evasive;
        public float resource_conscious;
    }

    [Serializable]
    public class PlayerProfileDto
    {
        public string player_id;
        public int total_encounters;
        public int completed_encounters;
        public float completion_rate;
        public float overall_confidence;
        public CapabilitySnapshotDto capability;
        public BehaviourSnapshotDto behaviour;
    }

    [Serializable]
    public class PlayerRegisterPayload
    {
        public string player_id;
    }

    public class CaperClient : MonoBehaviour
    {
        [Header("Backend Endpoint")]
        [SerializeField] private string baseUrl = "http://127.0.0.1:8000";
        [SerializeField] private int timeoutSeconds = 5;
        [SerializeField] private string defaultAlgorithm = "bhbrs";

        public string LastErrorMessage { get; private set; } = "";
        public float LastGenerateRttMs { get; private set; } = 0f;

        public async Task<PlayerProfileDto> RegisterPlayerAsync(string playerId)
        {
            string json = JsonUtility.ToJson(new PlayerRegisterPayload { player_id = playerId });
            string resp = await PostJsonAsync($"{baseUrl}/api/player/register", json);
            return string.IsNullOrEmpty(resp) ? null : JsonUtility.FromJson<PlayerProfileDto>(resp);
        }

        public async Task<PlayerProfileDto> GetPlayerProfileAsync(string playerId)
        {
            string url = $"{baseUrl}/api/player/{UnityWebRequest.EscapeURL(playerId)}/profile";
            using var req = UnityWebRequest.Get(url);
            req.timeout = timeoutSeconds;
            await SendAsync(req);
            if (req.result != UnityWebRequest.Result.Success)
            {
                LastErrorMessage = $"Profile fetch failed ({req.responseCode}): {req.error}";
                return null;
            }
            LastErrorMessage = "";
            return JsonUtility.FromJson<PlayerProfileDto>(req.downloadHandler.text);
        }

        public async Task<EncounterGenerateResponseDto> GenerateEncounterAsync(
            string playerId,
            string regionId,
            string spawnZoneId,
            string algorithmOverride = null)
        {
            string alg = string.IsNullOrEmpty(algorithmOverride) ? defaultAlgorithm : algorithmOverride;
            var payload = new EncounterGenerateRequestPayload
            {
                player_id = playerId,
                world_context = new WorldContextPayload
                {
                    region_id = regionId,
                    spawn_zone_id = spawnZoneId
                },
                algorithm = alg
            };
            string json = JsonUtility.ToJson(payload);
            var sw = Stopwatch.StartNew();
            string resp = await PostJsonAsync($"{baseUrl}/api/encounter/generate", json);
            sw.Stop();
            LastGenerateRttMs = (float)sw.Elapsed.TotalMilliseconds;
            if (string.IsNullOrEmpty(resp)) return null;
            var dto = JsonUtility.FromJson<EncounterGenerateResponseDto>(resp);
            if (dto != null) dto.isFallback = false;
            return dto;
        }

        public async Task<bool> CompleteEncounterAsync(string playerId, EncounterTelemetryPayload telemetry)
        {
            var payload = new EncounterCompleteRequestPayload
            {
                player_id = playerId,
                telemetry = telemetry
            };
            string json = JsonUtility.ToJson(payload);
            string resp = await PostJsonAsync($"{baseUrl}/api/encounter/complete", json);
            return !string.IsNullOrEmpty(resp);
        }

        private async Task<string> PostJsonAsync(string url, string jsonBody)
        {
            using var req = new UnityWebRequest(url, UnityWebRequest.kHttpVerbPOST);
            byte[] bodyBytes = Encoding.UTF8.GetBytes(jsonBody);
            req.uploadHandler = new UploadHandlerRaw(bodyBytes);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.timeout = timeoutSeconds;

            await SendAsync(req);

            if (req.result != UnityWebRequest.Result.Success)
            {
                LastErrorMessage = $"API error ({req.responseCode}): {req.error}";
                Debug.LogWarning($"[CAPER] {LastErrorMessage} -> {url}");
                return null;
            }

            LastErrorMessage = "";
            return req.downloadHandler.text;
        }

        private static async Task SendAsync(UnityWebRequest req)
        {
            var op = req.SendWebRequest();
            while (!op.isDone)
            {
                await Task.Yield();
            }
        }
    }
}
