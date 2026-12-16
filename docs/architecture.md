# CAPER System Architecture

## 1. High-Level Overview
CAPER is organized into six decoupled modules integrated through a FastAPI backend, SQLite persistence layer, Unity 3D client, and React analytics dashboard.

```mermaid
flowchart LR
    U[Unity 3D Prototype] -->|HTTP POST /encounter/generate| API[FastAPI Backend]
    API --> DB[(SQLite DB)]
    API --> CE[CaperEngine]
    CE --> PM[Module A & B: Player Capability + Behaviour + Confidence]
    CE --> WM[Module C: World Context + Constraints]
    CE --> GEN[Module D: Constrained Candidate Generator]
    CE --> EVAL[Module E: Qd, Qb, Qn, Qc + Risk Penalty]
    CE --> SEL[CC-MOR Adaptive Selector]
    U -->|HTTP POST /encounter/complete| API
    DASH[React + Vite Dashboard] -->|REST GET| API
    SIM[Python Simulation & Experiments] --> CE
```

## 2. Module Responsibilities
1. **Module A (`algorithm/player_model/`):** Safe telemetry feature extraction (`telemetry_features.py`), EWMA capability state $P(t) = [C, A, D, R]$ (`capability.py`), and sample-size + residual-consistency confidence $\kappa(t)$ (`confidence.py`).
2. **Module B (`algorithm/player_model/`):** Continuous non-exclusive 5D behavioural vector (`behaviour.py`) decoupled from combat skill, extensible K-Means/GMM clustering (`BehaviourClusterer`), and unified `PlayerProfile` (`profile.py`).
3. **Module C (`algorithm/world_model/`):** Geographical regions (`region.py`), context tuple $W(t)=[G,T,F,H]$ (`context.py`), and hard/soft contextual constraint enforcement (`constraints.py`).
4. **Module D (`algorithm/generation/`):** Configurable enemy archetypes (`archetypes.py`), canonical compositions (`composition.py`), design rules (`constraints.py`), and deterministic constrained combinatorial enumeration (`candidate_generator.py`).
5. **Module E (`algorithm/generation/`):** Difficulty estimator (`difficulty_estimator.py`), behavioural suitability (`behavioural_suitability.py`), recency-weighted novelty (`novelty.py`), and contextual evaluator (`context_evaluator.py`).
6. **Core Engine (`algorithm/caper.py`):** 15-step CC-MOR pipeline (`objective_evaluator.py`, `adaptive_weights.py`, `selector.py`).

## 3. Repository Layout Deviations
- Added `algorithm/config.py` and `api/state.py` to centralize configuration dataclasses and SQLite/engine dependency wiring cleanly.
- Added `unity_game/CAPERGame/Assets/Editor/CaperPrototypeBuilder.cs` to automate asset, ScriptableObject, prefab, and scene creation inside Unity Editor since Unity Editor is not installed on the build host.
