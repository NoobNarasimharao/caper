"""Application runtime container and database helper services."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Callable

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from algorithm.brs_ec import BrsecEngine
from algorithm.caper import CaperEngine
from algorithm.config import CaperConfig
from algorithm.generation.archetypes import ArchetypeLibrary, build_default_archetype_library
from algorithm.generation.difficulty_estimator import MLDifficultyModel
from algorithm.player_model.bayesian_belief import BayesianPlayerBelief
from algorithm.player_model.profile import PlayerProfile
from algorithm.v3.belief_v3 import BeliefStateV3
from algorithm.v3.bh_brs import BhBrsAblationFlags, BhBrsEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import EncounterHistoryEntry
from algorithm.world_model.region import RegionRegistry, build_default_region_registry
from api.database import EncounterORM, PlayerORM, create_sqlite_session_factory
from api.study_db import ensure_study_schema_indexes, seed_study_metadata
from experiments.baselines.generators import ContinuousDDABaseline
from api.schemas import (
    BehaviourSnapshot,
    CandidateCandidateSummary,
    CapabilitySnapshot,
    EncounterHistoryItem,
    PlayerProfileResponse,
    RejectedCandidateSummary,
)


class AppServices:
    """Shared application state holding CAPER engine, registries, and DB session factory."""

    def __init__(
        self,
        db_path: Path | str = Path("e:/CAPER/caper.db"),
        model_path: Path | str = Path("e:/CAPER/models/difficulty_model/difficulty_regressor.pkl"),
        results_dir: Path | str = Path("e:/CAPER/experiments/results"),
        model_v3_path: Path | str = Path("e:/CAPER/models/difficulty_model_v3/difficulty_em_irt_v3.pkl"),
    ) -> None:
        self.config = CaperConfig()
        self.library: ArchetypeLibrary = build_default_archetype_library()
        self.regions: RegionRegistry = build_default_region_registry()
        self.results_dir = Path(results_dir)
        default_res = Path("e:/CAPER/experiments/results")
        self.results_v3_dir = (
            Path("e:/CAPER/experiments/results_v3")
            if self.results_dir == default_res
            else None
        )
        self.em_irt_metrics_path = Path("e:/CAPER/models/difficulty_model_v3/em_irt_metrics_v3.json")

        ml_model: MLDifficultyModel | None = None
        mpath = Path(model_path)
        if mpath.exists():
            try:
                ml_model = MLDifficultyModel.load(mpath)
            except Exception:
                ml_model = None

        ml_model_v3: CalibratedDifficultyModelV3 | None = None
        m3path = Path(model_v3_path)
        if m3path.exists():
            try:
                ml_model_v3 = CalibratedDifficultyModelV3.load(m3path)
            except Exception:
                ml_model_v3 = None

        self.engine_obj, self.session_factory = create_sqlite_session_factory(db_path)
        self.caper = CaperEngine(
            config=self.config,
            library=self.library,
            ml_difficulty_model=ml_model,
        )
        self.brsec = BrsecEngine(
            config=self.config,
            library=self.library,
            ml_difficulty_model=ml_model,
        )
        self.brsec_cal = BhBrsEngine(
            config=self.config,
            library=self.library,
            ml_model_v3=ml_model_v3,
            ablation=BhBrsAblationFlags(enable_lookahead=False),
        )
        self.bhbrs = BhBrsEngine(
            config=self.config,
            library=self.library,
            ml_model_v3=ml_model_v3,
            ablation=BhBrsAblationFlags(enable_lookahead=True),
        )
        self.continuous_dda = ContinuousDDABaseline(
            library=self.library,
            ml_model=ml_model,
            config=self.config,
        )
        self.results_v4_dir = (
            Path("e:/CAPER/experiments/results_v4")
            if self.results_dir == default_res
            else None
        )
        frozen_path = Path("e:/CAPER/experiments/results_v4/algorithm_v4_frozen_config.json")
        frozen_cfg: dict | None = None
        if frozen_path.exists():
            try:
                frozen_cfg = json.loads(frozen_path.read_text(encoding="utf-8"))
            except Exception:
                frozen_cfg = None
        sel_mode = str(frozen_cfg.get("selected_horizon_mode", "std_gated")) if frozen_cfg else "std_gated"
        sel_std = float(frozen_cfg.get("selected_std_threshold", 0.11)) if frozen_cfg else 0.11
        sel_cold = int(frozen_cfg.get("selected_cold_steps_limit", 4)) if frozen_cfg else 4
        heur_sig = float(frozen_cfg.get("ood_heuristic_base_sigma", 0.145)) if frozen_cfg else 0.145

        self.ood_wrapper_v4 = OodCalibrationWrapper.from_observable_csv(
            ml_model_v3,
            self.library,
            self.regions,
            heuristic_base_sigma=heur_sig,
        )
        self.adaptive_bhbrs_v4 = AdaptiveBhBrsEngine(
            config=self.config,
            library=self.library,
            ml_model_v3=ml_model_v3,
            ood_wrapper=self.ood_wrapper_v4,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig(
                horizon_mode=sel_mode,  # type: ignore[arg-type]
                std_threshold=sel_std,
                cold_steps_limit=sel_cold,
            ),
            algorithm_version="caper-bhbrs-v0.4.0",
        )
        ensure_study_schema_indexes(self.engine_obj)
        with self.session_factory() as init_db:
            seed_study_metadata(
                init_db,
                frozen_condition_c={
                    "algorithm_id": "adaptive_bh_brs_v4",
                    "label": "BH-BRS Phase 4 (caper-bhbrs-v0.4.0)",
                    "horizon_mode": sel_mode,
                    "std_threshold": sel_std,
                    "cold_steps_limit": sel_cold,
                    "ood_heuristic_base_sigma": heur_sig,
                },
            )
        self.active_algorithm_version = self.bhbrs.algorithm_version

    def hydrate_brsec_belief(self, profile: PlayerProfile) -> BayesianPlayerBelief:
        """Restore persisted BayesianPlayerBelief from profile JSON into BrsecEngine."""
        if profile.brsec_belief_state is not None:
            belief = BayesianPlayerBelief.from_dict(
                profile.brsec_belief_state,
                config=self.brsec.belief_config,
            )
            self.brsec.set_belief(profile.player_id, belief)
            return belief
        belief = BayesianPlayerBelief(config=self.brsec.belief_config)
        self.brsec.set_belief(profile.player_id, belief)
        return belief

    def persist_brsec_belief(self, profile: PlayerProfile) -> None:
        """Sync BrsecEngine belief summary & raw state back onto PlayerProfile for SQLite."""
        belief = self.brsec.get_or_create_belief(profile.player_id)
        profile.brsec_belief_state = belief.to_dict()
        self.brsec.sync_profile_after_update(profile)

    def hydrate_v3_belief(self, profile: PlayerProfile, engine: BhBrsEngine | None = None) -> BeliefStateV3:
        """Restore persisted v3 K-hypothesis BOCPD belief from profile JSON into BhBrsEngine/BRS-EC-Cal."""
        target = engine or self.bhbrs
        if profile.bhbrs_belief_state is not None:
            belief = BeliefStateV3.from_dict(
                profile.bhbrs_belief_state,
                config=target.belief_config,
            )
        else:
            belief = BeliefStateV3(config=target.belief_config)
        belief.point_skill_override = None
        self.bhbrs.set_belief(profile.player_id, belief)
        self.brsec_cal.set_belief(profile.player_id, belief)
        return belief

    def persist_v3_belief(self, profile: PlayerProfile, engine: BhBrsEngine | None = None) -> None:
        """Sync v3 belief summary & raw state back onto PlayerProfile for SQLite."""
        target = engine or self.bhbrs
        belief = target.get_or_create_belief(profile.player_id)
        profile.bhbrs_belief_state = belief.to_dict()
        target.sync_profile_after_update(profile)

    def get_or_create_player(self, db: Session, player_id: str, create_if_missing: bool = False) -> PlayerProfile:
        row = db.get(PlayerORM, player_id)
        if row is None:
            if not create_if_missing:
                raise HTTPException(status_code=404, detail=f"Player {player_id!r} is not registered.")
            profile = PlayerProfile(player_id=player_id, config=self.config)
            self.save_player(db, profile)
            return profile
        data = json.loads(row.profile_json)
        return PlayerProfile.from_dict(data, config=self.config)

    def save_player(self, db: Session, profile: PlayerProfile) -> None:
        now = datetime.now(timezone.utc)
        payload = json.dumps(profile.to_dict())
        row = db.get(PlayerORM, profile.player_id)
        if row is None:
            row = PlayerORM(
                player_id=profile.player_id,
                profile_json=payload,
                total_encounters=profile.stats.total_encounters,
                completed_encounters=profile.stats.completed_encounters,
                failed_encounters=profile.stats.failed_encounters,
                abandoned_encounters=profile.stats.abandoned_encounters,
                created_at=now,
                updated_at=now,
            )
            db.add(row)
        else:
            row.profile_json = payload
            row.total_encounters = profile.stats.total_encounters
            row.completed_encounters = profile.stats.completed_encounters
            row.failed_encounters = profile.stats.failed_encounters
            row.abandoned_encounters = profile.stats.abandoned_encounters
            row.updated_at = now
        db.commit()

    def load_player_history(self, db: Session, player_id: str) -> list[EncounterHistoryEntry]:
        stmt = (
            select(EncounterORM)
            .where(EncounterORM.player_id == player_id)
            .order_by(EncounterORM.created_at.asc())
        )
        rows = db.scalars(stmt).all()
        entries: list[EncounterHistoryEntry] = []
        for r in rows:
            entries.append(
                EncounterHistoryEntry(
                    encounter_id=r.encounter_id,
                    region_id=r.region_id,
                    composition=json.loads(r.composition_json),
                    timestamp=r.created_at.isoformat(),
                    predicted_difficulty=r.predicted_difficulty,
                    completed=r.completed,
                    player_survived=r.player_survived,
                    algorithm_version=r.algorithm_version,
                )
            )
        return entries

    @staticmethod
    def profile_to_response(profile: PlayerProfile) -> PlayerProfileResponse:
        cap = profile.capability
        beh = profile.behaviour
        skill_std = None
        ci_low = None
        ci_high = None
        last_sk_shift = None
        last_st_shift = None
        grid_pts: list[dict[str, float]] = []

        if profile.bhbrs_belief_state is not None:
            b3 = BeliefStateV3.from_dict(profile.bhbrs_belief_state)
            skill_std = round(b3.skill_std, 4)
            ci_low, ci_high = b3.credible_interval(alpha=0.05)
            last_sk_shift = round(b3.last_skill_shift_prob, 4)
            last_st_shift = round(b3.last_style_shift_prob, 4)
            grid_pts = [
                {"skill": round(float(g), 3), "prob": round(float(p), 5)}
                for g, p in zip(b3.grid_c, b3.p_skill)
            ]
        elif profile.brsec_belief_state is not None:
            b2 = BayesianPlayerBelief.from_dict(profile.brsec_belief_state)
            skill_std = round(b2.skill_std, 4)
            ci_low, ci_high = b2.credible_interval(alpha=0.05)
            last_sk_shift = round(b2.last_skill_shift_prob, 4)
            last_st_shift = round(b2.last_style_shift_prob, 4)
            grid_pts = [
                {"skill": round(float(g), 3), "prob": round(float(p), 5)}
                for g, p in zip(b2.grid_c, b2.p_skill)
            ]

        return PlayerProfileResponse(
            player_id=profile.player_id,
            total_encounters=profile.stats.total_encounters,
            completed_encounters=profile.stats.completed_encounters,
            failed_encounters=profile.stats.failed_encounters,
            abandoned_encounters=profile.stats.abandoned_encounters,
            completion_rate=profile.stats.completion_rate,
            capability=CapabilitySnapshot(**cap.as_dict()),
            capability_confidence=list(profile.capability_confidence),
            behaviour=BehaviourSnapshot(**beh.as_dict()),
            behaviour_confidence=list(profile.behaviour_confidence),
            overall_confidence=profile.overall_confidence,
            capability_history=profile.capability_model.history,
            behaviour_history=profile.behaviour_model.history,
            updated_at=profile.updated_at,
            skill_std=skill_std,
            skill_ci_low=ci_low,
            skill_ci_high=ci_high,
            last_skill_shift_prob=last_sk_shift,
            last_style_shift_prob=last_st_shift,
            skill_posterior_grid=grid_pts,
        )

    @staticmethod
    def encounter_orm_to_history_item(row: EncounterORM) -> EncounterHistoryItem:
        ranked_raw = json.loads(row.ranked_candidates_json)
        rejected_raw = json.loads(row.rejected_candidates_json)
        diag = {}
        if getattr(row, "diagnostics_json", None):
            try:
                diag = json.loads(row.diagnostics_json or "{}")
            except Exception:
                diag = {}
        return EncounterHistoryItem(
            encounter_id=row.encounter_id,
            player_id=row.player_id,
            region_id=row.region_id,
            spawn_zone_id=row.spawn_zone_id,
            composition=json.loads(row.composition_json),
            composition_signature=row.composition_signature,
            total_enemies=row.total_enemies,
            predicted_difficulty=row.predicted_difficulty,
            baseline_difficulty=row.baseline_difficulty,
            target_difficulty=row.target_difficulty,
            difficulty_suitability=row.difficulty_suitability,
            behavioural_suitability=row.behavioural_suitability,
            novelty_score=row.novelty_score,
            context_score=row.context_score,
            total_score=row.total_score,
            weights_used=json.loads(row.weights_json),
            confidence_summary=json.loads(row.confidence_json),
            selection_explanation=row.selection_explanation,
            ranked_candidates=[CandidateCandidateSummary(**c) for c in ranked_raw],
            rejected_candidates=[RejectedCandidateSummary(**r) for r in rejected_raw],
            generation_latency_ms=row.generation_latency_ms,
            algorithm_version=row.algorithm_version,
            completed=row.completed,
            player_survived=row.player_survived,
            created_at=row.created_at.isoformat(),
            completed_at=row.completed_at.isoformat() if row.completed_at else None,
            tail_risk=float(diag.get("tail_risk", 0.0)),
            safe_pool_size=int(diag.get("safe_pool_size", 0)),
            rejected_unsafe_count=int(diag.get("rejected_unsafe_count", 0)),
            safety_fallback_triggered=bool(diag.get("safety_fallback_triggered", False)),
            lookahead_voi=float(diag.get("lookahead_voi", 0.0)),
            skill_shift_prob=float(diag.get("skill_shift_prob", 0.0)),
            style_shift_prob=float(diag.get("style_shift_prob", 0.0)),
            client_rtt_ms=diag.get("client_rtt_ms"),
            study_session_id=diag.get("study_session_id"),
            condition_label=diag.get("condition_label"),
        )
