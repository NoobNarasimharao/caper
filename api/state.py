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
from algorithm.world_model.context import EncounterHistoryEntry
from algorithm.world_model.region import RegionRegistry, build_default_region_registry
from api.database import EncounterORM, PlayerORM, create_sqlite_session_factory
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
    ) -> None:
        self.config = CaperConfig()
        self.library: ArchetypeLibrary = build_default_archetype_library()
        self.regions: RegionRegistry = build_default_region_registry()
        self.results_dir = Path(results_dir)

        ml_model: MLDifficultyModel | None = None
        mpath = Path(model_path)
        if mpath.exists():
            try:
                ml_model = MLDifficultyModel.load(mpath)
            except Exception:
                ml_model = None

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
        self.active_algorithm_version = self.brsec.algorithm_version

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
        )

    @staticmethod
    def encounter_orm_to_history_item(row: EncounterORM) -> EncounterHistoryItem:
        ranked_raw = json.loads(row.ranked_candidates_json)
        rejected_raw = json.loads(row.rejected_candidates_json)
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
        )
