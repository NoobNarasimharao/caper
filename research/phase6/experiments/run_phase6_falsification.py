"""Phase 6 Stage E: Preregistered 12-scenario falsification suite (Seeds 3000..3029).

Strictly follows research/phase6/preregistration/10_FROZEN_EXPERIMENTAL_PROTOCOL.md.
Uses ProcessPoolExecutor with configurable --workers and saves exact unrounded statistics.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import wilcoxon

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.config import CaperConfig
from algorithm.generation.composition import EncounterComposition
from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.generation.difficulty_estimator import build_difficulty_features
from algorithm.player_model.capability import CapabilityVector
from algorithm.player_model.profile import PlayerProfile
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.world_model.context import EncounterHistoryEntry
from experiments.baselines.generators import ContinuousDDABaseline
from experiments.v3.baselines_v3 import WarmDLinUCBBaseline, load_observable_training_subset
from experiments.v4.tune_stage3_to_5 import _make_expanded_6arch_env, _unseen_cohort
from experiments.v5.run_v5_ablations_and_generalization import GradualDriftPlayerAgent, MultiJumpPlayerAgent
from experiments.v5.v5_common import (
    V3MatchedContinuousDDABaseline,
    bootstrap_diff_ci95,
    extended_seed_metrics,
    hedges_g_paired,
)
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent, build_extended_player_cohort
from simulation.simulator import EncounterSimulator, EncounterStepLog

_ST: dict[str, object] = {}


class _OverconfidentOodWrapper(OodCalibrationWrapper):
    """Shrinks predicted total sigma by 0.5x to test calibration mismatch sensitivity."""

    def predict_region_tables(self, *args, **kwargs):
        mu, rf_s, tot_s = super().predict_region_tables(*args, **kwargs)
        return mu, rf_s * 0.5, np.maximum(tot_s * 0.5, 1e-3)

    def predict_single_grid(self, *args, **kwargs):
        mu, tot_s = super().predict_single_grid(*args, **kwargs)
        return mu, np.maximum(tot_s * 0.5, 1e-3)


class _FlexWarmDLinUCB(WarmDLinUCBBaseline):
    def __init__(self, library, offline_obs, env_ref):
        super().__init__(library=library, offline_obs=None)
        rid = env_ref.regions.list_ids()[0]
        dummy_ctx = env_ref.create_context(rid)
        sample_vec = build_difficulty_features(
            EncounterComposition({"scout": 1}),
            self.library,
            CapabilityVector(0.5, 0.5, 0.5, 0.5),
            dummy_ctx,
        )
        self._dim = len(sample_vec) + 1
        A0 = np.eye(self._dim, dtype=np.float64) * self.ridge_lambda
        b0 = np.zeros(self._dim, dtype=np.float64)
        if offline_obs:
            scale = min(1.0, 40.0 / max(len(offline_obs), 1))
            for o in offline_obs:
                cap = CapabilityVector(0.5, o.beh_aggressive, o.beh_defensive, o.beh_resource)
                raw = build_difficulty_features(o.composition, self.library, cap, o.context)
                x = np.asarray([*raw, 1.0], dtype=np.float64)
                A0 += scale * np.outer(x, x)
                b0 += scale * o.y_strain * x
        self._A0 = A0
        self._b0 = b0


def _init_worker() -> None:
    env = SimulationEnvironment()
    exp_env, exp_lib, exp_ce = _make_expanded_6arch_env()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models/difficulty_model_v3/difficulty_em_irt_v3.pkl")
    obs_train = load_observable_training_subset(seed=123)
    ood_full = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    ood_exp = OodCalibrationWrapper.from_observable_csv(ml_v3, exp_lib, exp_env.regions)
    ood_overconf = _OverconfidentOodWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    _ST["env"] = env
    _ST["exp_env"] = exp_env
    _ST["exp_ce"] = exp_ce
    _ST["ml_v3"] = ml_v3
    _ST["obs_train"] = obs_train
    _ST["ood_full"] = ood_full
    _ST["ood_exp"] = ood_exp
    _ST["ood_overconf"] = ood_overconf
    _ST["ce"] = CompositionConstraintEngine(env.library)


def _make_agents(scenario: str) -> list[SyntheticPlayerAgent]:
    base = build_extended_player_cohort()
    if scenario == "abrupt_bidirectional_jumps":
        return [MultiJumpPlayerAgent(a.agent_id, a.archetype_label, a.params) for a in base]
    if scenario == "gradual_skill_drift":
        return [GradualDriftPlayerAgent(a.agent_id, a.archetype_label, a.params, skill_slope=(0.012 if i % 2 == 0 else -0.011)) for i, a in enumerate(base)]
    if scenario == "extreme_noise_025":
        return [
            SyntheticPlayerAgent(
                a.agent_id,
                a.archetype_label,
                LatentPlayerParams(a.params.true_skill, a.params.aggression, a.params.defensive, a.params.evasive, a.params.resource_discipline, telemetry_noise_std=0.25),
            )
            for a in base
        ]
    if scenario == "extreme_low_skill_novices":
        rng = random.Random(3001)
        return [
            SyntheticPlayerAgent(
                a.agent_id,
                "extreme_novice",
                LatentPlayerParams(rng.uniform(0.10, 0.22), a.params.aggression, a.params.defensive, a.params.evasive, a.params.resource_discipline, 0.055),
            )
            for a in base
        ]
    if scenario == "extreme_high_skill_experts":
        rng = random.Random(3002)
        return [
            SyntheticPlayerAgent(
                a.agent_id,
                "extreme_expert",
                LatentPlayerParams(rng.uniform(0.82, 0.96), a.params.aggression, a.params.defensive, a.params.evasive, a.params.resource_discipline, 0.055),
            )
            for a in base
        ]
    if scenario == "unseen_6arch_frostpeak":
        return _unseen_cohort()
    return base


def _sim_custom(
    env: SimulationEnvironment,
    outcome_model: ProbabilisticOutcomeModel,
    generator: object,
    agents: list[SyntheticPlayerAgent],
    n_enc: int,
    base_seed: int,
    delay_steps: int = 0,
    missing_prob: float = 0.0,
) -> tuple[list[EncounterStepLog], list[int]]:
    logs: list[EncounterStepLog] = []
    horizons: list[int] = []
    for aidx, agent in enumerate(agents):
        agent.step_count = 0
        profile = PlayerProfile(player_id=agent.agent_id, config=CaperConfig())
        if hasattr(generator, "reset_player"):
            generator.reset_player(agent.agent_id)
        history: list[EncounterHistoryEntry] = []
        pending_updates: list[tuple[int, object, object, object]] = []
        region_seq = env.sample_region_sequence(n_steps=n_enc, seed=base_seed + aidx * 97, dwell_steps=6)
        drop_rng = random.Random(base_seed + aidx * 131 + 19)

        for step_idx, rid in enumerate(region_seq):
            # Apply any delayed updates due at this step
            due = [u for u in pending_updates if u[0] <= step_idx]
            pending_updates = [u for u in pending_updates if u[0] > step_idx]
            for _, g_old, o_old, c_old in due:
                if hasattr(generator, "observe_outcome"):
                    generator.observe_outcome(g_old, o_old, profile, c_old)
                if hasattr(generator, "sync_profile_after_update"):
                    generator.sync_profile_after_update(profile)
                else:
                    profile.update(o_old.telemetry)

            ctx = env.create_context(region_id=rid, history=history)
            step_seed = base_seed + aidx * 1000 + step_idx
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
            if not (missing_prob > 0.0 and drop_rng.random() < missing_prob):
                if delay_steps <= 0:
                    if hasattr(generator, "observe_outcome"):
                        generator.observe_outcome(gen, outcome, profile, ctx)
                    if hasattr(generator, "sync_profile_after_update"):
                        generator.sync_profile_after_update(profile)
                    else:
                        profile.update(outcome.telemetry)
                else:
                    pending_updates.append((step_idx + delay_steps, gen, outcome, ctx))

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
            logs.append(
                EncounterStepLog(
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
            )
            horizons.append(int(getattr(gen, "lookahead_horizon_used", 1)))
    return logs, horizons


SCENARIOS = [
    "nominal_control",
    "abrupt_bidirectional_jumps",
    "gradual_skill_drift",
    "extreme_noise_025",
    "sparse_short_T4",
    "extreme_low_skill_novices",
    "extreme_high_skill_experts",
    "unseen_6arch_frostpeak",
    "delayed_telemetry_1step",
    "missing_obs_40pct",
    "calibration_mismatch_overconf",
    "long_horizon_T60_stationary",
]


def _run_seed(seed: int) -> tuple[int, dict[str, dict[str, dict[str, float]]]]:
    std_env: SimulationEnvironment = _ST["env"]  # type: ignore[assignment]
    exp_env: SimulationEnvironment = _ST["exp_env"]  # type: ignore[assignment]
    ml_v3: CalibratedDifficultyModelV3 = _ST["ml_v3"]  # type: ignore[assignment]
    obs_train = _ST["obs_train"]  # type: ignore[assignment]

    out: dict[str, dict[str, dict[str, float]]] = {}
    for scen in SCENARIOS:
        use_env = exp_env if scen == "unseen_6arch_frostpeak" else std_env
        use_ce = _ST["exp_ce"] if scen == "unseen_6arch_frostpeak" else _ST["ce"]  # type: ignore[assignment]
        use_ood = _ST["ood_exp"] if scen == "unseen_6arch_frostpeak" else (_ST["ood_overconf"] if scen == "calibration_mismatch_overconf" else _ST["ood_full"])
        outcome = ProbabilisticOutcomeModel(use_env.library)
        arch = use_env.library.list_ids()
        n_enc = 4 if scen == "sparse_short_T4" else (60 if scen == "long_horizon_T60_stationary" else 30)
        delay = 1 if scen == "delayed_telemetry_1step" else 0
        miss = 0.40 if scen == "missing_obs_40pct" else 0.0

        methods: dict[str, object] = {
            "continuous_dda_heuristic": ContinuousDDABaseline(library=use_env.library, ml_model=None),
            "continuous_dda_em_irt": V3MatchedContinuousDDABaseline(use_env.library, ml_v3),
            "warm_d_linucb": _FlexWarmDLinUCB(use_env.library, obs_train, use_env),
            "brs_ec_cal_h1": AdaptiveBhBrsEngine(
                library=use_env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=use_ood,  # type: ignore[arg-type]
                belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
                selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h1"),
            ),
            "adaptive_bh_brs_frozen": AdaptiveBhBrsEngine(
                library=use_env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=use_ood,  # type: ignore[arg-type]
                belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
                selector_config=AdaptiveBhBrsConfig.frozen_v4(),
            ),
        }
        if scen == "nominal_control":
            methods["always_h2_bh_brs"] = AdaptiveBhBrsEngine(
                library=use_env.library,
                ml_model_v3=ml_v3,
                ood_wrapper=use_ood,  # type: ignore[arg-type]
                belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
                selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h2"),
            )

        out[scen] = {}
        for mname, gen in methods.items():
            agents = _make_agents(scen)
            logs, horizons = _sim_custom(use_env, outcome, gen, agents, n_enc=n_enc, base_seed=seed, delay_steps=delay, missing_prob=miss)
            df = EncounterSimulator.logs_to_dataframe(logs)
            out[scen][mname] = extended_seed_metrics(logs, df, horizons, arch, use_ce, use_env)  # type: ignore[arg-type]
    return seed, out


def _paired_test(a: list[float], b: list[float]) -> dict[str, object]:
    xa, xb = np.asarray(a, dtype=np.float64), np.asarray(b, dtype=np.float64)
    d = xa - xb
    if np.allclose(d, 0.0):
        p = 1.0
    else:
        p = float(wilcoxon(d, zero_method="wilcox", alternative="two-sided").pvalue)
    return {
        "mean_adaptive": float(np.mean(xa)),
        "mean_comparator": float(np.mean(xb)),
        "mean_diff": float(np.mean(d)),
        "boot_ci95": bootstrap_diff_ci95(a, b, seed=2026),
        "wilcoxon_p_exact": p,
        "hedges_g_paired": hedges_g_paired(a, b),
        "wins_adaptive_lower": int(np.sum(d < 0)),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed-start", type=int, default=3000)
    parser.add_argument("--n-seeds", type=int, default=30)
    parser.add_argument("--workers", type=int, default=min(6, max(1, (os.cpu_count() or 4) // 2)))
    args = parser.parse_args()

    seeds = list(range(args.seed_start, args.seed_start + args.n_seeds))
    t0 = time.perf_counter()
    results_by_seed: dict[int, dict[str, dict[str, dict[str, float]]]] = {}

    if args.workers <= 1:
        _init_worker()
        for s in seeds:
            _, r = _run_seed(s)
            results_by_seed[s] = r
    else:
        with ProcessPoolExecutor(max_workers=args.workers, initializer=_init_worker) as pool:
            futs = [pool.submit(_run_seed, s) for s in seeds]
            for fut in as_completed(futs):
                s, r = fut.result()
                results_by_seed[s] = r

    summary: dict[str, object] = {}
    for scen in SCENARIOS:
        mnames = list(results_by_seed[seeds[0]][scen].keys())
        scen_sum: dict[str, object] = {"methods": {}, "paired_vs_adaptive": {}}
        for m in mnames:
            rows = [results_by_seed[s][scen][m] for s in seeds]
            scen_sum["methods"][m] = {  # type: ignore[index]
                k: {
                    "mean": float(np.mean([r[k] for r in rows])),
                    "sd": float(np.std([r[k] for r in rows], ddof=1)),
                    "median": float(np.median([r[k] for r in rows])),
                }
                for k in ["diff_mismatch", "cold_mismatch", "steady_mismatch", "overload_violation", "flow_hit", "unique_per_player", "fallback_rate", "h2_rate", "skill_mae"]
            }
        for comp in mnames:
            if comp == "adaptive_bh_brs_frozen":
                continue
            scen_sum["paired_vs_adaptive"][comp] = {  # type: ignore[index]
                k: _paired_test([results_by_seed[s][scen]["adaptive_bh_brs_frozen"][k] for s in seeds], [results_by_seed[s][scen][comp][k] for s in seeds])
                for k in ["diff_mismatch", "cold_mismatch", "overload_violation"]
            }
        summary[scen] = scen_sum

    out_dir = ROOT / "research/phase6/experiments"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = {
        "protocol": "research/phase6/preregistration/10_FROZEN_EXPERIMENTAL_PROTOCOL.md",
        "seeds": [seeds[0], seeds[-1]],
        "n_seeds": len(seeds),
        "elapsed_sec": round(time.perf_counter() - t0, 2),
        "scenarios": summary,
    }
    (out_dir / "falsification_30seed_results.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"Falsification 30-seed suite completed in {time.perf_counter() - t0:.1f}s")
    for scen in SCENARIOS:
        ms = summary[scen]["methods"]  # type: ignore[index]
        print(
            f"{scen:30s} | adapt={ms['adaptive_bh_brs_frozen']['diff_mismatch']['mean']:.4f}/{ms['adaptive_bh_brs_frozen']['overload_violation']['mean']:.4f} "
            f"| h1={ms['brs_ec_cal_h1']['diff_mismatch']['mean']:.4f}/{ms['brs_ec_cal_h1']['overload_violation']['mean']:.4f} "
            f"| ddaIRT={ms['continuous_dda_em_irt']['diff_mismatch']['mean']:.4f}/{ms['continuous_dda_em_irt']['overload_violation']['mean']:.4f} "
            f"| ddaHeur={ms['continuous_dda_heuristic']['diff_mismatch']['mean']:.4f}/{ms['continuous_dda_heuristic']['overload_violation']['mean']:.4f}"
        )


if __name__ == "__main__":
    main()
