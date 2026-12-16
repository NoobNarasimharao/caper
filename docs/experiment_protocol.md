# Experiment Protocol & Reproducibility Guide

## 1. Reproducible Execution Commands (Windows PowerShell)

```powershell
# 1. Train ML difficulty model & evaluate behavioural clustering (player-grouped splits)
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\models\difficulty_model\train_difficulty.py
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\models\behaviour_model\evaluate_clustering.py

# 2. Run Experiments 1-6 (Baselines, Adaptation, Difficulty, Consistency, Ablation, Performance)
e:\CAPER\.venv\Scripts\python.exe e:\CAPER\experiments\run_all_experiments.py

# 3. Run full unit & integration test suite
e:\CAPER\.venv\Scripts\python.exe -m pytest
```

## 2. Controlled Experimental Conditions
- **Deterministic Seed:** `seed=42` across candidate generation, region traversal, and combat outcome simulation.
- **Identical Enemy & Region Space:** All baselines (`Fixed Baseline`, `Random Constrained`, `Conventional DDA`, `CAPER (CC-MOR)`) and all 5 ablation variants share the exact same `ArchetypeLibrary` (`scout`, `guard`, `elite`, `commander`) and `RegionRegistry` (`northern_forest`, `rocky_mountains`, `ancient_ruins`, `village_outskirts`).
- **No Data Leakage in ML Difficulty Training:** `train_difficulty.py` uses `GroupShuffleSplit` grouped strictly by `player_id` across outer test split (9 unseen players) and inner validation split (6 players) vs. training split (21 players).
- **Non-Circular Simulation:** `ProbabilisticOutcomeModel` simulates combat outcomes from enemy HP, DPS, count pressure, terrain modifiers, and latent player parameters—never reading CAPER's objective scores.

## 3. Outputs Generated
- `datasets/processed/difficulty_training_dataset.csv`
- `models/difficulty_model/difficulty_regressor.pkl` & `difficulty_metrics.json`
- `models/behaviour_model/clustering_evaluation.json`
- `experiments/results/experiment_summary.json`
- `experiments/results/baseline_simulation_logs.csv`
- `experiments/results/plots/*.png`
