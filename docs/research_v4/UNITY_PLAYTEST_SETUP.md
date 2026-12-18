# Unity Controlled Human-Playtest Setup Guide

**Implemented Scripts:**
- [StudyModels.cs](file:///E:/CAPER/unity_game/CAPERGame/Assets/Scripts/Study/StudyModels.cs)
- [StudyApiClient.cs](file:///E:/CAPER/unity_game/CAPERGame/Assets/Scripts/Study/StudyApiClient.cs)
- [StudyFlowController.cs](file:///E:/CAPER/unity_game/CAPERGame/Assets/Scripts/Study/StudyFlowController.cs)
- [StudySceneSetup.cs](file:///E:/CAPER/unity_game/CAPERGame/Assets/Editor/StudySceneSetup.cs)
- Blinded HUD guard in [GameHUD.cs](file:///E:/CAPER/unity_game/CAPERGame/Assets/Scripts/UI/GameHUD.cs) (`AllowResearchOverlay`, `SuppressHudForModal`)

---

## Architecture & Compilation Status

1. **Compiler Verification (`PASSED`):** All C# scripts under `Assets/Scripts/` (including the new Phase 4 Study workflow, client RTT `Stopwatch` measurement, idempotent retries, and blinded HUD guards) compiled cleanly with **0 errors (`CSC ExitCode: 0`)** via Unity `6000.7.0f1`'s Roslyn C# compiler (`dotnet ... csc.dll`) against Unity `NetStandard 2.1` + `UnityEngine` + `Library/ScriptAssemblies` DLLs.
2. **Headless Unity Editor Batchmode Limitation (`EXPLICIT BLOCKER`):** Invoking `E:\unity\6000.7.0f1\Editor\Unity.exe -batchmode -quit -executeMethod CAPER.Editor.StudySceneSetup.AttachStudyWorkflow` returned **`ExitCode: 198`** (`No valid Unity Editor license found. Please activate your license.`). Therefore:
   - Interactive Unity Play-mode testing and attaching `StudyFlowController` to `Assets/Scenes/CAPER_Prototype.unity` via menu **`CAPER -> Attach Phase 4 Study Workflow`** must be performed on a machine with an activated Unity Hub license before building the pilot standalone executable.
   - Do **not** claim interactive Unity gameplay runtime execution has been completed until tested inside an activated Unity Editor / Player build.

---

## Researcher Checklist Before Running Pilot Sessions

1. Launch FastAPI backend: `E:\CAPER\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000`.
2. Open `CAPERGame` in licensed Unity `6000.7.0f1`, run **`CAPER -> Attach Phase 4 Study Workflow`**, verify `CAPER_Systems` holds `StudyApiClient` (`BaseUrl = http://127.0.0.1:8000`) and `StudyFlowController` (`studyTier = "pilot"`), and verify `Assets/Scenes/CAPER_Prototype.unity` NavMesh + Enemy prefabs load cleanly.
3. Play through a dry test walkthrough in Play mode (Welcome -> Info -> Consent -> Anon ID -> Background Q -> Controls Tutorial -> Unscored Practice -> Block 1/2/3 -> Rest Breaks -> Final Comparison -> Debrief), confirming `F3` debug overlay remains locked off throughout participant mode.
4. Build standalone Windows `.exe` (`File -> Build Profiles`) and freeze binary hash prior to Pilot (`study_tier="pilot"`) and Formal (`formal_collection_enabled=True`) runs.
