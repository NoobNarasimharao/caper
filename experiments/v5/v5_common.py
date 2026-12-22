"""Shared Phase 5 utilities: fair adapters, Thompson Sampling bandit baseline, extended metrics, and paired stats."""
from __future__ import annotations

import math
import random
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

import numpy as np
import pandas as pd
from scipy.stats import wilcoxon

from algorithm.generation.candidate_generator import CandidatePool
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.difficulty_estimator import DifficultyPrediction
from algorithm.generation.novelty import NoveltyEvaluator
from algorithm.config import CaperConfig
from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.world_model.context import EncounterHistoryEntry, WorldContext
from algorithm.player_model.capability import CapabilityVector
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import extract_observed_difficulty
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3, build_v3_difficulty_features
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from experiments.baselines.generators import ContinuousDDABaseline
from experiments.v3.baselines_v3 import WarmDLinUCBBaseline
from models.difficulty_model_v3.train_difficulty_v3 import OfflineEncounterObs
from simulation.encounter_runner import EncounterRunner, SimulatedOutcome
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import SyntheticPlayerAgent
from simulation.simulator import EncounterStepLog


class V3DifficultyEstimatorAdapter:
    """Adapter exposing CalibratedDifficultyModelV3 via DifficultyEstimator.predict_many interface."""

    def __init__(self, library: ArchetypeLibrary, ml_v3: CalibratedDifficultyModelV3) -> None:
        self.library = library
        self.ml_v3 = ml_v3
        self.suitability_sigma = 0.18

    def baseline_difficulty(self, composition: EncounterComposition, context: WorldContext) -> float:
        raw = composition.base_difficulty_sum(self.library)
        denom = max(context.region.max_enemies * 0.40, 1.0)
        return max(0.0, min(1.0, raw / denom))

    def target_difficulty(self, capability: CapabilityVector, context: WorldContext) -> float:
        desired = 0.22 + 0.63 * capability.combat_effectiveness
        return max(context.region.min_difficulty, min(context.region.max_difficulty, desired))

    def suitability(self, predicted_difficulty: float, target_difficulty: float) -> float:
        diff = predicted_difficulty - target_difficulty
        return math.exp(-(diff * diff) / (2.0 * self.suitability_sigma * self.suitability_sigma))

    def predict(
        self,
        composition: EncounterComposition,
        capability: CapabilityVector,
        context: WorldContext,
    ) -> DifficultyPrediction:
        return self.predict_many([composition], capability, context)[0]

    def predict_many(
        self,
        compositions: Sequence[EncounterComposition],
        capability: CapabilityVector,
        context: WorldContext,
    ) -> list[DifficultyPrediction]:
        if not compositions:
            return []
        X = np.asarray(
            [
                build_v3_difficulty_features(
                    composition=c,
                    library=self.library,
                    skill_estimate=capability.combat_effectiveness,
                    beh_aggressive=0.5,
                    beh_defensive=0.5,
                    beh_resource=0.5,
                    context=context,
                    archetype_order=self.ml_v3.archetype_order,
                )
                for c in compositions
            ],
            dtype=np.float32,
        )
        mu, _, tot_std = self.ml_v3.predict_batch_calibrated(X)
        out: list[DifficultyPrediction] = []
        for comp, m, s in zip(compositions, mu, tot_std):
            out.append(
                DifficultyPrediction(
                    predicted_difficulty=float(m),
                    uncertainty_std=float(s),
                    baseline_difficulty=self.baseline_difficulty(comp, context),
                    model_type="em_irt_conformal_v3_fair",
                )
            )
        return out


class V3MatchedContinuousDDABaseline(ContinuousDDABaseline):
    """Continuous DDA matched on forward model: uses exact same non-oracle EM-IRT model as CAPER v3/v4."""

    def __init__(self, library: ArchetypeLibrary, ml_v3: CalibratedDifficultyModelV3) -> None:
        super().__init__(library=library, ml_model=None)
        self.algorithm_version = "continuous-dda-em-irt-matched"
        self.difficulty_estimator = V3DifficultyEstimatorAdapter(library, ml_v3)


class WarmThompsonSamplingBanditBaseline(WarmDLinUCBBaseline):
    """Non-oracle Bayesian linear contextual Thompson Sampling warm-started on observable cohort."""

    def __init__(
        self,
        library: ArchetypeLibrary | None = None,
        offline_obs: Sequence[OfflineEncounterObs] | None = None,
        ts_scale: float = 0.25,
        ridge_lambda: float = 2.0,
        discount: float = 0.90,
        reset_residual_threshold: float = 0.24,
    ) -> None:
        super().__init__(
            library=library,
            offline_obs=list(offline_obs) if offline_obs is not None else None,
            ucb_alpha=ts_scale,
            ridge_lambda=ridge_lambda,
            discount=discount,
            reset_residual_threshold=reset_residual_threshold,
        )
        self.algorithm_version = "warm-thompson-sampling-bandit"
        self.ts_scale = ts_scale

    def generate_encounter(
        self,
        player_profile: PlayerProfile,
        world_context: WorldContext,
        seed: int | None = None,
        encounter_id: str | None = None,
    ):
        start_ns = time.perf_counter_ns()
        pool = self.candidate_generator.generate(world_context, seed=seed)
        A, b = self._ensure_player(player_profile.player_id)
        A_inv = np.linalg.inv(A)
        theta_hat = A_inv @ b
        np_rng = np.random.default_rng(seed if seed is not None else 42)
        cov = (self.ts_scale ** 2) * 0.5 * (A_inv + A_inv.T)
        theta_sample = np_rng.multivariate_normal(mean=theta_hat, cov=cov)

        target_d = self.difficulty_estimator.target_difficulty(player_profile.capability, world_context)
        X = np.vstack([self._feat(c, player_profile, world_context) for c in pool.valid])
        mu = np.clip(X @ theta_hat, 0.0, 1.0)
        ts_pred = np.clip(X @ theta_sample, 0.0, 1.0)
        scores = np.exp(-((ts_pred - target_d) ** 2) / (2.0 * 0.18 * 0.18))
        best_idx = int(np.argmax(scores))
        chosen = pool.valid[best_idx]

        enc = self._package_result(
            comp=chosen,
            player_profile=player_profile,
            world_context=world_context,
            start_ns=start_ns,
            encounter_id=encounter_id,
            explanation=f"Warm Thompson Sampling selected [{chosen.signature}] pred={mu[best_idx]:.2f}.",
            target_diff_override=target_d,
            predicted_diff_override=float(mu[best_idx]),
        )
        self._last_feat[enc.encounter_id] = X[best_idx]
        self._last_pred[enc.encounter_id] = float(mu[best_idx])
        return enc


def simulate_cohort_with_extra(
    env: SimulationEnvironment,
    outcome_model: ProbabilisticOutcomeModel,
    generator: object,
    agents: Sequence[SyntheticPlayerAgent],
    n_encounters_per_agent: int = 30,
    base_seed: int = 2000,
    dwell_steps: int = 6,
    missing_obs_prob: float = 0.0,
) -> tuple[list[EncounterStepLog], list[int]]:
    """Run cohort simulation and also capture per-step lookahead_horizon_used (and optional missing obs dropout)."""
    runner = EncounterRunner(generator=generator, outcome_model=outcome_model)
    logs: list[EncounterStepLog] = []
    horizons: list[int] = []
    for agent_idx, agent in enumerate(agents):
        agent.step_count = 0
        profile = PlayerProfile(player_id=agent.agent_id, config=CaperConfig())
        if hasattr(generator, "reset_player"):
            generator.reset_player(agent.agent_id)
        history = []
        region_seq = env.sample_region_sequence(
            n_steps=n_encounters_per_agent,
            seed=base_seed + agent_idx * 97,
            dwell_steps=dwell_steps,
        )
        drop_rng = random.Random(base_seed + agent_idx * 131 + 7)
        for step_idx, region_id in enumerate(region_seq):
            ctx = env.create_context(region_id=region_id, history=history)
            step_seed = base_seed + agent_idx * 1000 + step_idx
            if missing_obs_prob > 0.0:
                gen = generator.generate_encounter(
                    player_profile=profile,
                    world_context=ctx,
                    seed=step_seed,
                    encounter_id=f"{agent.agent_id}_s{step_idx:03d}",
                )
                outcome = outcome_model.simulate(
                    encounter_id=gen.encounter_id,
                    composition=gen.composition,
                    agent=agent,
                    context=ctx,
                    seed=step_seed + 10_000,
                    predicted_difficulty_hint=gen.predicted_difficulty,
                )
                # Drop telemetry update with probability missing_obs_prob (generator must act without updating belief)
                is_missing = drop_rng.random() < missing_obs_prob
                if not is_missing:
                    if hasattr(generator, "observe_outcome"):
                        generator.observe_outcome(gen, outcome, profile, ctx)
                    if hasattr(generator, "sync_profile_after_update"):
                        generator.sync_profile_after_update(profile)
                    else:
                        profile.update(outcome.telemetry)
                from algorithm.world_model.context import EncounterHistoryEntry

                ctx.record_encounter(
                    EncounterHistoryEntry(
                        encounter_id=gen.encounter_id,
                        region_id=gen.region_id,
                        composition=dict(gen.composition.counts),
                        predicted_difficulty=gen.predicted_difficulty,
                        completed=outcome.telemetry.completed,
                        player_survived=outcome.telemetry.player_survived,
                        algorithm_version=gen.algorithm_version,
                    )
                )
                history = ctx.history
                skill_std = float(getattr(gen, "skill_uncertainty_std", 0.15))
                ci_low = float(getattr(gen, "skill_ci_low", max(0.0, profile.capability.combat_effectiveness - 1.96 * skill_std)))
                ci_high = float(getattr(gen, "skill_ci_high", min(1.0, profile.capability.combat_effectiveness + 1.96 * skill_std)))
                true_cap = agent.current_params.true_capability
                true_beh = agent.current_params.true_behaviour
                agent.advance_step()
                log = EncounterStepLog(
                    step_index=step_idx,
                    agent_id=agent.agent_id,
                    agent_label=agent.archetype_label,
                    region_id=gen.region_id,
                    encounter_id=gen.encounter_id,
                    composition_signature=gen.composition.signature,
                    composition_counts=dict(gen.composition.counts),
                    total_enemies=gen.composition.total_enemies,
                    predicted_difficulty=gen.predicted_difficulty,
                    actual_difficulty=outcome.actual_experienced_difficulty,
                    target_difficulty=gen.target_difficulty,
                    true_ideal_difficulty=outcome.true_ideal_difficulty,
                    global_ideal_difficulty=outcome.global_ideal_difficulty,
                    difficulty_suitability=gen.difficulty_suitability,
                    behavioural_suitability=gen.behavioural_suitability,
                    novelty_score=gen.novelty_score,
                    context_score=gen.context_score,
                    completed=outcome.telemetry.completed,
                    player_survived=outcome.telemetry.player_survived,
                    combat_duration_sec=outcome.telemetry.combat_duration_sec,
                    damage_dealt=outcome.telemetry.damage_dealt,
                    damage_received=outcome.telemetry.damage_received,
                    resources_consumed=outcome.telemetry.resources_consumed,
                    satisfaction_proxy=outcome.synthetic_satisfaction_proxy,
                    tactical_engagement_proxy=outcome.tactical_engagement_proxy,
                    estimated_capability=profile.capability.as_tuple(),
                    true_capability=true_cap,
                    estimated_behaviour=profile.behaviour.as_tuple(),
                    true_behaviour=true_beh,
                    capability_confidence_mean=profile.capability_model.mean_confidence,
                    behaviour_confidence_mean=profile.behaviour_model.mean_confidence,
                    skill_std=skill_std,
                    skill_ci_low=ci_low,
                    skill_ci_high=ci_high,
                    tail_risk=float(getattr(gen, "tail_risk", 0.0)),
                    generation_latency_ms=gen.generation_latency_ms,
                    algorithm_version=gen.algorithm_version,
                    safe_pool_size=int(getattr(gen, "safe_pool_size", 0)),
                    rejected_unsafe_count=int(getattr(gen, "rejected_unsafe_count", 0)),
                    safety_fallback_triggered=bool(getattr(gen, "safety_fallback_triggered", False)),
                    lookahead_voi=float(getattr(gen, "lookahead_voi", 0.0)),
                    skill_shift_prob=float(getattr(gen, "skill_shift_prob", 0.0)),
                    style_shift_prob=float(getattr(gen, "style_shift_prob", 0.0)),
                )
            else:
                gen, _, log = runner.run_step(
                    step_index=step_idx,
                    agent=agent,
                    profile=profile,
                    context=ctx,
                    seed=step_seed,
                )
                history = ctx.history
            logs.append(log)
            horizons.append(int(getattr(gen, "lookahead_horizon_used", 1)))
    return logs, horizons


def extended_seed_metrics(
    logs: Sequence[EncounterStepLog],
    df: pd.DataFrame,
    horizons: Sequence[int],
    archetype_order: list[str],
    constraint_engine: CompositionConstraintEngine,
    env: SimulationEnvironment,
) -> dict[str, float]:
    """Aggregate per-seed metrics separating cold-start, steady-state, overload, fallback, and horizon rate."""
    violations = 0
    for log in logs:
        ctx = env.create_context(log.region_id)
        if not constraint_engine.validate(EncounterComposition(log.composition_counts), ctx).is_valid:
            violations += 1

    # Diversity helpers
    r1 = float(np.mean([1.0 if logs[i].composition_signature == logs[i - 1].composition_signature and logs[i].agent_id == logs[i - 1].agent_id else 0.0 for i in range(1, len(logs))]))
    r2_flags = []
    for i in range(1, len(logs)):
        if logs[i].agent_id == logs[i - 1].agent_id:
            prev1 = logs[i - 1].composition_signature
            prev2 = logs[i - 2].composition_signature if i >= 2 and logs[i - 2].agent_id == logs[i].agent_id else None
            r2_flags.append(1.0 if logs[i].composition_signature in (prev1, prev2) else 0.0)
    r2 = float(np.mean(r2_flags)) if r2_flags else 0.0

    # Consecutive cosine similarity
    cos_vals = []
    for i in range(1, len(logs)):
        if logs[i].agent_id != logs[i - 1].agent_id:
            continue
        v1 = np.array([logs[i - 1].composition_counts.get(a, 0) for a in archetype_order], dtype=np.float64)
        v2 = np.array([logs[i].composition_counts.get(a, 0) for a in archetype_order], dtype=np.float64)
        n1, n2 = np.linalg.norm(v1), np.linalg.norm(v2)
        if n1 > 0 and n2 > 0:
            cos_vals.append(float(np.dot(v1, v2) / (n1 * n2)))
    consec_sim = float(np.mean(cos_vals)) if cos_vals else 0.0

    # Shannon entropy over archetype counts
    counts = np.zeros(len(archetype_order), dtype=np.float64)
    idx_map = {a: i for i, a in enumerate(archetype_order)}
    for log in logs:
        for a, c in log.composition_counts.items():
            if a in idx_map:
                counts[idx_map[a]] += float(c)
    tot_c = float(np.sum(counts))
    entropy = 0.0
    if tot_c > 0:
        p = counts[counts > 0] / tot_c
        entropy = float(-np.sum(p * np.log2(p)))

    df = df.copy()
    df["horizon_used"] = list(horizons)
    cold_df = df[df["step_index"] < 4]
    steady_df = df[df["step_index"] >= 4]
    fb_mask = df["safety_fallback_triggered"] == 1
    non_fb_mask = ~fb_mask

    fb_overload = float(df.loc[fb_mask, "overload_violation"].mean()) if bool(fb_mask.any()) else 0.0
    non_fb_overload = float(df.loc[non_fb_mask, "overload_violation"].mean()) if bool(non_fb_mask.any()) else 0.0
    non_fb_mismatch = float(df.loc[non_fb_mask, "difficulty_mismatch"].mean()) if bool(non_fb_mask.any()) else float(df["difficulty_mismatch"].mean())

    return {
        "n_steps": float(len(df)),
        "unique_per_player": float(df.groupby("agent_id")["composition_signature"].nunique().mean()),
        "consec_sim": consec_sim,
        "repeat_1": r1,
        "repeat_2": r2,
        "entropy": entropy,
        "diff_error": float(df["difficulty_error"].mean()),
        "diff_mismatch": float(df["difficulty_mismatch"].mean()),
        "cold_mismatch": float(cold_df["difficulty_mismatch"].mean()) if len(cold_df) > 0 else float(df["difficulty_mismatch"].mean()),
        "steady_mismatch": float(steady_df["difficulty_mismatch"].mean()) if len(steady_df) > 0 else float(df["difficulty_mismatch"].mean()),
        "non_fb_mismatch": non_fb_mismatch,
        "flow_hit": float(df["flow_hit"].mean()),
        "catastrophic": float(df["catastrophic_mismatch"].mean()),
        "overload_violation": float(df["overload_violation"].mean()),
        "pred_overload_mean": float(df["tail_risk"].mean()),
        "fallback_rate": float(df["safety_fallback_triggered"].mean()),
        "fb_overload_rate": fb_overload,
        "non_fb_overload_rate": non_fb_overload,
        "safe_pool_mean": float(df["safe_pool_size"].mean()),
        "h2_rate": float(np.mean(np.asarray(horizons) == 2)),
        "skill_mae": float(df["skill_mae"].mean()),
        "beh_mae": float(df["behaviour_mae"].mean()),
        "skill_std": float(df["skill_std"].mean()),
        "ci95_cov": float(df["ci95_covered"].mean()),
        "ci95_width": float(np.mean(df["skill_ci_high"] - df["skill_ci_low"])),
        "qb": float(df["behavioural_suitability"].mean()),
        "qc": float(df["context_score"].mean()),
        "completion": float(df["completed"].mean()),
        "sat_proxy": float(df["satisfaction_proxy"].mean()),
        "tact_proxy": float(df["tactical_engagement_proxy"].mean()),
        "lookahead_voi": float(df["lookahead_voi"].mean()),
        "violations": float(violations),
        "latency_ms": float(df["generation_latency_ms"].mean()),
    }


def hedges_g_paired(x: Sequence[float], y: Sequence[float]) -> float:
    """Paired-differences Hedges' g (standardized mean difference of d_i = x_i - y_i with J correction)."""
    d = np.asarray(x, dtype=np.float64) - np.asarray(y, dtype=np.float64)
    n = len(d)
    if n < 2:
        return 0.0
    sd = float(np.std(d, ddof=1))
    if sd < 1e-12:
        return 0.0
    g_raw = float(np.mean(d)) / sd
    j = 1.0 - (3.0 / max(4 * n - 9, 1))
    return round(g_raw * j, 4)


def bootstrap_diff_ci95(x: Sequence[float], y: Sequence[float], seed: int = 42) -> list[float]:
    """Paired bootstrap 95% CI on mean(x - y)."""
    d = np.asarray(x, dtype=np.float64) - np.asarray(y, dtype=np.float64)
    if len(d) < 2:
        m = float(np.mean(d))
        return [round(m, 5), round(m, 5)]
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(d), size=(3000, len(d)))
    means = np.mean(d[idx], axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    return [round(float(lo), 5), round(float(hi), 5)]
