using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace CAPER.Study
{
    public class StudyApiClient : MonoBehaviour
    {
        [SerializeField] private string baseUrl = "http://127.0.0.1:8000";
        [SerializeField] private int timeoutSeconds = 8;
        [SerializeField] private int maxRetries = 2;

        public string BaseUrl
        {
            get => baseUrl;
            set => baseUrl = (value ?? "http://127.0.0.1:8000").TrimEnd('/');
        }

        public float LastRequestRttMs { get; private set; }

        public IEnumerator FetchStudyConfig(Action<StudyConfigDto> onSuccess, Action<string> onError)
        {
            yield return GetJson($"{BaseUrl}/api/study/config", json =>
            {
                onSuccess?.Invoke(JsonUtility.FromJson<StudyConfigDto>(json));
            }, onError);
        }

        public IEnumerator CreateSession(
            string studyTier,
            bool consentConfirmed,
            bool adultConfirmed,
            string protocolVersion,
            Dictionary<string, object> gamingExperience,
            Action<StudySessionCreateResponseDto> onSuccess,
            Action<string> onError)
        {
            string expJson = BuildFlatJsonObject(gamingExperience);
            string body =
                $"{{\"study_tier\":\"{EscapeJson(studyTier)}\"," +
                $"\"is_automated_test\":false," +
                $"\"consent_confirmed\":{(consentConfirmed ? "true" : "false")}," +
                $"\"adult_age_confirmed\":{(adultConfirmed ? "true" : "false")}," +
                $"\"protocol_version\":\"{EscapeJson(protocolVersion)}\"," +
                $"\"gaming_experience\":{expJson}}}";

            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/create", body, (json, _rtt) =>
            {
                onSuccess?.Invoke(JsonUtility.FromJson<StudySessionCreateResponseDto>(json));
            }, onError);
        }

        public IEnumerator StartSession(string sessionId, Action onSuccess, Action<string> onError)
        {
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/start", "{}", (_j, _r) => onSuccess?.Invoke(), onError);
        }

        public IEnumerator StartBlock(string sessionId, int blockIndex, Action onSuccess, Action<string> onError)
        {
            string body = $"{{\"block_index\":{blockIndex}}}";
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/block/start", body, (_j, _r) => onSuccess?.Invoke(), onError);
        }

        public IEnumerator RequestNextEncounter(
            string sessionId,
            int blockIndex,
            string regionId,
            Action<StudyEncounterNextResponseDto, float> onSuccess,
            Action<string> onError)
        {
            var req = new StudyEncounterNextRequestDto
            {
                block_index = blockIndex,
                region_id = regionId,
                spawn_zone_id = $"{regionId}_arena",
            };
            string body = JsonUtility.ToJson(req);
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/encounter/next", body, (json, rttMs) =>
            {
                LastRequestRttMs = rttMs;
                var resp = JsonUtility.FromJson<StudyEncounterNextResponseDto>(json);
                onSuccess?.Invoke(resp, rttMs);
            }, onError);
        }

        public IEnumerator SubmitTelemetry(
            string sessionId,
            StudyTelemetrySubmitRequestDto req,
            bool hasPerceivedRating,
            Action onSuccess,
            Action<string> onError)
        {
            // Explicitly emit null when perceived rating not requested so synthetic placeholders are never stored.
            string ratingStr = hasPerceivedRating ? req.perceived_challenge_rating.ToString() : "null";
            string body =
                $"{{\"idempotency_key\":\"{EscapeJson(req.idempotency_key)}\"," +
                $"\"block_index\":{req.block_index}," +
                $"\"encounter_id\":\"{EscapeJson(req.encounter_id)}\"," +
                $"\"encounter_index_in_block\":{req.encounter_index_in_block}," +
                $"\"region_id\":\"{EscapeJson(req.region_id)}\"," +
                $"\"duration_sec\":{req.duration_sec.ToString("F3", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"completed\":{(req.completed ? "true" : "false")}," +
                $"\"player_survived\":{(req.player_survived ? "true" : "false")}," +
                $"\"abandoned\":{(req.abandoned ? "true" : "false")}," +
                $"\"damage_taken\":{req.damage_taken.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"max_health\":{req.max_health.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"damage_dealt\":{req.damage_dealt.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"attacks_landed\":{req.attacks_landed}," +
                $"\"attacks_attempted\":{req.attacks_attempted}," +
                $"\"blocks_used\":{req.blocks_used}," +
                $"\"dodges_used\":{req.dodges_used}," +
                $"\"resource_spent\":{req.resource_spent.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"max_resource\":{req.max_resource.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"perceived_challenge_rating\":{ratingStr}," +
                $"\"client_rtt_ms\":{req.client_rtt_ms.ToString("F3", System.Globalization.CultureInfo.InvariantCulture)}," +
                $"\"total_generation_delay_ms\":{req.total_generation_delay_ms.ToString("F3", System.Globalization.CultureInfo.InvariantCulture)}}}";

            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/telemetry", body, (_j, _r) => onSuccess?.Invoke(), onError);
        }

        public IEnumerator CompleteBlock(string sessionId, int blockIndex, Action onSuccess, Action<string> onError)
        {
            string body = $"{{\"block_index\":{blockIndex}}}";
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/block/complete", body, (_j, _r) => onSuccess?.Invoke(), onError);
        }

        public IEnumerator SubmitQuestionnaire(
            string sessionId,
            string idempotencyKey,
            string questionnaireId,
            int? blockIndex,
            Dictionary<string, object> responses,
            float durationSec,
            Action onSuccess,
            Action<string> onError)
        {
            string blkStr = blockIndex.HasValue ? blockIndex.Value.ToString() : "null";
            string respJson = BuildFlatJsonObject(responses);
            string body =
                $"{{\"idempotency_key\":\"{EscapeJson(idempotencyKey)}\"," +
                $"\"questionnaire_id\":\"{EscapeJson(questionnaireId)}\"," +
                $"\"block_index\":{blkStr}," +
                $"\"responses\":{respJson}," +
                $"\"response_duration_sec\":{durationSec.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)}}}";

            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/questionnaire", body, (_j, _r) => onSuccess?.Invoke(), onError);
        }

        public IEnumerator CompleteSession(string sessionId, Action onSuccess, Action<string> onError)
        {
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/complete", "{}", (_j, _r) => onSuccess?.Invoke(), onError);
        }

        public IEnumerator LogDeviation(string sessionId, int? blockIndex, string deviationType, string severity, string description)
        {
            string blkStr = blockIndex.HasValue ? blockIndex.Value.ToString() : "null";
            string body =
                $"{{\"block_index\":{blkStr}," +
                $"\"deviation_type\":\"{EscapeJson(deviationType)}\"," +
                $"\"severity\":\"{EscapeJson(severity)}\"," +
                $"\"description\":\"{EscapeJson(description)}\"}}";
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/deviation", body, null, null);
        }

        public IEnumerator WithdrawSession(string sessionId, string reason, bool deleteTelemetry, Action onSuccess, Action<string> onError)
        {
            string body =
                $"{{\"reason\":\"{EscapeJson(reason)}\"," +
                $"\"delete_telemetry\":{(deleteTelemetry ? "true" : "false")}}}";
            yield return PostJsonWithRetry($"{BaseUrl}/api/study/session/{sessionId}/withdraw", body, (_j, _r) => onSuccess?.Invoke(), onError);
        }

        private IEnumerator GetJson(string url, Action<string> onSuccess, Action<string> onError)
        {
            using var req = UnityWebRequest.Get(url);
            req.timeout = timeoutSeconds;
            yield return req.SendWebRequest();
            if (req.result == UnityWebRequest.Result.Success)
            {
                onSuccess?.Invoke(req.downloadHandler.text);
            }
            else
            {
                onError?.Invoke($"HTTP {req.responseCode}: {req.error} {req.downloadHandler?.text}");
            }
        }

        private IEnumerator PostJsonWithRetry(string url, string jsonBody, Action<string, float> onSuccess, Action<string> onError)
        {
            string lastErr = "";
            for (int attempt = 0; attempt <= maxRetries; attempt++)
            {
                var sw = Stopwatch.StartNew();
                using var req = new UnityWebRequest(url, "POST");
                req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(jsonBody));
                req.downloadHandler = new DownloadHandlerBuffer();
                req.SetRequestHeader("Content-Type", "application/json");
                req.timeout = timeoutSeconds;
                yield return req.SendWebRequest();
                sw.Stop();
                float rttMs = (float)sw.Elapsed.TotalMilliseconds;

                if (req.result == UnityWebRequest.Result.Success)
                {
                    onSuccess?.Invoke(req.downloadHandler.text, rttMs);
                    yield break;
                }
                lastErr = $"HTTP {req.responseCode}: {req.error} ({req.downloadHandler?.text})";
                if (req.responseCode >= 400 && req.responseCode < 500)
                {
                    // Client validation / conflict error: do not blindly retry
                    break;
                }
                if (attempt < maxRetries)
                {
                    yield return new WaitForSecondsRealtime(0.5f * (attempt + 1));
                }
            }
            onError?.Invoke(lastErr);
        }

        private static string BuildFlatJsonObject(Dictionary<string, object> dict)
        {
            if (dict == null || dict.Count == 0) return "{}";
            var sb = new StringBuilder("{");
            bool first = true;
            foreach (var kv in dict)
            {
                if (!first) sb.Append(',');
                first = false;
                sb.Append('"').Append(EscapeJson(kv.Key)).Append("\":");
                if (kv.Value == null) sb.Append("null");
                else if (kv.Value is bool b) sb.Append(b ? "true" : "false");
                else if (kv.Value is int i) sb.Append(i);
                else if (kv.Value is float f) sb.Append(f.ToString(System.Globalization.CultureInfo.InvariantCulture));
                else sb.Append('"').Append(EscapeJson(kv.Value.ToString())).Append('"');
            }
            sb.Append('}');
            return sb.ToString();
        }

        private static string EscapeJson(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", "\\n").Replace("\r", "");
        }
    }
}
