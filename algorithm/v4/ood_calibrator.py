"""Stage 4 Unseen-Content Out-of-Distribution Uncertainty Calibration Wrapper."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Sequence

import numpy as np
import pandas as pd

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.difficulty_estimator import DifficultyEstimator
from algorithm.v3.difficulty_model_v3 import (
    CalibratedDifficultyModelV3,
    build_v3_difficulty_features,
)
from algorithm.world_model.context import WorldContext


class OodCalibrationWrapper:
    """Calibrates predictive uncertainty cleanly under unseen archetypes & OOD world contexts.

    Combines:
        1. Exact archetype-catalog membership check (unknown archetypes safely route to calibrated
           additive heuristic baseline + OOD predictive variance floor rather than silent zeroing).
        2. Feature-space Mahalanobis/diagonal z-distance relative to observable offline training
           context stats (`observable_offline_cohort_v3.csv`), inflating predictive std smoothly
           when region terrain or enemy totals exceed in-distribution training ranges.
    """

    def __init__(
        self,
        ml_model: CalibratedDifficultyModelV3 | None,
        library: ArchetypeLibrary,
        heuristic_base_sigma: float = 0.145,
        ood_z_threshold: float = 2.2,
        ood_inflation_slope: float = 0.045,
        context_mean: np.ndarray | None = None,
        context_std: np.ndarray | None = None,
    ) -> None:
        self.ml_model = ml_model
        self.library = library
        self.heuristic_base_sigma = heuristic_base_sigma
        self.ood_z_threshold = ood_z_threshold
        self.ood_inflation_slope = ood_inflation_slope
        self.diff_est = DifficultyEstimator(library)

        self.known_archetypes = set(ml_model.archetype_order) if ml_model is not None else set()
        # Structural composition + terrain distribution stats (indices outside 4 player columns)
        self.ctx_mean = context_mean
        self.ctx_std = context_std

    @classmethod
    def from_observable_csv(
        cls,
        ml_model: CalibratedDifficultyModelV3 | None,
        library: ArchetypeLibrary,
        regions_registry: object,
        csv_path: Path | str = Path("e:/CAPER/datasets/processed/observable_offline_cohort_v3.csv"),
        heuristic_base_sigma: float = 0.145,
        ood_z_threshold: float = 2.2,
        ood_inflation_slope: float = 0.045,
    ) -> OodCalibrationWrapper:
        """Fit structural feature normalizer purely from observable offline records (no true_skill)."""
        mean_vec = None
        std_vec = None
        p = Path(csv_path)
        if ml_model is not None and p.exists():
            df = pd.read_csv(p)
            rows = []
            for _, r in df.iterrows():
                sig = str(r["composition"])
                counts = {}
                for part in sig.split("|"):
                    if ":" in part:
                        k, v = part.split(":")
                        counts[k] = int(v)
                comp = EncounterComposition(counts)
                rid = str(r["region_id"])
                ctx = WorldContext(region=regions_registry.get(rid))  # type: ignore[attr-defined]
                feat = build_v3_difficulty_features(
                    comp, library, 0.5, 0.5, 0.5, 0.5, ctx, archetype_order=ml_model.archetype_order
                )
                # Structural indices: total_enemies, unique_arch, base_norm, hp, dps, 5 terrain attrs
                struct_slice = feat[len(ml_model.archetype_order) : len(ml_model.archetype_order) + 5] + feat[-5:]
                rows.append(struct_slice)
            arr = np.asarray(rows, dtype=np.float64)
            mean_vec = np.mean(arr, axis=0)
            std_vec = np.maximum(np.std(arr, axis=0), 0.05)

        return cls(
            ml_model=ml_model,
            library=library,
            heuristic_base_sigma=heuristic_base_sigma,
            ood_z_threshold=ood_z_threshold,
            ood_inflation_slope=ood_inflation_slope,
            context_mean=mean_vec,
            context_std=std_vec,
        )

    def _structural_ood_penalty(self, feat: Sequence[float]) -> float:
        if self.ml_model is None or self.ctx_mean is None or self.ctx_std is None:
            return 0.0
        n_a = len(self.ml_model.archetype_order)
        struct = np.asarray(list(feat[n_a : n_a + 5]) + list(feat[-5:]), dtype=np.float64)
        z = np.abs(struct - self.ctx_mean) / self.ctx_std
        rms_z = float(np.sqrt(np.mean(z * z)))
        excess = max(0.0, rms_z - self.ood_z_threshold)
        return self.ood_inflation_slope * excess

    def predict_region_tables(
        self,
        candidates: Sequence[EncounterComposition],
        context: WorldContext,
        beh_aggressive: float,
        beh_defensive: float,
        beh_resource: float,
        grid_c: np.ndarray,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Compute (n_cand, G) matrices safely handling known, mixed-OOD, and full-OOD squads."""
        n_cand = len(candidates)
        g_size = len(grid_c)
        if self.ml_model is None or not self.ml_model.is_fitted:
            base_ds = np.array([self.diff_est.baseline_difficulty(c, context) for c in candidates], dtype=np.float64)
            pred_mat = np.clip(base_ds[:, None] * (1.20 - 0.50 * grid_c[None, :]), 0.05, 0.95)
            rf_std = np.full_like(pred_mat, self.heuristic_base_sigma * 0.78)
            tot_std = np.full_like(pred_mat, self.heuristic_base_sigma)
            return pred_mat, rf_std, tot_std

        in_dist_idx = [i for i, c in enumerate(candidates) if set(c.counts.keys()).issubset(self.known_archetypes)]
        ood_idx = [i for i in range(n_cand) if i not in in_dist_idx]

        pred_mat = np.zeros((n_cand, g_size), dtype=np.float64)
        rf_std_mat = np.zeros((n_cand, g_size), dtype=np.float64)
        tot_std_mat = np.zeros((n_cand, g_size), dtype=np.float64)

        if in_dist_idx:
            in_cands = [candidates[i] for i in in_dist_idx]
            mu_in, rf_in, tot_in = self.ml_model.precompute_region_table(
                in_cands, context, self.library, beh_aggressive, beh_defensive, beh_resource, grid_c
            )
            for pos, orig_i in enumerate(in_dist_idx):
                sample_feat = build_v3_difficulty_features(
                    candidates[orig_i], self.library, 0.5, beh_aggressive, beh_defensive, beh_resource,
                    context, archetype_order=self.ml_model.archetype_order
                )
                ood_pad = self._structural_ood_penalty(sample_feat)
                pred_mat[orig_i] = mu_in[pos]
                rf_std_mat[orig_i] = np.sqrt(rf_in[pos] ** 2 + ood_pad ** 2)
                tot_std_mat[orig_i] = np.sqrt(tot_in[pos] ** 2 + ood_pad ** 2)

        if ood_idx:
            for orig_i in ood_idx:
                base_d = self.diff_est.baseline_difficulty(candidates[orig_i], context)
                pred_mat[orig_i] = np.clip(base_d * (1.20 - 0.50 * grid_c), 0.05, 0.95)
                rf_std_mat[orig_i] = self.heuristic_base_sigma * 0.78
                tot_std_mat[orig_i] = self.heuristic_base_sigma

        return pred_mat, rf_std_mat, tot_std_mat

    def predict_single_grid(
        self,
        composition: EncounterComposition,
        context: WorldContext,
        beh_aggressive: float,
        beh_defensive: float,
        beh_resource: float,
        grid_c: np.ndarray,
    ) -> tuple[np.ndarray, np.ndarray]:
        mu_m, _, tot_m = self.predict_region_tables(
            [composition], context, beh_aggressive, beh_defensive, beh_resource, grid_c
        )
        return mu_m[0], tot_m[0]
