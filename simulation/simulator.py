"""Large-scale reproducible simulation orchestrator."""

from __future__ import annotations

from typing import Sequence

import pandas as pd

from algorithm.caper import CaperEngine
from algorithm.config import CaperConfig
from algorithm.player_model.profile import PlayerProfile
from algorithm.world_model.context import EncounterHistoryEntry
from simulation.encounter_runner import EncounterGeneratorProtocol, EncounterRunner, EncounterStepLog
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import SyntheticPlayerAgent, build_standard_player_cohort


class EncounterSimulator:
    """Runs multi-player, multi-region encounter simulations reproducibly."""

    def __init__(
        self,
        env: SimulationEnvironment | None = None,
        config: CaperConfig | None = None,
        outcome_model: ProbabilisticOutcomeModel | None = None,
    ) -> None:
        self.env = env or SimulationEnvironment()
        self.config = config or CaperConfig()
        self.outcome_model = outcome_model or ProbabilisticOutcomeModel(self.env.library)

    def simulate_cohort(
        self,
        generator: EncounterGeneratorProtocol | None = None,
        agents: Sequence[SyntheticPlayerAgent] | None = None,
        n_encounters_per_agent: int = 24,
        base_seed: int = 42,
        dwell_steps: int = 6,
    ) -> list[EncounterStepLog]:
        gen: EncounterGeneratorProtocol = generator or CaperEngine(
            config=self.config,
            library=self.env.library,
        )
        cohort = list(agents) if agents is not None else build_standard_player_cohort()
        runner = EncounterRunner(generator=gen, outcome_model=self.outcome_model)

        all_logs: list[EncounterStepLog] = []
        for agent_idx, agent in enumerate(cohort):
            # Reset step count and generator per-player state if supported.
            agent.step_count = 0
            profile = PlayerProfile(player_id=agent.agent_id, config=self.config)
            if hasattr(gen, "reset_player"):
                gen.reset_player(agent.agent_id)
            history: list[EncounterHistoryEntry] = []
            region_seq = self.env.sample_region_sequence(
                n_steps=n_encounters_per_agent,
                seed=base_seed + agent_idx * 97,
                dwell_steps=dwell_steps,
            )

            for step_idx, region_id in enumerate(region_seq):
                ctx = self.env.create_context(region_id=region_id, history=history)
                step_seed = base_seed + agent_idx * 1000 + step_idx
                _, _, log = runner.run_step(
                    step_index=step_idx,
                    agent=agent,
                    profile=profile,
                    context=ctx,
                    seed=step_seed,
                )
                history = ctx.history
                all_logs.append(log)

        return all_logs

    @staticmethod
    def logs_to_dataframe(logs: Sequence[EncounterStepLog]) -> pd.DataFrame:
        rows = []
        for log in logs:
            skill_err = abs(log.estimated_capability[0] - log.true_capability[0])
            cap_mae = sum(abs(e - t) for e, t in zip(log.estimated_capability, log.true_capability)) / 4.0
            beh_mae = sum(abs(e - t) for e, t in zip(log.estimated_behaviour, log.true_behaviour)) / 5.0
            true_mismatch = abs(log.actual_difficulty - log.true_ideal_difficulty)
            global_mismatch = abs(log.actual_difficulty - log.global_ideal_difficulty)
            internal_mismatch = abs(log.actual_difficulty - log.target_difficulty)
            ci_covered = int(log.skill_ci_low <= log.true_capability[0] <= log.skill_ci_high)
            rows.append(
                {
                    "step_index": log.step_index,
                    "agent_id": log.agent_id,
                    "agent_label": log.agent_label,
                    "region_id": log.region_id,
                    "encounter_id": log.encounter_id,
                    "composition_signature": log.composition_signature,
                    "total_enemies": log.total_enemies,
                    "predicted_difficulty": log.predicted_difficulty,
                    "actual_difficulty": log.actual_difficulty,
                    "difficulty_error": abs(log.predicted_difficulty - log.actual_difficulty),
                    "target_difficulty": log.target_difficulty,
                    "true_ideal_difficulty": log.true_ideal_difficulty,
                    "global_ideal_difficulty": log.global_ideal_difficulty,
                    "difficulty_mismatch": true_mismatch,
                    "global_difficulty_mismatch": global_mismatch,
                    "internal_target_mismatch": internal_mismatch,
                    "flow_hit": int(true_mismatch <= 0.15),
                    "catastrophic_mismatch": int(true_mismatch > 0.25),
                    "difficulty_suitability": log.difficulty_suitability,
                    "behavioural_suitability": log.behavioural_suitability,
                    "novelty_score": log.novelty_score,
                    "context_score": log.context_score,
                    "completed": int(log.completed),
                    "player_survived": int(log.player_survived),
                    "combat_duration_sec": log.combat_duration_sec,
                    "damage_dealt": log.damage_dealt,
                    "damage_received": log.damage_received,
                    "resources_consumed": log.resources_consumed,
                    "satisfaction_proxy": log.satisfaction_proxy,
                    "tactical_engagement_proxy": log.tactical_engagement_proxy,
                    "skill_mae": skill_err,
                    "capability_mae": cap_mae,
                    "behaviour_mae": beh_mae,
                    "capability_confidence": log.capability_confidence_mean,
                    "behaviour_confidence": log.behaviour_confidence_mean,
                    "skill_std": log.skill_std,
                    "ci95_covered": ci_covered,
                    "skill_ci_low": log.skill_ci_low,
                    "skill_ci_high": log.skill_ci_high,
                    "tail_risk": log.tail_risk,
                    "safe_pool_size": log.safe_pool_size,
                    "rejected_unsafe_count": log.rejected_unsafe_count,
                    "safety_fallback_triggered": int(log.safety_fallback_triggered),
                    "overload_violation": int(log.actual_difficulty > log.true_ideal_difficulty + 0.25),
                    "lookahead_voi": log.lookahead_voi,
                    "skill_shift_prob": log.skill_shift_prob,
                    "style_shift_prob": log.style_shift_prob,
                    "generation_latency_ms": log.generation_latency_ms,
                    "algorithm_version": log.algorithm_version,
                }
            )
        return pd.DataFrame(rows)
