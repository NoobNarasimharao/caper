# CAPER: Context-Aware Player-Experience-Based Encounter Recomposition

CAPER is an AI research project investigating dynamic, context-aware procedural generation of open-world combat encounters using decoupled player capability/behavioural modelling, epistemic confidence estimation, hard contextual constraints, and **Confidence-Calibrated Safe-Region Multi-Objective Recomposition (CC-MOR)**.

## Quick Start (Windows PowerShell)

```powershell
# 1. Run all unit and integration tests
e:\CAPER\.venv\Scripts\python.exe -m pytest

# 2. Train ML difficulty estimator & evaluate behavioural clustering
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\models\difficulty_model\train_difficulty.py
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\models\behaviour_model\evaluate_clustering.py

# 3. Execute Experiments 1-6 (Baselines, Adaptation, Difficulty, Consistency, Ablation, Performance)
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\experiments\run_all_experiments.py

# 4. Launch FastAPI backend (http://127.0.0.1:8000/docs)
e:\CAPER\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000

# 5. Launch React analytics dashboard (requires npm install with network access)
cd e:\CAPER\dashboard\caper-dashboard
npm install
npm run dev
```

## Documentation
- [Architecture](docs/architecture.md)
- [Algorithm (CC-MOR)](docs/algorithm.md)
- [Technical Specification](docs/TECHNICAL_SPECIFICATION.md)
- [Literature Review](docs/literature_review.md)
- [Research Gap](docs/research_gap.md)
- [Algorithm Novelty Analysis](docs/algorithm_novelty_analysis.md)
- [Experiment Protocol](docs/experiment_protocol.md)
- [API Documentation](docs/api_documentation.md)
- [Unity Integration Guide](docs/unity_integration.md)
- [Conference Paper Template](docs/paper_template.md)
- [Development Progress](docs/DEVELOPMENT_PROGRESS.md)
