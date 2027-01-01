"""Export CAPER Random Forest models (v3 & v1) and OOD normalization stats for browser inference.

Reads the existing trained pickle artifacts without modifying them and writes compact JSON
containing exact tree structures (feature, threshold, left, right, value) so TypeScript can
reproduce every individual tree prediction for epistemic uncertainty calibration.
"""
from __future__ import annotations

import json
from pathlib import Path
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.archetypes import build_default_archetype_library
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.region import build_default_region_registry


def _serialize_rf(rf) -> list[dict[str, list[float] | list[int]]]:
    trees = []
    for est in rf.estimators_:
        t = est.tree_
        trees.append(
            {
                "f": [int(x) for x in t.feature.tolist()],
                "t": [float(x) if f >= 0 else 0.0 for x, f in zip(t.threshold.tolist(), t.feature.tolist())],
                "l": [int(x) for x in t.children_left.tolist()],
                "r": [int(x) for x in t.children_right.tolist()],
                "v": [float(x) for x in t.value[:, 0, 0].tolist()],
            }
        )
    return trees


def main() -> None:
    out_dir = ROOT / "web_game" / "public" / "data"
    out_dir.mkdir(parents=True, exist_ok=True)

    library = build_default_archetype_library()
    regions = build_default_region_registry()

    # 1. Export v3 EM-IRT calibrated RF + exact OOD structural stats
    m3_path = ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl"
    m3 = CalibratedDifficultyModelV3.load(m3_path)
    ood = OodCalibrationWrapper.from_observable_csv(
        ml_model=m3,
        library=library,
        regions_registry=regions,
        csv_path=ROOT / "datasets" / "processed" / "observable_offline_cohort_v3.csv",
        heuristic_base_sigma=0.145,
        ood_z_threshold=2.2,
        ood_inflation_slope=0.045,
    )

    v3_payload = {
        "model_version": "em-irt-conformal-v0.3.0",
        "archetype_order": list(m3.archetype_order),
        "skill_col_idx": int(m3.skill_col_idx),
        "n_estimators": len(m3.model.estimators_),
        "calibration": {
            "rf_scale": float(m3.calibration.rf_scale),
            "obs_noise_sigma": float(m3.calibration.obs_noise_sigma),
            "target_coverage": float(m3.calibration.target_coverage),
            "empirical_val_coverage": float(m3.calibration.empirical_val_coverage),
            "raw_rf_val_coverage": float(m3.calibration.raw_rf_val_coverage),
        },
        "ood": {
            "heuristic_base_sigma": float(ood.heuristic_base_sigma),
            "ood_z_threshold": float(ood.ood_z_threshold),
            "ood_inflation_slope": float(ood.ood_inflation_slope),
            "ctx_mean": [float(x) for x in ood.ctx_mean.tolist()],
            "ctx_std": [float(x) for x in ood.ctx_std.tolist()],
        },
        "trees": _serialize_rf(m3.model),
    }
    v3_out = out_dir / "difficulty_model_v3.json"
    v3_out.write_text(json.dumps(v3_payload, separators=(",", ":")), encoding="utf-8")

    # 2. Export v1 RF model used by api/state.py's ContinuousDDABaseline (Condition A)
    m1_path = ROOT / "models" / "difficulty_model" / "difficulty_regressor.pkl"
    m1 = MLDifficultyModel.load(m1_path)
    v1_payload = {
        "model_version": "difficulty-rf-v1",
        "model_type": m1.model_type,
        "archetype_order": list(m1.archetype_order),
        "residual_std": float(m1.residual_std),
        "n_estimators": len(m1._model.estimators_),
        "trees": _serialize_rf(m1._model),
    }
    v1_out = out_dir / "difficulty_model_v1.json"
    v1_out.write_text(json.dumps(v1_payload, separators=(",", ":")), encoding="utf-8")

    print(f"Exported {v3_out.name}: {v3_out.stat().st_size:,} bytes ({len(v3_payload['trees'])} trees)")
    print(f"Exported {v1_out.name}: {v1_out.stat().st_size:,} bytes ({len(v1_payload['trees'])} trees)")


if __name__ == "__main__":
    main()
