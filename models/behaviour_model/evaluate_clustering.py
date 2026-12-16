"""Evaluate K-Means vs Gaussian Mixture Model clustering on simulated player behaviour."""

from __future__ import annotations

import json
from pathlib import Path
import random
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.player_model.behaviour import BehaviourClusterer
from simulation.player_agents import LatentPlayerParams


def evaluate_clustering(n_players: int = 120, seed: int = 42) -> dict[str, object]:
    rng = random.Random(seed)
    vectors: list[tuple[float, float, float, float, float]] = []
    # Sample players around 4 distinct playstyle prototypes plus jitter.
    prototypes = [
        (0.85, 0.20, 0.30, 0.60),  # Aggressive
        (0.25, 0.85, 0.20, 0.78),  # Defensive & resource-conscious
        (0.52, 0.50, 0.48, 0.58),  # Balanced
        (0.32, 0.22, 0.85, 0.65),  # Evasive
    ]
    for idx in range(n_players):
        proto = prototypes[idx % len(prototypes)]
        params = LatentPlayerParams(
            true_skill=rng.uniform(0.2, 0.9),
            aggression=max(0.05, min(0.95, proto[0] + rng.gauss(0.0, 0.08))),
            defensive=max(0.05, min(0.95, proto[1] + rng.gauss(0.0, 0.08))),
            evasive=max(0.05, min(0.95, proto[2] + rng.gauss(0.0, 0.08))),
            resource_discipline=max(0.05, min(0.95, proto[3] + rng.gauss(0.0, 0.08))),
        )
        vectors.append(params.true_behaviour)

    results: list[dict[str, object]] = []
    for method in ("kmeans", "gmm"):
        for k in (2, 3, 4, 5, 6):
            clusterer = BehaviourClusterer(method=method, n_clusters=k, random_state=seed).fit(vectors)
            sil = clusterer.silhouette(vectors)
            entry: dict[str, object] = {
                "method": method,
                "k": k,
                "silhouette_score": round(sil, 4),
            }
            if method == "gmm":
                X = np.asarray(vectors, dtype=np.float64)
                entry["bic"] = round(float(clusterer._estimator.bic(X)), 2)  # type: ignore[union-attr]
            results.append(entry)

    out_path = ROOT / "models" / "behaviour_model" / "clustering_evaluation.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {"n_players": n_players, "seed": seed, "evaluations": results}
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


if __name__ == "__main__":
    print(json.dumps(evaluate_clustering(), indent=2))
