# CAPER Browser Edition (Three.js + TypeScript + Vite)

A fully client-side browser recreation of the **CAPER** Unity third-person combat prototype and scientifically evaluated adaptive encounter generator, ready for static hosting on **GitHub Pages** without Python or FastAPI.

## Key Features

- **Authoritative Unity Gameplay Port**: Matches `PlayerController.cs`, `ThirdPersonCamera.cs`, `EnemyController.cs`, and `EncounterManager.cs` constants (`6.0 m/s` move speed, `0.55x` blocking walk speed, `12.0 m/s` `0.28s` dodge with i-frames, `28` attack damage, `2.6 m` hit radius, `0.45s` attack cooldown, `14/8/16` stamina costs, `18/s` stamina regeneration, `72%` block mitigation, `100` HP/stamina reset).
- **Four Distinct Enemy Archetypes**: `scout` (`Outrider Scout`), `guard` (`Vanguard Guard`), `elite` (`Oathbreaker Elite`), and `commander` (`Warband Commander`) using their original exported Unity `.obj` meshes, cel-outline styling, archetype colors, overhead HP bars, and distinct AI state machines (flank weaving + sidestep evade, frontal shield guard mitigation, heavy windup cleave, and `+20%` commander damage aura).
- **Exact Client-Side CAPER Port (Zero Backend Required)**:
  - Runs the exported **v3 EM-IRT calibrated 100-tree Random Forest** (`public/data/difficulty_model_v3.json`) and **v1 80-tree Random Forest** (`public/data/difficulty_model_v1.json`) directly in TypeScript, preserving every individual tree prediction for epistemic uncertainty estimation.
  - Verified against Python reference vectors (`tests/caperParity.test.ts`) for pool sizes, Random Forest predictions, unknown-archetype OOD fallback (`σ_tot = 0.145`), Condition A (`ContinuousDDABaseline`), Condition B (`always_h1`), and Condition C (`cold_or_shift_gated` two-step VoI lookahead).
- **Modes**:
  - **Free Play**: Explore all four medieval fantasy regions (`Northern Forest`, `Rocky Mountains`, `Ancient Ruins`, `Village Outskirts`), trigger adaptive encounters at Unity's zone coordinates, and press **`F3`** to inspect live posterior skill estimates, playstyle bars, `H_t`, `VoI`, tail risk, diversity, and decision latency.
  - **Research Study**: Blinded 3-condition within-subjects crossover protocol (`Part 1 / Part 2 / Part 3`), 6-order Latin-square counterbalancing (`ABC..CBA`), isolated per-block controller resets, identical symmetrical Stone Courtyard arena across conditions, FSS-16 & IMI-13 questionnaires, rest break timer, pause/withdraw with optional local purge, and strict default ethics gate (`formalCollectionEnabled = false`).
  - **Researcher Dashboard**: Import one or more exported session JSON files (or load local IndexedDB sessions), enforce strict tier segregation (`formal`, `pilot`, `free_play`, `automated_test`), inspect KPIs and inline SVG charts, and export consolidated JSON / Encounters CSV / Questionnaires CSV.

## Folder Structure

```text
web_game/
  public/
    data/                # Exported RF JSON models (v3 100-tree & v1 80-tree)
    models/              # Original Unity OBJ character meshes copied from Assets/Models/
  scripts/
    export_models.py     # Re-exports models from ../models/*.pkl without modifying them
    generate_parity_vectors.py  # Generates tests/parity_vectors.json from Python CAPER
  src/
    caper/               # Exact TypeScript port of CAPER v4, OOD calibrator & Condition A DDA
    game/                # Constants, collision, camera, player, enemy AI, world, rigs, HUD
    study/               # Verbatim FSS-16/IMI-13 questionnaires, Latin-square StudyManager & UI
    telemetry/           # IndexedDB (+ localStorage fallback) storage & JSON/CSV exporters
    dashboard/           # Multi-session Researcher Dashboard with inline SVG analytics
    main.ts              # App shell (Landing / Free Play / Research Study / Dashboard)
    styles.css
  tests/                 # Vitest suites: parity, combat/AI/collision, study/storage/CSV
```

## Local Development, Testing & Build

```powershell
cd web_game
npm install
npm run dev      # Start Vite dev server
npm test         # Run all Vitest automated suites (parity, combat/AI, study/storage)
npm run build    # Type-check (tsc --noEmit) and build static dist/
npm run preview  # Serve production dist/ locally (e.g. http://localhost:4173)
```

To regenerate the exported Random Forest JSON models or Python parity test vectors from the repo root:

```powershell
..\.venv\Scripts\python.exe scripts\export_models.py
..\.venv\Scripts\python.exe scripts\generate_parity_vectors.py
```

## GitHub Pages Deployment

The repository includes [deploy-pages.yml](../.github/workflows/deploy-pages.yml), which automatically runs tests, builds `web_game/dist/` with relative base path (`VITE_BASE_PATH='./'`), and deploys to GitHub Pages whenever changes hit `main`.

To enable GitHub Pages on GitHub:
1. Open the repository **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Push your reviewed changes to `main` (or manually run the workflow via **Actions → Deploy CAPER Web Game to GitHub Pages → Run workflow**).

Because `vite.config.ts` defaults to `base: './'` and all model/OBJ fetches use `${import.meta.env.BASE_URL}`, the built site works identically at a root domain or under a repository subpath (`https://<user>.github.io/<repo>/`).

## Ethics Gate & Data Segregation

- **Formal human-subject data collection is disabled by default** (`formalCollectionEnabled: false` in `src/study/studyManager.ts`). Researchers must explicitly unlock it only after institutional ethics (IRB) approval is recorded.
- No PII (names, emails, IP addresses, or accounts) is collected.
- Local browser storage (`IndexedDB` database `caper_web_db`, with `localStorage` fallback) and the Researcher Dashboard segregate sessions into `formal`, `pilot`, `free_play`, and `automated_test` tiers so informal testing never contaminates formal study datasets.
- Human validation has **not** been claimed or completed; no ground-truth human skill or enjoyment scores are fabricated.

## Documented Unity-vs-Browser Differences (Scientific Validity Notes)

1. **Enemy Archetype `behaviour_config`**: In the original Unity prototype, all four `Archetype_*.asset` files retained identical default behaviour fields (`0.72 / 0.85 / 0.15 / 0.65`). The browser port reads the canonical differentiated behaviours from `algorithm/generation/archetypes.py` plus the `+20%` commander aura buff from `simulation/outcome_model.py` so scouts, guards, elites, and commanders behave distinctly.
2. **Collision & Navigation vs Unity NavMesh**: Three.js uses lightweight circle-vs-circle obstacle resolution, arena boundary clamping, pairwise actor separation, and obstacle-aware steering instead of Unity's `NavMeshAgent` baking and `CharacterController` capsule physics. Terrain is rendered flat (with biome patches, boulders, ruins, and props) to keep obstacle collision and camera occlusion deterministic and identical across experimental conditions.
3. **Mouse Look Fallback**: Pointer Lock is requested on click inside the viewport, with right/middle-mouse drag orbit fallback for browsers or sandboxed iframes where Pointer Lock is unavailable or declined.
4. **Condition B Controller Alignment**: Following the human-study design, `Condition_B` uses `AdaptiveBhBrsEngine` with `horizon_mode: 'always_h1'` and `preserve_anchor: true` (exact matched single-step ablation of `Condition_C`) rather than the older legacy `BhBrsEngine`.
5. **Latency Measurement Runtime**: Encounter generation latency is measured in-browser via `performance.now()` on V8/SpiderMonkey/JavaScriptCore rather than server-side CPython/NumPy over HTTP. Absolute milliseconds reflect client CPU and JS garbage-collection characteristics rather than Python server benchmarks or network RTT.
6. **Persistence & Cloud Sync**: GitHub Pages remains static-only, so FastAPI/SQLite is replaced by client-side IndexedDB (`localStorage` fallback) **plus** automatic background sync to **Firebase Cloud Firestore** (`caper-web-study`, `asia-south1`). Participants authenticate via **Firebase Anonymous Auth** (zero PII) and can only write/delete their own non-formal session documents (`formal` writes stay blocked in `firestore.rules` pending IRB approval). The **Researcher Dashboard** reads directly from Firestore after **Google Sign-In** with the authorized researcher email (`komalnarashimharao@gmail.com`). Note: add `noobnarasimharao.github.io` under **Firebase Console → Authentication → Settings → Authorized domains** so the Google Sign-In popup works on GitHub Pages.
7. **Character Shading**: The original `.obj` meshes are reused directly with Three.js inverted-hull cel outlines (`BackSide` scaled meshes) and stylized procedural materials instead of Unity's HLSL `CAPER_Outline.shader`.
