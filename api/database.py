"""SQLAlchemy ORM models and SQLite session management for CAPER."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Generator

from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text, create_engine, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    """Declarative SQLAlchemy base class."""


class PlayerORM(Base):
    """Persisted player capability, behavioural, and confidence state."""

    __tablename__ = "players"

    player_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    profile_json: Mapped[str] = mapped_column(Text, nullable=False)
    total_encounters: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completed_encounters: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    failed_encounters: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    abandoned_encounters: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class EncounterORM(Base):
    """Persisted generated encounters, explainability traces, and outcomes."""

    __tablename__ = "encounters"

    encounter_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    player_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    region_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    spawn_zone_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    composition_json: Mapped[str] = mapped_column(Text, nullable=False)
    composition_signature: Mapped[str] = mapped_column(String(128), nullable=False)
    total_enemies: Mapped[int] = mapped_column(Integer, nullable=False)

    predicted_difficulty: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_difficulty: Mapped[float] = mapped_column(Float, nullable=False)
    target_difficulty: Mapped[float] = mapped_column(Float, nullable=False)
    difficulty_uncertainty: Mapped[float] = mapped_column(Float, nullable=False)
    difficulty_suitability: Mapped[float] = mapped_column(Float, nullable=False)
    behavioural_suitability: Mapped[float] = mapped_column(Float, nullable=False)
    novelty_score: Mapped[float] = mapped_column(Float, nullable=False)
    context_score: Mapped[float] = mapped_column(Float, nullable=False)
    total_score: Mapped[float] = mapped_column(Float, nullable=False)

    weights_json: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_json: Mapped[str] = mapped_column(Text, nullable=False)
    selection_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    ranked_candidates_json: Mapped[str] = mapped_column(Text, nullable=False)
    rejected_candidates_json: Mapped[str] = mapped_column(Text, nullable=False)
    generation_latency_ms: Mapped[float] = mapped_column(Float, nullable=False)
    algorithm_version: Mapped[str] = mapped_column(String(64), nullable=False)
    diagnostics_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    completed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    player_survived: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    telemetry_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PlaytestRatingORM(Base):
    """Persisted post-block human playtest ratings and matched objective session summaries."""

    __tablename__ = "playtest_ratings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    participant_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    session_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    condition_label: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    algorithm_version: Mapped[str] = mapped_column(String(64), nullable=False)
    block_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    perceived_challenge_fit: Mapped[int] = mapped_column(Integer, nullable=False)
    perceived_flow: Mapped[int] = mapped_column(Integer, nullable=False)
    perceived_variety: Mapped[int] = mapped_column(Integer, nullable=False)
    perceived_fairness: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)

    encounter_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completion_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    server_latency_mean_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    client_rtt_mean_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    fallback_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


def create_sqlite_session_factory(db_path: Path | str = "caper.db") -> tuple[object, sessionmaker[Session]]:
    """Initialize SQLite engine, create tables, and return (engine, SessionLocal)."""
    path_str = str(db_path)
    if path_str != ":memory:":
        Path(path_str).parent.mkdir(parents=True, exist_ok=True)
    url = "sqlite:///:memory:" if path_str == ":memory:" else f"sqlite:///{path_str}"
    connect_args = {"check_same_thread": False}
    engine = create_engine(url, connect_args=connect_args, future=True)
    Base.metadata.create_all(bind=engine)
    # Safe additive migration for pre-existing caper.db encounters table
    with engine.connect() as conn:
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(encounters)")).fetchall()}
        if "diagnostics_json" not in cols:
            conn.execute(text("ALTER TABLE encounters ADD COLUMN diagnostics_json TEXT"))
            conn.commit()
    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    return engine, session_factory


def get_db_session(session_factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    db = session_factory()
    try:
        yield db
    finally:
        db.close()
