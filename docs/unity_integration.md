# Unity 3D Integration & Setup Instructions

> **Verified Build:** Compiled and assembled with **Unity `6000.7.0f1`** (`E:\unity\6000.7.0f1\Editor\Unity.exe`) in batchmode (`ExitCode: 0`, zero C# compiler errors in `e:\CAPER\unity_game\unity_build.log`). Scene `Assets/Scenes/CAPER_Prototype.unity`, `NavMeshSurface`, 4 enemy prefabs, and 8 ScriptableObjects are already generated.

## 1. Required Unity Packages & Version (Preconfigured)
- **Unity Version:** `6000.7.0f1` (`ProjectSettings/ProjectVersion.txt`)
- **Packages (`Packages/manifest.json`):**
  - `com.unity.inputsystem`: `6.7.0` (`activeInputHandler: 2` — Both)
  - `com.unity.ai.navigation`: `2.0.17`
  - `com.unity.ugui`: `2.7.0`

## 2. Opening & Regenerating the Scene
1. Open Unity Hub -> **Add** -> **Add project from disk** -> select `e:\CAPER\unity_game\CAPERGame`.
2. Open `Assets/Scenes/CAPER_Prototype.unity` (already included in Build Settings).
3. To regenerate assets/scene at any time, click **CAPER -> Build Prototype Assets & Scene** in the menu bar.

## 4. Running End-to-End with FastAPI
1. Start the FastAPI backend in PowerShell:
   ```powershell
   e:\CAPER\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
   ```
2. Press **Play** in Unity Editor.
3. Walk into any colored zone (`WASD` to move, `Left Click` / `J` to attack, `Right Click` / `Left Shift` to block, `Space` to dodge, `F3` to toggle the Research Debug Overlay).
4. If the FastAPI server is offline, `EncounterManager` logs a warning, switches to its explicit documented offline fallback (`[FALLBACK]` shown on HUD), and never misrepresents fallback spawns as CAPER-generated.
