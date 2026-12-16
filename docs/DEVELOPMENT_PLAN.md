# CAPER Development Plan

**Project:** CAPER — Context-Aware Player-Experience-Based Encounter Recomposition  
**Provisional Research Title:** *"Context-Aware Player-Behaviour-Driven Procedural Generation of Dynamic Open-World Combat Encounters"*  
**Environment Verified:** Windows 11, PowerShell 5.1, Python 3.14.7 (`.venv`), Node.js v24.12.0, npm 11.6.2, Unity Editor not installed locally (Unity scripts, ScriptableObjects, Editor automation, and setup guide will be authored cleanly without claiming local Unity Editor scene compilation).

---

## Phased Execution Roadmap

### Phase 1: Foundations — Player Modelling & World-Context Modelling *(Current Phase)*
- **Environment & Repository Setup:** Virtual environment (`.venv`), `requirements.txt`, `.gitignore`, canonical CAPER directory hierarchy.
- **Documentation & Literature Groundwork:** Development plan, initial technical specification, literature review, research gap formulation, and algorithmic novelty analysis.
- **Module A (`algorithm/player_model/`):**
  - `telemetry_features.py`: Safe, zero-division-free telemetry feature extraction from raw combat encounters.
  - `confidence.py`: Effective-sample-size + consistency-based confidence estimator and change-point / surprise attenuation.
  - `capability.py`: Normalized 4D capability vector $P(t) = [C(t), A(t), D(t), R(t)] \in [0,1]^4$ updated via configurable EWMA.
- **Module B (`algorithm/player_model/`):**
  - `behaviour.py`: Continuous 5D behavioural tendency vector (`aggressive`, `defensive`, `balanced`, `evasive`, `resource_conscious`), independent of capability, with extensible clustering hook (K-Means / GMM).
  - `profile.py`: Unified `PlayerProfile` state container with full update history and serialization.
- **Module C (`algorithm/world_model/`):**
  - `region.py`: Region definitions and default configurations for Northern Forest, Rocky Mountains, Ancient Ruins, and Village Outskirts.
  - `context.py`: `WorldContext` $W(t) = [G, T, F, H]$ and encounter-history management.
  - `constraints.py`: Hard and soft contextual constraint validator guaranteeing zero invalid regional/faction/size combinations.
- **Configuration (`algorithm/config.py`)** and **Unit Tests (`tests/`)** for Modules A, B, and C.

### Phase 2: Encounter Generation, Evaluation & Core CAPER Algorithm
- **Module D (`algorithm/generation/`):** `archetypes.py`, `composition.py`, `constraints.py`, `candidate_generator.py` (deterministic constrained combinatorial generation).
- **Module E (`algorithm/generation/`):**
  - `difficulty_estimator.py`: Heuristic weight-sum baseline $D(E)$ and trained ML predictor $\hat{D} = f(E, P, W)$ (Linear, Random Forest, Gradient Boosting) with player-grouped train/val/test splits to prevent leakage.
  - `behavioural_suitability.py`: Rule-based baseline $B(E, P)$ avoiding simplistic punishment, extensible to learned models.
  - `novelty.py`: Cosine and Jaccard/set-based composition similarity + sequential recency-decay penalty $N(E, H)$.
  - `context_evaluator.py`: Hard feasibility and soft ecological affinity $C(E, W)$.
- **Core CAPER (`algorithm/`):** `objective_evaluator.py`, `adaptive_weights.py`, `selector.py`, `caper.py` implementing Confidence-Calibrated Safe-Region Multi-Objective Recomposition (CC-MOR) with full explainability traces.
- **Unit Tests:** Generation, evaluation, and end-to-end CAPER selection tests.

### Phase 3: Python Encounter Simulation Environment & ML Difficulty Training
- **`simulation/`:** `environment.py`, `player_agents.py` (synthetic profiles A–F + non-stationary & noisy telemetry agents), `outcome_model.py` (independent probabilistic combat outcome model), `encounter_runner.py`, `simulator.py`.
- **Model Training (`models/difficulty_model/`, `models/behaviour_model/`):** Generate reproducible datasets in `datasets/`, train & evaluate regression models and behavioural clustering justification (K-Means vs GMM).
- **Tests:** Simulation reproducibility, no-leakage ML evaluation, and profile-recovery tests.

### Phase 4: FastAPI Backend & SQLite Persistence
- **`api/`:** `database.py` (SQLAlchemy + SQLite), `schemas.py` (strict Pydantic v2 contracts), `routes/player.py`, `routes/encounter.py`, `routes/world.py`, `routes/experiments.py`, `main.py`.
- **Integration Tests:** Full API contract tests via FastAPI `TestClient` / `httpx`.

### Phase 5: Experimental Framework, Baselines & Ablation Suite
- **`experiments/baselines/`:** Fixed predefined, Uniform random constrained, Conventional scalar DDA, Full CAPER.
- **`experiments/evaluation/` & `experiments/ablation/`:** Experiments 1–6 (Diversity, Player Adaptation, Difficulty Suitability, Contextual Consistency, Ablations, Computational Performance) with reproducible seeds, JSON/CSV exports in `experiments/results/`, and Matplotlib plots.

### Phase 6: Research & Analytics Dashboard (React + Vite)
- **`dashboard/caper-dashboard/`:** Overview KPIs, Player Modelling charts, Encounter History table, Experiment Comparison views, and Algorithm Explainability inspector (strictly real API/experiment data, clean empty states when unpopulated).

### Phase 7: Unity 3D Prototype Scripts, Editor Setup & Paper Materials
- **`unity_game/CAPERGame/Assets/Scripts/`:** All required C# scripts (`PlayerController`, `PlayerTelemetry`, `EnemyController`, `EnemyArchetype`, `WorldContextManager`, `EncounterTrigger`, `CaperClient`, `EncounterSpawner`, `EncounterManager`, `GameHUD`, plus ScriptableObjects and Editor setup automation if helpful).
- **Docs & Paper Infrastructure (`docs/`):** Complete architecture, algorithm, API, Unity integration, experiment protocol, and conference paper template with verified experimental tables/plots.
