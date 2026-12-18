using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;
using CAPER.Integration;
using CAPER.Player;
using CAPER.World;

namespace CAPER.UI
{
    public class GameHUD : MonoBehaviour
    {
        [Header("Player Bars (Optional UGUI References)")]
        [SerializeField] private Slider healthSlider;
        [SerializeField] private Slider staminaSlider;
        [SerializeField] private PlayerController player;
        [SerializeField] private WorldContextManager worldContext;

        [Header("Research Debug Overlay")]
        [SerializeField] private bool showDebugOverlay = true;
        [SerializeField] private Key toggleKey = Key.F3;

        private PlayerProfileDto _profile;
        private EncounterGenerateResponseDto _lastPlan;
        private string _apiError = "";
        private int _activeEnemyCount;
        private int _totalEncounterEnemies;

        private string _bannerText = "";
        private Color _bannerColor = Color.white;
        private float _bannerUntil;

        private Texture2D _solidTex;
        private GUIStyle _boldLabel;
        private GUIStyle _smallLabel;
        private GUIStyle _centerLabel;

        private void Awake()
        {
            _solidTex = new Texture2D(1, 1);
            _solidTex.SetPixel(0, 0, Color.white);
            _solidTex.Apply();
        }

        private void Update()
        {
            if (Keyboard.current != null && Keyboard.current[toggleKey].wasPressedThisFrame)
            {
                showDebugOverlay = !showDebugOverlay;
            }

            if (player == null)
            {
                player = FindAnyObjectByType<PlayerController>();
            }
            if (worldContext == null)
            {
                worldContext = FindAnyObjectByType<WorldContextManager>();
            }

            if (player != null)
            {
                if (healthSlider != null)
                {
                    healthSlider.maxValue = player.MaxHealth;
                    healthSlider.value = player.CurrentHealth;
                }
                if (staminaSlider != null)
                {
                    staminaSlider.maxValue = player.MaxStamina;
                    staminaSlider.value = player.CurrentStamina;
                }
            }
        }

        public void UpdateDebugOverlay(
            PlayerProfileDto profile,
            EncounterGenerateResponseDto lastPlan,
            string apiError,
            int activeEnemyCount = 0)
        {
            _profile = profile;
            _lastPlan = lastPlan;
            _apiError = apiError ?? "";
            _activeEnemyCount = activeEnemyCount;
            if (activeEnemyCount > _totalEncounterEnemies)
            {
                _totalEncounterEnemies = activeEnemyCount;
            }
            if (activeEnemyCount == 0)
            {
                _totalEncounterEnemies = 0;
            }
        }

        public void SetEncounterTotal(int totalEnemies)
        {
            _totalEncounterEnemies = Mathf.Max(0, totalEnemies);
            _activeEnemyCount = _totalEncounterEnemies;
        }

        public void NotifyEncounterOutcome(bool completed, bool abandoned, bool survived)
        {
            _activeEnemyCount = 0;
            _totalEncounterEnemies = 0;
            if (abandoned)
            {
                _bannerText = "ENCOUNTER ABANDONED";
                _bannerColor = new Color(0.98f, 0.75f, 0.14f);
            }
            else if (completed && survived)
            {
                _bannerText = "ENCOUNTER VICTORY!";
                _bannerColor = new Color(0.20f, 0.85f, 0.55f);
            }
            else
            {
                _bannerText = "DEFEATED — RESPAWNED";
                _bannerColor = new Color(0.95f, 0.28f, 0.28f);
            }
            _bannerUntil = Time.time + 3.5f;
        }

        private void EnsureStyles()
        {
            if (_boldLabel == null)
            {
                _boldLabel = new GUIStyle(GUI.skin.label)
                {
                    richText = true,
                    fontSize = 13,
                    fontStyle = FontStyle.Bold,
                    wordWrap = true
                };
                _boldLabel.normal.textColor = Color.white;
            }
            if (_smallLabel == null)
            {
                _smallLabel = new GUIStyle(GUI.skin.label)
                {
                    richText = true,
                    fontSize = 11,
                    wordWrap = true
                };
                _smallLabel.normal.textColor = new Color(0.88f, 0.92f, 0.96f);
            }
            if (_centerLabel == null)
            {
                _centerLabel = new GUIStyle(GUI.skin.label)
                {
                    richText = true,
                    fontSize = 12,
                    fontStyle = FontStyle.Bold,
                    alignment = TextAnchor.MiddleCenter
                };
                _centerLabel.normal.textColor = Color.white;
            }
        }

        public bool AllowResearchOverlay { get; set; } = true;
        public bool SuppressHudForModal { get; set; } = false;

        private void OnGUI()
        {
            if (SuppressHudForModal) return;
            EnsureStyles();
            DrawPlayerVitals();
            DrawEncounterBanner();
            DrawControlsHint();
            if (showDebugOverlay && AllowResearchOverlay)
            {
                DrawResearchOverlay();
            }
        }

        private void DrawPlayerVitals()
        {
            if (player == null) return;

            float panelW = 310f;
            float panelH = 104f;
            var panelRect = new Rect(16f, Screen.height - panelH - 16f, panelW, panelH);

            Color cyan = new Color(0.13f, 0.83f, 0.93f);
            DrawBorderedBox(panelRect, new Color(0.05f, 0.08f, 0.14f, 0.88f), cyan, 2f);

            GUI.Label(new Rect(panelRect.x + 12f, panelRect.y + 8f, 180f, 20f), "<color=#22D3EE>CAPER RANGER</color>", _boldLabel);

            string statusTag = player.IsBlocking ? "<color=#60A5FA>[BLOCKING]</color>" : (player.IsDodging ? "<color=#FACC15>[DODGING]</color>" : "");
            if (!string.IsNullOrEmpty(statusTag))
            {
                GUI.Label(new Rect(panelRect.x + 190f, panelRect.y + 8f, 110f, 20f), statusTag, _boldLabel);
            }

            float hpRatio = player.CurrentHealth / Mathf.Max(1f, player.MaxHealth);
            Color hpColor = hpRatio > 0.5f ? new Color(0.16f, 0.80f, 0.45f) : (hpRatio > 0.25f ? new Color(0.96f, 0.65f, 0.12f) : new Color(0.94f, 0.24f, 0.24f));
            DrawResourceBar(
                new Rect(panelRect.x + 12f, panelRect.y + 34f, panelW - 24f, 24f),
                hpRatio,
                hpColor,
                $"HP  {player.CurrentHealth:F0} / {player.MaxHealth:F0}"
            );

            float stamRatio = player.CurrentStamina / Mathf.Max(1f, player.MaxStamina);
            DrawResourceBar(
                new Rect(panelRect.x + 12f, panelRect.y + 66f, panelW - 24f, 22f),
                stamRatio,
                new Color(0.95f, 0.72f, 0.16f),
                $"STAMINA  {player.CurrentStamina:F0} / {player.MaxStamina:F0}"
            );
        }

        private void DrawEncounterBanner()
        {
            string regionLabel = worldContext != null ? worldContext.CurrentRegionDisplayName : "Open World";

            if (_activeEnemyCount > 0 && _lastPlan != null)
            {
                float w = 360f;
                float h = 68f;
                var rect = new Rect((Screen.width - w) * 0.5f, 14f, w, h);
                Color border = new Color(0.98f, 0.45f, 0.16f);
                DrawBorderedBox(rect, new Color(0.06f, 0.08f, 0.14f, 0.90f), border, 2f);

                GUI.Label(
                    new Rect(rect.x + 8f, rect.y + 6f, w - 16f, 20f),
                    $"<color=#FB923C>{regionLabel.ToUpperInvariant()}</color>  |  {_lastPlan.composition_signature}",
                    _centerLabel
                );

                float remRatio = _totalEncounterEnemies > 0 ? (_activeEnemyCount / (float)_totalEncounterEnemies) : 1f;
                DrawResourceBar(
                    new Rect(rect.x + 16f, rect.y + 32f, w - 32f, 24f),
                    remRatio,
                    new Color(0.94f, 0.28f, 0.28f),
                    $"ENEMIES ALIVE: {_activeEnemyCount} / {_totalEncounterEnemies}"
                );
            }
            else if (Time.time < _bannerUntil && !string.IsNullOrEmpty(_bannerText))
            {
                float w = 320f;
                float h = 44f;
                var rect = new Rect((Screen.width - w) * 0.5f, 18f, w, h);
                DrawBorderedBox(rect, new Color(0.05f, 0.08f, 0.14f, 0.92f), _bannerColor, 2f);
                GUI.contentColor = _bannerColor;
                GUI.Label(rect, _bannerText, _centerLabel);
                GUI.contentColor = Color.white;
            }
        }

        private void DrawControlsHint()
        {
            float w = 370f;
            float h = 44f;
            var rect = new Rect(Screen.width - w - 16f, Screen.height - h - 16f, w, h);
            DrawBorderedBox(rect, new Color(0.05f, 0.08f, 0.14f, 0.80f), new Color(0.28f, 0.36f, 0.48f), 1.5f);
            GUI.Label(
                new Rect(rect.x + 10f, rect.y + 5f, w - 20f, h - 10f),
                "<color=#CBD5E1><b>WASD</b> Move  |  <b>Mouse</b> Look  |  <b>LMB/J</b> Attack\n<b>RMB/Shift</b> Block  |  <b>Space</b> Dodge  |  <b>F3</b> Debug  |  <b>Esc</b> Cursor</color>",
                _smallLabel
            );
        }

        private void DrawResearchOverlay()
        {
            float w = 380f;
            float h = _lastPlan != null ? 265f : 185f;
            var rect = new Rect(Screen.width - w - 16f, 14f, w, h);
            Color border = string.IsNullOrEmpty(_apiError) ? new Color(0.22f, 0.74f, 0.97f) : new Color(0.98f, 0.75f, 0.14f);
            DrawBorderedBox(rect, new Color(0.05f, 0.08f, 0.14f, 0.88f), border, 2f);

            float y = rect.y + 8f;
            float x = rect.x + 12f;
            float innerW = w - 24f;

            string statusBadge = string.IsNullOrEmpty(_apiError)
                ? "<color=#34D399>[CAPER LIVE]</color>"
                : "<color=#FACC15>[OFFLINE / NOTICE]</color>";
            GUI.Label(new Rect(x, y, innerW, 20f), $"<b>CAPER AI Telemetry (F3)</b>  {statusBadge}", _smallLabel);
            y += 20f;

            if (!string.IsNullOrEmpty(_apiError))
            {
                GUI.Label(new Rect(x, y, innerW, 28f), $"<color=#FACC15>{_apiError}</color>", _smallLabel);
                y += 28f;
            }

            if (_profile != null && _profile.capability != null && _profile.behaviour != null)
            {
                GUI.Label(
                    new Rect(x, y, innerW, 18f),
                    $"Player: <b>{_profile.player_id}</b> | Runs: {_profile.total_encounters} | Conf: <b>{_profile.overall_confidence:F2}</b>",
                    _smallLabel
                );
                y += 18f;

                DrawMiniMeter(new Rect(x, y, innerW, 14f), "Combat Skill", _profile.capability.combat_effectiveness, new Color(0.22f, 0.74f, 0.97f)); y += 16f;
                DrawMiniMeter(new Rect(x, y, innerW, 14f), "Aggression  ", _profile.capability.aggression_tendency, new Color(0.97f, 0.44f, 0.44f)); y += 16f;
                DrawMiniMeter(new Rect(x, y, innerW, 14f), "Defense     ", _profile.capability.defensive_tendency, new Color(0.20f, 0.83f, 0.60f)); y += 16f;
                DrawMiniMeter(new Rect(x, y, innerW, 14f), "Resources   ", _profile.capability.resource_management, new Color(0.98f, 0.75f, 0.14f)); y += 20f;

                GUI.Label(
                    new Rect(x, y, innerW, 20f),
                    $"Beh [Agg/Def/Bal/Eva/Res]: {_profile.behaviour.aggressive:F2} / {_profile.behaviour.defensive:F2} / {_profile.behaviour.balanced:F2} / {_profile.behaviour.evasive:F2} / {_profile.behaviour.resource_conscious:F2}",
                    _smallLabel
                );
                y += 22f;
            }
            else
            {
                GUI.Label(new Rect(x, y, innerW, 32f), "<color=#94A3B8>Walk onto any colored zone disc to trigger an adaptive CAPER encounter.</color>", _smallLabel);
                y += 34f;
            }

            if (_lastPlan != null)
            {
                GUI.Label(
                    new Rect(x, y, innerW, 18f),
                    $"Comp: <color=#38BDF8><b>{_lastPlan.composition_signature}</b></color> | PredD: {_lastPlan.predicted_difficulty:F2} (Tgt {_lastPlan.target_difficulty:F2})",
                    _smallLabel
                );
                y += 18f;
                GUI.Label(
                    new Rect(x, y, innerW, 18f),
                    $"Qd: {_lastPlan.difficulty_suitability:F2} | Qb: {_lastPlan.behavioural_suitability:F2} | Qn: {_lastPlan.novelty_score:F2} | Qc: {_lastPlan.context_score:F2}",
                    _smallLabel
                );
                y += 18f;
                GUI.Label(new Rect(x, y, innerW, 44f), $"<color=#CBD5E1>{_lastPlan.selection_explanation}</color>", _smallLabel);
            }
        }

        private void DrawMiniMeter(Rect rect, string label, float value, Color fillColor)
        {
            GUI.Label(new Rect(rect.x, rect.y - 1f, 88f, 16f), label, _smallLabel);
            float barX = rect.x + 88f;
            float barW = rect.width - 128f;
            DrawRect(new Rect(barX, rect.y + 3f, barW, 8f), new Color(0.15f, 0.20f, 0.28f));
            DrawRect(new Rect(barX, rect.y + 3f, barW * Mathf.Clamp01(value), 8f), fillColor);
            GUI.Label(new Rect(barX + barW + 6f, rect.y - 1f, 36f, 16f), $"{value:F2}", _smallLabel);
        }

        private void DrawResourceBar(Rect rect, float ratio, Color fillColor, string text)
        {
            DrawBorderedBox(rect, new Color(0.10f, 0.14f, 0.22f, 0.95f), new Color(0.25f, 0.33f, 0.45f), 1.5f);
            float pad = 2f;
            float fillW = Mathf.Max(0f, (rect.width - pad * 2f) * Mathf.Clamp01(ratio));
            DrawRect(new Rect(rect.x + pad, rect.y + pad, fillW, rect.height - pad * 2f), fillColor);
            GUI.Label(rect, text, _centerLabel);
        }

        private void DrawBorderedBox(Rect rect, Color fill, Color border, float thickness)
        {
            DrawRect(rect, fill);
            DrawRect(new Rect(rect.x, rect.y, rect.width, thickness), border);
            DrawRect(new Rect(rect.x, rect.yMax - thickness, rect.width, thickness), border);
            DrawRect(new Rect(rect.x, rect.y, thickness, rect.height), border);
            DrawRect(new Rect(rect.xMax - thickness, rect.y, thickness, rect.height), border);
        }

        private void DrawRect(Rect rect, Color color)
        {
            if (_solidTex == null) return;
            Color prev = GUI.color;
            GUI.color = color;
            GUI.DrawTexture(rect, _solidTex);
            GUI.color = prev;
        }
    }
}
