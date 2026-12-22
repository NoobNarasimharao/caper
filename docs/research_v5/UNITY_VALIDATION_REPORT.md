# Unity Prototype Technical Validation Report (CAPER Phase 5)

**Prototype Root:** [`unity_game/CAPERGame`](file:///E:/CAPER/unity_game/CAPERGame)  
**Backend API:** [`api/routes/study.py`](file:///E:/CAPER/api/routes/study.py) & [`api/study_db.py`](file:///E:/CAPER/api/study_db.py)

---

## 1. Technical Findings & Critical Fixes Applied in Phase 5

### 1.1 Study API Telemetry & Condition A Adaptation Bugs Resolved
During repository inspection, **three critical runtime bugs** were discovered in the live prototype study pipeline:
1. **Silent Telemetry Drop in `/api/study/encounter/outcome` ([`study.py`](file:///E:/CAPER/api/routes/study.py)):**
   `EncounterTelemetry` was constructed using mismatched field names (`duration_sec`, `damage_taken`, `max_health`, `attacks_landed`, `blocks_used`, `dodges_used`, `resource_spent`, `max_resource`) instead of the actual Pydantic fields (`combat_duration_sec`, `damage_received`, `player_max_health`, `offensive_actions`, `defensive_actions`, `evasive_actions`, `resources_consumed`, `resources_available`). Because `extra='ignore'` silently discarded unrecognized kwargs, **every live Unity study submission updated Condition B and Condition C beliefs on static default constants**. Fixed and covered by `raw_telemetry_json` persistence + DB schema migration.
2. **Broken Condition A Adaptation ([`generators.py`](file:///E:/CAPER/experiments/baselines/generators.py)):**
   `ContinuousDDABaseline` lacked `update_from_strain` and `sync_profile_after_update`, leaving Condition A unadapted when replayed via `/api/study/*`. Implemented exact strain EMA/proportional step updates and profile synchronization, plus stored exact `composition_json` in `AlgorithmDecisionORM` to avoid falling back to `{"scout": 1}` during state reconstruction.
3. **Hardcoded Unity Telemetry Counts ([`StudyFlowController.cs`](file:///E:/CAPER/unity_game/CAPERGame/Assets/Scripts/Study/StudyFlowController.cs)):**
   Encounter completion sent hardcoded `6/8/1/1` action/dodge counts instead of capturing live combat telemetry. Replaced with `playerController.Telemetry.BeginEncounter`, `RecordEnemyDefeated()`, and `FinishEncounter(...)`.

---

## 2. Automated Verification Performed vs. Exact Hardware/License Blockers

| Check Category | Verification Command / Target | Outcome | Scope / Caveat |
|---|---|---|---|
| **Backend & Math Regression Suite** | `.venv\Scripts\python.exe -m pytest -q` | **43 passed** (`7.96s`) | Includes new `test_study_api_preserves_real_telemetry_and_condition_a_adapts` exercising full `/api/study/*` round-trip over SQLite. |
| **C# Compilation (Roslyn)** | Unity bundled `dotnet.exe` + `csc.dll` against `Assembly-CSharp.csproj` hints & `Library/ScriptAssemblies/*.dll` | **Exit code `0`** | Confirms zero syntax/type errors across `StudyFlowController.cs`, `StudyApiClient.cs`, `StudyModels.cs`, `PlayerTelemetry.cs`, `EncounterManager.cs`. |
| **Scene & Asset Wiring Inspection** | Direct inspection of `Assets/Editor/StudySceneSetup.cs`, `Assets/Scenes/CAPER_Prototype.unity`, `unity_game/unity_build.log` | **Verified Incomplete** | `CAPER_Prototype.unity` does **not** yet have `StudyFlowController` attached; requires executing Unity Editor menu item `CAPER -> Attach Phase 4 Study Workflow`. |
| **Headless Unity Batch Execution** | Previously tested `Unity.exe -batchmode` (`unity_build.log`) | **BLOCKED (`ExitCode: 198`)** | Interactive Unity Editor license not activated in headless environment. **No end-to-end interactive Unity Play-mode run was executed.** |

---

## 3. Manual Verification Procedure Required Before Live Pilot Playtesting

1. Open `E:\CAPER\unity_game\CAPERGame` in a licensed interactive **Unity Editor**.
2. Start the local FastAPI backend (`uvicorn api.main:create_app --factory --port 8000`) with `formal_collection_enabled = False`.
3. Click top menu **`CAPER -> Attach Phase 4 Study Workflow`** (`StudySceneSetup.cs`) to bind `StudyFlowController` into `CAPER_Prototype.unity`, verify inspector references (`StudyApiClient`, UI canvas panels), and save the scene.
4. Run a full 3-condition (`A -> B -> C`, tagged `is_automated_test` / pilot mode) Play-mode session in Editor, confirming live combat actions populate `raw_telemetry_json` in `caper.db`, all 6 condition blocks render in order, and Likert questionnaires persist without HTTP errors.
