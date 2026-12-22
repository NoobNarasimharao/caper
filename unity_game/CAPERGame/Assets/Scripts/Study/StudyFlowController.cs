using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using UnityEngine;
using UnityEngine.InputSystem;
using CAPER.Encounter;
using CAPER.Enemies;
using CAPER.Integration;
using CAPER.Player;
using CAPER.UI;
using CAPER.World;

namespace CAPER.Study
{
    /// <summary>
    /// Controlled 17-Stage Human Playtest Workflow Controller (CAPER Phase 4).
    /// Strictly blinds participant UI from algorithm names, enforces zero cross-block carryover,
    /// supports unconditional Pause/Restart/Withdrawal, and records monotonic telemetry & split RTT.
    /// </summary>
    [RequireComponent(typeof(StudyApiClient))]
    public class StudyFlowController : MonoBehaviour
    {
        public enum StudyStage
        {
            ModeSelect = 0,
            Welcome = 1,
            ParticipantInfo = 2,
            Consent = 3,
            AnonymousIdConfirm = 4,
            BackgroundQuestionnaire = 5,
            ControlsTutorial = 6,
            PracticeArena = 7,
            BlockActive = 8,         // Handles Blocks 1, 2, 3 cleanly via _currentBlockIndex
            PerEncounterProbe = 9,
            PostBlockQuestionnaire = 10,
            RestBreak = 11,
            FinalComparison = 12,
            DebriefCompleted = 13,
            Paused = 14,
            Withdrawn = 15,
        }

        [Header("Scene References (Auto-Resolved if Left Null)")]
        [SerializeField] private PlayerController playerController;
        [SerializeField] private ThirdPersonCamera thirdPersonCamera;
        [SerializeField] private EncounterSpawner encounterSpawner;
        [SerializeField] private EncounterManager researcherEncounterManager;
        [SerializeField] private GameHUD gameHud;
        [SerializeField] private Transform[] arenaSpawnPoints;

        [Header("Study Defaults")]
        [SerializeField] private string studyTier = "pilot"; // Stay pilot unless researcher explicitly enables formal
        [SerializeField] private float minimumRestBreakSeconds = 30f;

        private static readonly string[] BlockRegions = { "northern_forest", "ancient_ruins", "rocky_mountains" };

        private StudyApiClient _api;
        private StudyStage _stage = StudyStage.ModeSelect;
        private StudyStage _stageBeforePause = StudyStage.ModeSelect;
        private StudyConfigDto _config;
        private StudySessionCreateResponseDto _session;

        private bool _studyModeActive = false;
        private bool _consentCheck = false;
        private bool _adultCheck = false;
        private string _statusMessage = "";
        private string _errorMessage = "";
        private bool _busy = false;
        private Vector2 _scrollPos = Vector2.zero;

        // Pre-study background questionnaire state
        private int _bgHoursIdx = 1;
        private readonly string[] _bgHoursOptions = { "0 hours", "1-3 hours", "4-10 hours", "11-20 hours", "21+ hours" };
        private int _bgFamiliarity = 4;
        private int _bgComfort = 5;

        // Active block & encounter tracking
        private int _currentBlockIndex = 1; // 1..3
        private int _currentEncounterIdx = 0; // 1..target
        private int _targetEncountersPerBlock = 6;
        private StudyEncounterNextResponseDto _activePlan;
        private float _lastGenerationRttMs = 0f;
        private float _lastTotalDelayMs = 0f;
        private Stopwatch _combatWatch;
        private float _encounterStartHealth = 100f;
        private float _encounterStartStamina = 100f;
        private readonly List<EnemyController> _activeEnemies = new List<EnemyController>();
        private int _enemiesDefeatedCount = 0;
        private bool _combatInProgress = false;

        // Practice mode state
        private bool _practiceEnemySpawned = false;
        private bool _practiceCompletedOnce = false;

        // Per-encounter probe
        private int _perEncounterChallengeRating = 4;

        // Post-block questionnaire (33 items across 4 clean pages: FSS 1..9, FSS 10..16, IMI 1..13, Exploratory 1..4)
        private int _qPage = 0;
        private readonly Dictionary<string, int> _postBlockLikert = new Dictionary<string, int>();
        private Stopwatch _questionnaireWatch;

        // Final comparison
        private int _finalPrefIdx = 3;
        private readonly string[] _finalPrefOptions = { "Part 1", "Part 2", "Part 3", "No preference" };
        private string _finalAdaptationNote = "";
        private string _finalBugNote = "";

        // Rest break & withdraw UI
        private float _restEndTime = 0f;
        private bool _withdrawDeleteData = false;
        private string _withdrawReason = "";

        // Accessibility sensitivity control
        private float _cameraSensitivity = 1.0f;

        private GUIStyle _titleStyle;
        private GUIStyle _bodyStyle;
        private GUIStyle _cardStyle;

        private void Awake()
        {
            _api = GetComponent<StudyApiClient>();
            ResolveReferences();
        }

        private void ResolveReferences()
        {
            if (playerController == null) playerController = FindAnyObjectByType<PlayerController>();
            if (thirdPersonCamera == null) thirdPersonCamera = FindAnyObjectByType<ThirdPersonCamera>();
            if (encounterSpawner == null) encounterSpawner = FindAnyObjectByType<EncounterSpawner>();
            if (researcherEncounterManager == null) researcherEncounterManager = FindAnyObjectByType<EncounterManager>();
            if (gameHud == null) gameHud = FindAnyObjectByType<GameHUD>();
        }

        private void Start()
        {
            SetGameplayInputActive(false);
            StartCoroutine(_api.FetchStudyConfig(
                cfg =>
                {
                    _config = cfg;
                    _targetEncountersPerBlock = Mathf.Max(3, cfg.encounters_per_block);
                    minimumRestBreakSeconds = Mathf.Max(5f, cfg.rest_break_seconds);
                    _statusMessage = $"Connected to study config ({cfg.config_version}, tier={cfg.study_tier}).";
                },
                err =>
                {
                    _errorMessage = $"Backend unreachable ({err}). Start FastAPI on {_api.BaseUrl} before starting.";
                }
            ));
        }

        private void Update()
        {
            var kb = Keyboard.current;
            if (kb != null && kb.escapeKey.wasPressedThisFrame && _studyModeActive)
            {
                if (_stage == StudyStage.Paused)
                {
                    ResumeFromPause();
                }
                else if (_stage == StudyStage.PracticeArena || _stage == StudyStage.BlockActive)
                {
                    _stageBeforePause = _stage;
                    _stage = StudyStage.Paused;
                    Time.timeScale = 0f;
                    SetGameplayInputActive(false);
                }
            }

            if (_studyModeActive && _combatInProgress && playerController != null && !playerController.IsAlive)
            {
                FinishActiveCombat(completed: false, survived: false, abandoned: false);
            }
        }

        private void SetGameplayInputActive(bool active)
        {
            if (playerController != null) playerController.enabled = active;
            if (thirdPersonCamera != null) thirdPersonCamera.enabled = active;
            if (gameHud != null)
            {
                gameHud.SuppressHudForModal = !active && _studyModeActive;
                gameHud.AllowResearchOverlay = !_studyModeActive;
            }
            Cursor.lockState = active ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !active;
        }

        private void EnterResearcherFreeRoam()
        {
            _studyModeActive = false;
            Time.timeScale = 1f;
            if (researcherEncounterManager != null) researcherEncounterManager.enabled = true;
            if (gameHud != null)
            {
                gameHud.AllowResearchOverlay = true;
                gameHud.SuppressHudForModal = false;
            }
            SetGameplayInputActive(true);
            enabled = false;
        }

        private void BeginParticipantStudy()
        {
            _studyModeActive = true;
            if (researcherEncounterManager != null) researcherEncounterManager.enabled = false;
            _stage = StudyStage.Welcome;
            SetGameplayInputActive(false);
        }

        private void ResumeFromPause()
        {
            Time.timeScale = 1f;
            _stage = _stageBeforePause;
            SetGameplayInputActive(_stage == StudyStage.PracticeArena || _stage == StudyStage.BlockActive);
        }

        // -------------------------------------------------------------------
        // Combat Spawning & Telemetry Hooks (Blind to Condition/Algorithm)
        // -------------------------------------------------------------------

        private Transform[] ResolveSpawnPoints()
        {
            if (arenaSpawnPoints != null && arenaSpawnPoints.Length > 0) return arenaSpawnPoints;
            var triggers = FindObjectsByType<EncounterTrigger>();
            var list = new List<Transform>();
            foreach (var tr in triggers)
            {
                foreach (Transform child in tr.transform)
                {
                    if (child.name.StartsWith("SpawnPoint", StringComparison.OrdinalIgnoreCase))
                    {
                        list.Add(child);
                    }
                }
            }
            if (list.Count == 0 && playerController != null)
            {
                var fallback = new GameObject("StudyFallbackSpawn").transform;
                fallback.position = playerController.transform.position + playerController.transform.forward * 7f;
                list.Add(fallback);
            }
            arenaSpawnPoints = list.ToArray();
            return arenaSpawnPoints;
        }

        private void ClearSpawnedEnemies()
        {
            foreach (var en in _activeEnemies)
            {
                if (en != null) Destroy(en.gameObject);
            }
            _activeEnemies.Clear();
            _enemiesDefeatedCount = 0;
        }

        private void SpawnPracticeEncounter()
        {
            ClearSpawnedEnemies();
            if (playerController != null) playerController.ResetForEncounter();
            var dto = new EncounterGenerateResponseDto
            {
                encounter_id = "practice_unscored",
                region_id = "northern_forest",
                composition_signature = "practice_scoutx1",
                enemies = new[] { new EnemySpawnDto { archetype_id = "scout", count = 1 } },
            };
            var spawned = encounterSpawner.SpawnEncounter(dto, ResolveSpawnPoints(), playerController.transform);
            AttachEnemyCallbacks(spawned, isPractice: true);
            _practiceEnemySpawned = true;
            _combatInProgress = true;
            SetGameplayInputActive(true);
        }

        private void TriggerNextStudyEncounter()
        {
            if (_busy || _session == null) return;
            _busy = true;
            _errorMessage = "";
            string regId = BlockRegions[(_currentBlockIndex + _currentEncounterIdx) % BlockRegions.Length];
            var totalWatch = Stopwatch.StartNew();

            StartCoroutine(_api.RequestNextEncounter(
                _session.session_id,
                _currentBlockIndex,
                regId,
                (plan, rttMs) =>
                {
                    totalWatch.Stop();
                    _busy = false;
                    _activePlan = plan;
                    _currentEncounterIdx = plan.encounter_index_in_block;
                    _lastGenerationRttMs = rttMs;
                    _lastTotalDelayMs = (float)totalWatch.Elapsed.TotalMilliseconds;

                    ClearSpawnedEnemies();
                    if (playerController != null)
                    {
                        playerController.ResetForEncounter();
                        _encounterStartHealth = playerController.CurrentHealth;
                        _encounterStartStamina = playerController.CurrentStamina;
                    }

                    var spawnerDto = new EncounterGenerateResponseDto
                    {
                        encounter_id = plan.encounter_id,
                        region_id = plan.region_id,
                        composition_signature = plan.composition_signature,
                        enemies = ConvertEnemies(plan.enemies),
                    };
                    var spawned = encounterSpawner.SpawnEncounter(spawnerDto, ResolveSpawnPoints(), playerController.transform);
                    AttachEnemyCallbacks(spawned, isPractice: false);
                    if (playerController != null && playerController.Telemetry != null)
                    {
                        playerController.Telemetry.BeginEncounter(
                            encounterId: plan.encounter_id,
                            totalEnemies: Mathf.Max(1, spawned.Count),
                            difficultyHint: 0.5f,
                            maxHealth: playerController.MaxHealth,
                            maxStamina: playerController.MaxStamina
                        );
                    }
                    _combatWatch = Stopwatch.StartNew();
                    _combatInProgress = true;
                    SetGameplayInputActive(true);
                },
                err =>
                {
                    totalWatch.Stop();
                    _busy = false;
                    _errorMessage = $"Failed to fetch next encounter: {err}";
                    StartCoroutine(_api.LogDeviation(_session.session_id, _currentBlockIndex, "encounter_fetch_error", "moderate", err));
                }
            ));
        }

        private static EnemySpawnDto[] ConvertEnemies(StudyEnemySpawnItemDto[] src)
        {
            if (src == null) return Array.Empty<EnemySpawnDto>();
            var arr = new EnemySpawnDto[src.Length];
            for (int i = 0; i < src.Length; i++)
            {
                arr[i] = new EnemySpawnDto { archetype_id = src[i].archetype_id, count = src[i].count };
            }
            return arr;
        }

        private void AttachEnemyCallbacks(List<EnemyController> enemies, bool isPractice)
        {
            _activeEnemies.Clear();
            _enemiesDefeatedCount = 0;
            foreach (var en in enemies)
            {
                if (en == null) continue;
                _activeEnemies.Add(en);
                en.OnEnemyDefeated += _ =>
                {
                    _enemiesDefeatedCount++;
                    if (!isPractice && playerController != null && playerController.Telemetry != null)
                    {
                        playerController.Telemetry.RecordEnemyDefeated();
                    }
                    if (_enemiesDefeatedCount >= _activeEnemies.Count && _combatInProgress)
                    {
                        if (isPractice)
                        {
                            _combatInProgress = false;
                            _practiceCompletedOnce = true;
                            _statusMessage = "Practice combat complete! You can restart practice or proceed to Block 1.";
                            SetGameplayInputActive(false);
                        }
                        else
                        {
                            FinishActiveCombat(completed: true, survived: true, abandoned: false);
                        }
                    }
                };
            }
        }

        private void FinishActiveCombat(bool completed, bool survived, bool abandoned)
        {
            if (!_combatInProgress) return;
            _combatInProgress = false;
            _combatWatch?.Stop();
            float dur = _combatWatch != null ? Mathf.Max(0.25f, (float)_combatWatch.Elapsed.TotalSeconds) : 1.0f;
            float maxHp = playerController != null ? playerController.MaxHealth : 100f;
            float curHp = playerController != null ? playerController.CurrentHealth : 100f;
            float maxStam = playerController != null ? playerController.MaxStamina : 100f;
            float curStam = playerController != null ? playerController.CurrentStamina : 100f;
            EncounterTelemetryPayload telSnapshot = null;
            if (playerController != null && playerController.Telemetry != null)
            {
                telSnapshot = playerController.Telemetry.FinishEncounter(completed, abandoned, survived);
            }

            ClearSpawnedEnemies();
            SetGameplayInputActive(false);

            float dmgTaken = telSnapshot != null ? telSnapshot.damage_received : Mathf.Max(0f, _encounterStartHealth - curHp);
            float resSpent = telSnapshot != null ? telSnapshot.resources_consumed : (Mathf.Max(0f, _encounterStartStamina - curStam) + (dur * 2.5f));
            _pendingDamageDealt = telSnapshot != null ? telSnapshot.damage_dealt : (completed ? 120f : 40f);
            _pendingOffActions = telSnapshot != null ? telSnapshot.offensive_actions : (completed ? 6 : 2);
            _pendingDefActions = telSnapshot != null ? telSnapshot.defensive_actions : 0;
            _pendingEvaActions = telSnapshot != null ? telSnapshot.evasive_actions : 0;

            bool showProbe = _config != null && _config.enable_per_encounter_rating && !abandoned;
            if (showProbe)
            {
                _perEncounterChallengeRating = 4;
                _stage = StudyStage.PerEncounterProbe;
                _statusMessage = completed
                    ? "Encounter Cleared!"
                    : "Encounter Ended (Defeated — resetting vitals before next step).";
                _pendingTelemetryDuration = dur;
                _pendingCompleted = completed;
                _pendingSurvived = survived;
                _pendingAbandoned = abandoned;
                _pendingDamageTaken = dmgTaken;
                _pendingResourceSpent = resSpent;
            }
            else
            {
                DispatchTelemetry(dur, completed, survived, abandoned, dmgTaken, resSpent, hasRating: false);
            }
        }

        private float _pendingTelemetryDuration;
        private bool _pendingCompleted;
        private bool _pendingSurvived;
        private bool _pendingAbandoned;
        private float _pendingDamageTaken;
        private float _pendingResourceSpent;
        private float _pendingDamageDealt;
        private int _pendingOffActions;
        private int _pendingDefActions;
        private int _pendingEvaActions;

        private void DispatchTelemetry(float dur, bool completed, bool survived, bool abandoned, float dmgTaken, float resSpent, bool hasRating)
        {
            if (_session == null || _activePlan == null) return;
            _busy = true;
            var req = new StudyTelemetrySubmitRequestDto
            {
                idempotency_key = $"{_session.session_id}_b{_currentBlockIndex}_e{_activePlan.encounter_index_in_block}",
                block_index = _currentBlockIndex,
                encounter_id = _activePlan.encounter_id,
                encounter_index_in_block = _activePlan.encounter_index_in_block,
                region_id = _activePlan.region_id,
                duration_sec = dur,
                completed = completed,
                player_survived = survived,
                abandoned = abandoned,
                damage_taken = dmgTaken,
                max_health = playerController != null ? playerController.MaxHealth : 100f,
                damage_dealt = _pendingDamageDealt,
                attacks_landed = _pendingOffActions,
                attacks_attempted = _pendingOffActions,
                blocks_used = _pendingDefActions,
                dodges_used = _pendingEvaActions,
                resource_spent = resSpent,
                max_resource = playerController != null ? playerController.MaxStamina : 100f,
                perceived_challenge_rating = hasRating ? _perEncounterChallengeRating : 0,
                client_rtt_ms = _lastGenerationRttMs,
                total_generation_delay_ms = _lastTotalDelayMs,
            };

            StartCoroutine(_api.SubmitTelemetry(
                _session.session_id,
                req,
                hasRating,
                () =>
                {
                    _busy = false;
                    if (_currentEncounterIdx >= _targetEncountersPerBlock)
                    {
                        StartCoroutine(_api.CompleteBlock(_session.session_id, _currentBlockIndex, () =>
                        {
                            InitPostBlockDefaults();
                            _stage = StudyStage.PostBlockQuestionnaire;
                            _questionnaireWatch = Stopwatch.StartNew();
                        }, err => _errorMessage = err));
                    }
                    else
                    {
                        _stage = StudyStage.BlockActive;
                        TriggerNextStudyEncounter();
                    }
                },
                err =>
                {
                    _busy = false;
                    _errorMessage = $"Telemetry submission failed: {err}";
                }
            ));
        }

        private void InitPostBlockDefaults()
        {
            _qPage = 0;
            _postBlockLikert.Clear();
            for (int i = 1; i <= 16; i++) _postBlockLikert[$"fss_{i}"] = 5;
            for (int i = 1; i <= 5; i++) _postBlockLikert[i == 3 ? "imi_enjoy_3_r" : $"imi_enjoy_{i}"] = 4;
            for (int i = 1; i <= 4; i++) _postBlockLikert[i == 3 ? "imi_comp_3_r" : $"imi_comp_{i}"] = 4;
            for (int i = 1; i <= 4; i++) _postBlockLikert[i == 3 ? "imi_press_3_r" : $"imi_press_{i}"] = 4;
            _postBlockLikert["exp_fairness"] = 4;
            _postBlockLikert["exp_variety"] = 4;
            _postBlockLikert["exp_mental_effort"] = 4;
            _postBlockLikert["exp_perceived_challenge"] = 4;
        }

        // -------------------------------------------------------------------
        // OnGUI Workflow Renderer (Zero External UI Prefab Dependencies)
        // -------------------------------------------------------------------

        private void EnsureGuiStyles()
        {
            if (_titleStyle == null)
            {
                _titleStyle = new GUIStyle(GUI.skin.label) { fontSize = 20, fontStyle = FontStyle.Bold, wordWrap = true };
                _titleStyle.normal.textColor = new Color(0.22f, 0.74f, 0.97f);
                _bodyStyle = new GUIStyle(GUI.skin.label) { fontSize = 14, wordWrap = true };
                _bodyStyle.normal.textColor = Color.white;
                _cardStyle = new GUIStyle(GUI.skin.box);
            }
        }

        private void OnGUI()
        {
            EnsureGuiStyles();

            if (!_studyModeActive)
            {
                DrawLauncherPill();
                return;
            }

            if (_stage == StudyStage.PracticeArena && _combatInProgress)
            {
                DrawTopBanner("UNSCORED PRACTICE MODE — Practice controls freely. Press Esc to Pause.");
                return;
            }

            if (_stage == StudyStage.BlockActive && _combatInProgress)
            {
                DrawTopBanner($"Session Part {_currentBlockIndex} of 3  |  Encounter {_currentEncounterIdx} / {_targetEncountersPerBlock}  |  Press Esc to Pause / Settings");
                return;
            }

            DrawModalCard();
        }

        private void DrawLauncherPill()
        {
            var r = new Rect(16f, 16f, 290f, 38f);
            if (GUI.Button(r, "Launch Controlled Playtest Study Mode"))
            {
                BeginParticipantStudy();
            }
        }

        private void DrawTopBanner(string text)
        {
            var rect = new Rect((Screen.width - 560f) * 0.5f, 10f, 560f, 34f);
            GUI.Box(rect, "");
            GUI.Label(new Rect(rect.x + 12f, rect.y + 6f, rect.width - 24f, 24f), text, _bodyStyle);
        }

        private void DrawModalCard()
        {
            float w = Mathf.Min(780f, Screen.width - 40f);
            float h = Mathf.Min(620f, Screen.height - 40f);
            var panel = new Rect((Screen.width - w) * 0.5f, (Screen.height - h) * 0.5f, w, h);
            GUI.Box(panel, "");
            GUILayout.BeginArea(new Rect(panel.x + 24f, panel.y + 20f, panel.width - 48f, panel.height - 40f));

            if (!string.IsNullOrEmpty(_errorMessage))
            {
                GUI.color = new Color(1f, 0.45f, 0.45f);
                GUILayout.Label($"Notice: {_errorMessage}", _bodyStyle);
                GUI.color = Color.white;
            }
            if (!string.IsNullOrEmpty(_statusMessage))
            {
                GUI.color = new Color(0.55f, 0.95f, 0.72f);
                GUILayout.Label(_statusMessage, _bodyStyle);
                GUI.color = Color.white;
            }

            _scrollPos = GUILayout.BeginScrollView(_scrollPos, GUILayout.ExpandHeight(true));
            RenderStageBody();
            GUILayout.EndScrollView();

            GUILayout.Space(8f);
            if (_session != null && _stage != StudyStage.Withdrawn && _stage != StudyStage.DebriefCompleted)
            {
                if (GUILayout.Button("Stop & Withdraw From Study (Available Anytime)", GUILayout.Height(28f)))
                {
                    _stageBeforePause = _stage;
                    _stage = StudyStage.Paused;
                }
            }
            GUILayout.EndArea();
        }

        private void RenderStageBody()
        {
            switch (_stage)
            {
                case StudyStage.ModeSelect:
                    GUILayout.Label("CAPER Prototype — Select Session Mode", _titleStyle);
                    GUILayout.Space(10f);
                    GUILayout.Label("Choose Controlled Human Playtest Study Mode (blinded 3-part within-subjects protocol) or Researcher Sandbox Free-Roam.", _bodyStyle);
                    GUILayout.Space(16f);
                    if (GUILayout.Button("Begin Playtest Study Workflow", GUILayout.Height(40f))) BeginParticipantStudy();
                    GUILayout.Space(8f);
                    if (GUILayout.Button("Researcher Free-Roam Sandbox (Show F3 AI Telemetry)", GUILayout.Height(36f))) EnterResearcherFreeRoam();
                    break;

                case StudyStage.Welcome:
                    GUILayout.Label("1. Welcome to the Adaptive Combat Encounter Study", _titleStyle);
                    GUILayout.Space(10f);
                    GUILayout.Label(
                        "Thank you for participating. In this session, you will play three short gameplay blocks of third-person action combat encounters (~30–45 minutes total including brief questionnaires and rest breaks).\n\n" +
                        "Before proceeding, please read the participant information and confirm consent.",
                        _bodyStyle
                    );
                    GUILayout.Space(14f);
                    if (GUILayout.Button("Continue to Participant Information", GUILayout.Height(36f))) _stage = StudyStage.ParticipantInfo;
                    break;

                case StudyStage.ParticipantInfo:
                    GUILayout.Label("2. Participant Information Summary", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label(
                        "• Purpose: Evaluate procedural enemy-group generation across three session parts.\n" +
                        "• What you will do: Complete a quick background form, practice combat controls, play 3 short blocks with rest breaks, and answer brief experience surveys.\n" +
                        "• Privacy: Only an anonymous ID (e.g., P-XXXX) is generated. No names, emails, or IP addresses are collected.\n" +
                        "• Voluntary Participation: You may pause, rest, or withdraw at any time without penalty, including requesting deletion of your telemetry.",
                        _bodyStyle
                    );
                    GUILayout.Space(14f);
                    if (GUILayout.Button("Proceed to Consent Confirmation", GUILayout.Height(36f))) _stage = StudyStage.Consent;
                    break;

                case StudyStage.Consent:
                    GUILayout.Label("3. Consent & Eligibility Confirmation", _titleStyle);
                    GUILayout.Space(8f);
                    _adultCheck = GUILayout.Toggle(_adultCheck, " I confirm that I am 18 years of age or older.");
                    _consentCheck = GUILayout.Toggle(_consentCheck, " I have read the participant information and voluntarily agree to take part.");
                    GUILayout.Space(12f);
                    GUI.enabled = _adultCheck && _consentCheck && !_busy;
                    if (GUILayout.Button("Confirm Consent & Generate Anonymous ID", GUILayout.Height(38f)))
                    {
                        _busy = true;
                        StartCoroutine(_api.CreateSession(
                            studyTier,
                            _consentCheck,
                            _adultCheck,
                            "draft-v4.0",
                            new Dictionary<string, object>(),
                            resp =>
                            {
                                _busy = false;
                                _session = resp;
                                _targetEncountersPerBlock = Mathf.Max(3, resp.encounters_per_block);
                                _stage = StudyStage.AnonymousIdConfirm;
                            },
                            err => { _busy = false; _errorMessage = err; }
                        ));
                    }
                    GUI.enabled = true;
                    break;

                case StudyStage.AnonymousIdConfirm:
                    GUILayout.Label("4. Anonymous Study Identifier Issued", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label($"Participant ID: {_session?.participant_id}\nSession ID: {_session?.session_id}\nTier: {_session?.study_tier}\n\nPlease note this anonymous ID if you wish to request post-session data withdrawal later.", _bodyStyle);
                    GUILayout.Space(14f);
                    if (GUILayout.Button("Continue to Brief Experience Questions", GUILayout.Height(36f)))
                    {
                        _questionnaireWatch = Stopwatch.StartNew();
                        _stage = StudyStage.BackgroundQuestionnaire;
                    }
                    break;

                case StudyStage.BackgroundQuestionnaire:
                    GUILayout.Label("5. Pre-Study Gaming Experience", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label("Hours/week playing action/adventure games:", _bodyStyle);
                    _bgHoursIdx = GUILayout.SelectionGrid(_bgHoursIdx, _bgHoursOptions, 3);
                    GUILayout.Space(8f);
                    _bgFamiliarity = DrawLikertRow("Familiarity with 3rd-person action combat (1=None .. 7=Very familiar):", _bgFamiliarity, 1, 7);
                    _bgComfort = DrawLikertRow("Comfort with WASD + Mouse 3D controls (1=Low .. 7=High):", _bgComfort, 1, 7);
                    GUILayout.Space(14f);
                    if (!_busy && GUILayout.Button("Submit & Continue to Controls Tutorial", GUILayout.Height(36f)))
                    {
                        _busy = true;
                        float dur = (float)(_questionnaireWatch?.Elapsed.TotalSeconds ?? 5.0);
                        var dict = new Dictionary<string, object>
                        {
                            { "bg_hours_week", _bgHoursOptions[_bgHoursIdx] },
                            { "bg_action_rpg_familiarity", _bgFamiliarity },
                            { "bg_mouse_kb_comfort", _bgComfort },
                        };
                        StartCoroutine(_api.SubmitQuestionnaire(
                            _session.session_id,
                            $"{_session.session_id}_bg",
                            "background_pre",
                            null,
                            dict,
                            dur,
                            () => StartCoroutine(_api.StartSession(_session.session_id, () =>
                            {
                                _busy = false;
                                _stage = StudyStage.ControlsTutorial;
                            }, err => { _busy = false; _errorMessage = err; })),
                            err => { _busy = false; _errorMessage = err; }
                        ));
                    }
                    break;

                case StudyStage.ControlsTutorial:
                    GUILayout.Label("6. Controls Tutorial & Accessibility Settings", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label(
                        "• Move: W A S D\n" +
                        "• Camera Aim: Mouse Look\n" +
                        "• Melee Attack: Left Mouse Button (or J)\n" +
                        "• Block (Mitigates Damage): Hold Right Mouse Button (or Shift)\n" +
                        "• Dodge Roll (Brief Invulnerability): Spacebar\n" +
                        "• Pause / Settings / Withdraw: Escape (Esc)",
                        _bodyStyle
                    );
                    GUILayout.Space(10f);
                    GUILayout.Label($"Mouse Look Sensitivity Scale: {_cameraSensitivity:F2}x", _bodyStyle);
                    _cameraSensitivity = GUILayout.HorizontalSlider(_cameraSensitivity, 0.4f, 2.2f);
                    GUILayout.Space(12f);
                    if (GUILayout.Button("Enter Unscored Practice Arena", GUILayout.Height(38f)))
                    {
                        _stage = StudyStage.PracticeArena;
                        SpawnPracticeEncounter();
                    }
                    break;

                case StudyStage.PracticeArena:
                    GUILayout.Label("7. Unscored Practice Session", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label(_practiceCompletedOnce
                        ? "You defeated the practice enemy cleanly! Practice does not count toward study blocks."
                        : "Practice your attacks, blocking, and dodging before starting the study.", _bodyStyle);
                    GUILayout.Space(12f);
                    if (GUILayout.Button(_practiceEnemySpawned ? "Restart Practice Fight" : "Spawn Practice Enemy", GUILayout.Height(34f)))
                    {
                        SpawnPracticeEncounter();
                    }
                    GUILayout.Space(8f);
                    if (GUILayout.Button("Start Formal Block 1 (Part 1 of 3)", GUILayout.Height(40f)))
                    {
                        ClearSpawnedEnemies();
                        BeginStudyBlock(1);
                    }
                    break;

                case StudyStage.BlockActive:
                    GUILayout.Label($"Gameplay Part {_currentBlockIndex} of 3", _titleStyle);
                    GUILayout.Label("Preparing next encounter...", _bodyStyle);
                    break;

                case StudyStage.PerEncounterProbe:
                    GUILayout.Label($"Quick Encounter Check (Part {_currentBlockIndex} — {_currentEncounterIdx}/{_targetEncountersPerBlock})", _titleStyle);
                    GUILayout.Space(10f);
                    _perEncounterChallengeRating = DrawLikertRow("How challenging did that encounter feel for you right now? (1=Far too easy, 4=Just right, 7=Far too hard):", _perEncounterChallengeRating, 1, 7);
                    GUILayout.Space(14f);
                    if (!_busy && GUILayout.Button("Submit Rating & Continue", GUILayout.Height(36f)))
                    {
                        DispatchTelemetry(_pendingTelemetryDuration, _pendingCompleted, _pendingSurvived, _pendingAbandoned, _pendingDamageTaken, _pendingResourceSpent, hasRating: true);
                    }
                    break;

                case StudyStage.PostBlockQuestionnaire:
                    RenderPostBlockQuestionnaire();
                    break;

                case StudyStage.RestBreak:
                    float rem = Mathf.Max(0f, _restEndTime - Time.realtimeSinceStartup);
                    GUILayout.Label($"Rest Break Before Part {_currentBlockIndex + 1} of 3", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label($"Please take a short pause to rest your hands and eyes. Remaining cooldown: {rem:F0} s", _bodyStyle);
                    GUILayout.Space(14f);
                    GUI.enabled = rem <= 0.1f && !_busy;
                    if (GUILayout.Button($"Start Part {_currentBlockIndex + 1} of 3", GUILayout.Height(40f)))
                    {
                        BeginStudyBlock(_currentBlockIndex + 1);
                    }
                    GUI.enabled = true;
                    break;

                case StudyStage.FinalComparison:
                    GUILayout.Label("Final Study Comparison", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label("Which gameplay block did you prefer overall?", _bodyStyle);
                    _finalPrefIdx = GUILayout.SelectionGrid(_finalPrefIdx, _finalPrefOptions, 4);
                    GUILayout.Space(8f);
                    GUILayout.Label("Did any block noticeably stand out in how encounters adapted to you, and why? (Optional)", _bodyStyle);
                    _finalAdaptationNote = GUILayout.TextArea(_finalAdaptationNote, GUILayout.Height(70f));
                    GUILayout.Space(8f);
                    GUILayout.Label("Any technical bugs or unclear instructions? (Optional)", _bodyStyle);
                    _finalBugNote = GUILayout.TextArea(_finalBugNote, GUILayout.Height(55f));
                    GUILayout.Space(12f);
                    if (!_busy && GUILayout.Button("Submit Final Responses & Finish Study", GUILayout.Height(40f)))
                    {
                        _busy = true;
                        var dict = new Dictionary<string, object>
                        {
                            { "preferred_block", _finalPrefOptions[_finalPrefIdx] },
                            { "easiest_to_hardest_notice", _finalAdaptationNote },
                            { "technical_issues_note", _finalBugNote },
                        };
                        StartCoroutine(_api.SubmitQuestionnaire(
                            _session.session_id,
                            $"{_session.session_id}_final",
                            "final_comparison",
                            null,
                            dict,
                            10f,
                            () => StartCoroutine(_api.CompleteSession(_session.session_id, () =>
                            {
                                _busy = false;
                                _stage = StudyStage.DebriefCompleted;
                            }, err => { _busy = false; _errorMessage = err; })),
                            err => { _busy = false; _errorMessage = err; }
                        ));
                    }
                    break;

                case StudyStage.DebriefCompleted:
                    GUILayout.Label("Study Completed — Thank You!", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label(
                        $"Session ID: {_session?.session_id} | Participant ID: {_session?.participant_id}\n\n" +
                        "Debrief: Each of the three parts tested a different encounter-selection strategy (a standard adaptive baseline, a single-step Bayesian controller, and a multi-step lookahead Bayesian controller) in counterbalanced random order.\n\n" +
                        "You may safely close this application now.",
                        _bodyStyle
                    );
                    break;

                case StudyStage.Paused:
                    GUILayout.Label("Paused — Settings & Withdrawal", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label($"Mouse Look Sensitivity: {_cameraSensitivity:F2}x", _bodyStyle);
                    _cameraSensitivity = GUILayout.HorizontalSlider(_cameraSensitivity, 0.4f, 2.2f);
                    GUILayout.Space(10f);
                    if (GUILayout.Button("Resume Gameplay", GUILayout.Height(36f))) ResumeFromPause();
                    GUILayout.Space(6f);
                    if (_stageBeforePause == StudyStage.BlockActive && GUILayout.Button("Encounter Stuck? Recover & Log Deviation", GUILayout.Height(32f)))
                    {
                        Time.timeScale = 1f;
                        StartCoroutine(_api.LogDeviation(_session.session_id, _currentBlockIndex, "manual_stuck_recovery", "minor", "Participant triggered encounter recovery."));
                        FinishActiveCombat(completed: false, survived: true, abandoned: true);
                    }
                    GUILayout.Space(16f);
                    GUILayout.Label("--- Voluntary Study Withdrawal ---", _bodyStyle);
                    _withdrawReason = GUILayout.TextField(_withdrawReason);
                    _withdrawDeleteData = GUILayout.Toggle(_withdrawDeleteData, " Also permanently delete my recorded gameplay & survey data.");
                    if (!_busy && GUILayout.Button("Confirm Withdraw From Study", GUILayout.Height(34f)))
                    {
                        _busy = true;
                        Time.timeScale = 1f;
                        ClearSpawnedEnemies();
                        StartCoroutine(_api.WithdrawSession(_session.session_id, _withdrawReason, _withdrawDeleteData, () =>
                        {
                            _busy = false;
                            _stage = StudyStage.Withdrawn;
                        }, err => { _busy = false; _errorMessage = err; }));
                    }
                    break;

                case StudyStage.Withdrawn:
                    GUILayout.Label("Study Withdrawn", _titleStyle);
                    GUILayout.Space(8f);
                    GUILayout.Label("Your withdrawal has been recorded cleanly and no further data will be collected. Thank you for your time.", _bodyStyle);
                    break;
            }
        }

        private void BeginStudyBlock(int blockIndex)
        {
            if (_busy || _session == null) return;
            _busy = true;
            _currentBlockIndex = blockIndex;
            _currentEncounterIdx = 0;
            StartCoroutine(_api.StartBlock(_session.session_id, blockIndex, () =>
            {
                _busy = false;
                _stage = StudyStage.BlockActive;
                TriggerNextStudyEncounter();
            }, err => { _busy = false; _errorMessage = err; }));
        }

        private void RenderPostBlockQuestionnaire()
        {
            GUILayout.Label($"Post-Block Survey — Part {_currentBlockIndex} of 3 (Page {_qPage + 1} / 4)", _titleStyle);
            GUILayout.Space(6f);

            if (_qPage == 0)
            {
                string[] prompts = {
                    "1. I feel just the right amount of challenge.",
                    "2. My thoughts/activities run fluidly and smoothly.",
                    "3. I do not notice time passing.",
                    "4. I have no difficulty concentrating.",
                    "5. My mind is completely clear.",
                    "6. I am totally absorbed in what I am doing.",
                    "7. The right thoughts/movements occur of their own accord.",
                    "8. I know what I have to do each step of the way.",
                };
                for (int i = 0; i < prompts.Length; i++)
                {
                    string key = $"fss_{i + 1}";
                    _postBlockLikert[key] = DrawLikertRow($"{prompts[i]} (1=Not at all .. 9=Very much)", _postBlockLikert[key], 1, 9);
                }
            }
            else if (_qPage == 1)
            {
                string[] prompts = {
                    "9. I feel that I have everything under control.",
                    "10. I am completely lost in thought.",
                    "11. Something important to me is at stake here.",
                    "12. I must not make any mistakes here.",
                    "13. I am worried about failing.",
                    "14. Difficulty vs other activities (1=Too low, 5=Just right, 9=Too high):",
                    "15. Perceived competence in this area (1=Too low, 5=Just right, 9=Too high):",
                    "16. Current task demands (1=Easy, 5=Just right, 9=Difficult):",
                };
                for (int i = 0; i < prompts.Length; i++)
                {
                    string key = $"fss_{i + 9}";
                    _postBlockLikert[key] = DrawLikertRow(prompts[i], _postBlockLikert[key], 1, 9);
                }
            }
            else if (_qPage == 2)
            {
                var imiItems = new[] {
                    ("imi_enjoy_1", "I enjoyed doing this activity very much."),
                    ("imi_enjoy_2", "This activity was fun to do."),
                    ("imi_enjoy_3_r", "I thought this was a boring activity."),
                    ("imi_enjoy_4", "I would describe this activity as very interesting."),
                    ("imi_enjoy_5", "While doing this, I thought about how much I enjoyed it."),
                    ("imi_comp_1", "I think I am pretty good at this activity."),
                    ("imi_comp_2", "I was satisfied with my performance at this task."),
                    ("imi_comp_3_r", "This was an activity that I couldn't do very well."),
                    ("imi_comp_4", "After working for awhile, I felt pretty competent."),
                    ("imi_press_1", "I felt very tense while doing this activity."),
                    ("imi_press_2", "I was anxious while working on this task."),
                    ("imi_press_3_r", "I felt relaxed while doing these encounters."),
                    ("imi_press_4", "I felt pressured while doing this."),
                };
                foreach (var (k, p) in imiItems)
                {
                    _postBlockLikert[k] = DrawLikertRow($"{p} (1=Not true .. 7=Very true)", _postBlockLikert[k], 1, 7);
                }
            }
            else
            {
                var expItems = new[] {
                    ("exp_fairness", "Combat difficulty felt fair and reasonable (1..7):"),
                    ("exp_variety", "Enemy groups felt varied and distinct (1..7):"),
                    ("exp_mental_effort", "Mental effort required (1=Very low .. 7=Very high):"),
                    ("exp_perceived_challenge", "Overall challenge (1=Far too easy, 4=Just right, 7=Far too hard):"),
                };
                foreach (var (k, p) in expItems)
                {
                    _postBlockLikert[k] = DrawLikertRow(p, _postBlockLikert[k], 1, 7);
                }
            }

            GUILayout.Space(10f);
            GUILayout.BeginHorizontal();
            if (_qPage > 0 && GUILayout.Button("Previous Page", GUILayout.Height(34f))) _qPage--;
            if (_qPage < 3 && GUILayout.Button("Next Page", GUILayout.Height(34f))) _qPage++;
            if (_qPage == 3 && !_busy && GUILayout.Button($"Submit Part {_currentBlockIndex} Survey", GUILayout.Height(36f)))
            {
                _busy = true;
                float dur = (float)(_questionnaireWatch?.Elapsed.TotalSeconds ?? 10.0);
                var payloadDict = new Dictionary<string, object>();
                foreach (var kv in _postBlockLikert) payloadDict[kv.Key] = kv.Value;

                StartCoroutine(_api.SubmitQuestionnaire(
                    _session.session_id,
                    $"{_session.session_id}_pb_{_currentBlockIndex}",
                    "post_block_fss_imi",
                    _currentBlockIndex,
                    payloadDict,
                    dur,
                    () =>
                    {
                        _busy = false;
                        if (_currentBlockIndex < 3)
                        {
                            _restEndTime = Time.realtimeSinceStartup + minimumRestBreakSeconds;
                            _stage = StudyStage.RestBreak;
                        }
                        else
                        {
                            _stage = StudyStage.FinalComparison;
                        }
                    },
                    err => { _busy = false; _errorMessage = err; }
                ));
            }
            GUILayout.EndHorizontal();
        }

        private int DrawLikertRow(string prompt, int val, int min, int max)
        {
            GUILayout.Label(prompt, _bodyStyle);
            var labels = new string[max - min + 1];
            for (int i = 0; i < labels.Length; i++) labels[i] = (min + i).ToString();
            int sel = GUILayout.SelectionGrid(Mathf.Clamp(val - min, 0, labels.Length - 1), labels, labels.Length);
            GUILayout.Space(4f);
            return min + sel;
        }
    }
}
