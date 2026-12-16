"""Unit tests for Phase 3 simulation environment and ML difficulty/clustering models."""

from __future__ import annotations

from algorithm.caper import CaperEngine
from simulation.simulator import EncounterSimulator


def test_simulator_reproducible_across_standard_cohort() -> None:
    sim = EncounterSimulator()
    logs_a = sim.simulate_cohort(n_encounters_per_agent=6, base_seed=123)
    logs_b = sim.simulate_cohort(n_encounters_per_agent=6, base_seed=123)

    assert len(logs_a) == 36  # 6 standard agents * 6 encounters
    assert [l.composition_signature for l in logs_a] == [l.composition_signature for l in logs_b]
    assert [l.actual_difficulty for l in logs_a] == [l.actual_difficulty for l in logs_b]

    df = sim.logs_to_dataframe(logs_a)
    assert len(df) == 36
    assert df["actual_difficulty"].between(0.0, 1.0).all()
    assert df["satisfaction_proxy"].between(0.0, 1.0).all()
