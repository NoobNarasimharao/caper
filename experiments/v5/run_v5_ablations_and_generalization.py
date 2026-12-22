"""Phase 5 Controlled Single-Component Ablations (50 seeds: 2000..2049) & Simulator Generalization Audit (20 seeds: 2100..2119)."""
from __future__ import annotations

import argparse
import copy
import json
import os
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.generation.constraints import CompositionConstraintEngine
from algorithm.v3.bh_brs import BhBrsAblationFlags, BhBrsEngine
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from algorithm.player_model.capability import CapabilityVector
from experiments.baselines.generators import ContinuousDDABaseline
from experiments.v3.baselines_v3 import WarmDLinUCBBaseline, load_observable_training_subset
from algorithm.v3.difficulty_model_v3 import build_v3_difficulty_features
from algorithm.generation.difficulty_estimator import build_difficulty_features
from experiments.v3.run_v3_suite import _bootstrap_ci95, _cliffs_delta, _paired_wilcoxon_p
from experiments.v4.tune_stage3_to_5 import _make_expanded_6arch_env, _unseen_cohort
from experiments.v5.v5_common import (
    V3MatchedContinuousDDABaseline,
    bootstrap_diff_ci95,
    extended_seed_metrics,
    hedges_g_paired,
    simulate_cohort_with_extra,
)
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel, SimulatedOutcome
from simulation.outcome_model_v3 import DecoupledOutcomeModelV3, DecoupledSimulatorConfig
from simulation.player_agents import LatentPlayerParams, SyntheticPlayerAgent, build_extended_player_cohort
from simulation.simulator import EncounterSimulator


_STATE: dict[str, object] = {}


def _init_worker() -> None:
    env = SimulationEnvironment()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    obs_train = load_observable_training_subset(seed=123)
    ood_full = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    ood_no_slope = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)
    ood_no_slope.ood_inflation_slope = 0.0
    ood_heuristic = OodCalibrationWrapper(ml_model=None, library=env.library, ood_inflation_slope=0.045)

    exp_env, exp_lib, exp_ce = _make_expanded_6arch_env()
    ood_exp = OodCalibrationWrapper.from_observable_csv(ml_v3, exp_lib, exp_env.regions)

    _STATE["env"] = env
    _STATE["exp_env"] = exp_env
    _STATE["exp_ce"] = exp_ce
    _STATE["ml_v3"] = ml_v3
    _STATE["obs_train"] = obs_train
    _STATE["ood_full"] = ood_full
    _STATE["ood_no_slope"] = ood_no_slope
    _STATE["ood_heuristic"] = ood_heuristic
    _STATE["ood_exp"] = ood_exp
    _STATE["outcome"] = ProbabilisticOutcomeModel(env.library)
    _STATE["ce"] = CompositionConstraintEngine(env.library)


ABLATION_VARIANTS = [
    "full_adaptive_v04",
    "ablate_h2_lookahead_h1",
    "ablate_adaptive_gating_always_h2",
    "ablate_em_irt_heuristic",
    "ablate_regime_switching",
    "ablate_chance_constraint",
    "ablate_diversity_w0",
    "ablate_submodular_vs_std_nov",
    "ablate_ood_wrapper",
    "ablate_anchor_preservation",
]


def _make_ablation_engine(name: str, env: SimulationEnvironment | None = None, ood: OodCalibrationWrapper | None = None):
    env = env or _STATE["env"]  # type: ignore[assignment]
    ml_v3: CalibratedDifficultyModelV3 = _STATE["ml_v3"]  # type: ignore[assignment]
    ood_full: OodCalibrationWrapper = ood or _STATE["ood_full"]  # type: ignore[assignment]

    if name == "full_adaptive_v04":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig.frozen_v4(),
            algorithm_version="v04-full",
        )
    if name == "ablate_h2_lookahead_h1":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h1"),
            algorithm_version="v04-ablate-h1",
        )
    if name == "ablate_adaptive_gating_always_h2":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h2"),
            algorithm_version="v04-ablate-h2",
        )
    if name == "ablate_em_irt_heuristic":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=None,
            ood_wrapper=_STATE["ood_heuristic"],  # type: ignore[arg-type]
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig.frozen_v4(),
            algorithm_version="v04-ablate-emirt",
        )
    if name == "ablate_regime_switching":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(
                skill_hazard=0.0,
                style_hazard=0.0,
                preserve_anchor=True,
                anchor_min_log_weight=-7.5,
            ),
            selector_config=AdaptiveBhBrsConfig.frozen_v4(),
            algorithm_version="v04-ablate-bocpd",
        )
    if name == "ablate_chance_constraint":
        cfg = AdaptiveBhBrsConfig.frozen_v4()
        cfg = AdaptiveBhBrsConfig(
            horizon_mode=cfg.horizon_mode,
            shift_prob_threshold=cfg.shift_prob_threshold,
            cold_steps_limit=cfg.cold_steps_limit,
            alpha_overload=1.0,
        )
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=cfg,
            algorithm_version="v04-ablate-chance",
        )
    if name == "ablate_diversity_w0":
        cfg = AdaptiveBhBrsConfig.frozen_v4()
        cfg = AdaptiveBhBrsConfig(
            horizon_mode=cfg.horizon_mode,
            shift_prob_threshold=cfg.shift_prob_threshold,
            cold_steps_limit=cfg.cold_steps_limit,
            w_n=0.0,
        )
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=cfg,
            algorithm_version="v04-ablate-div0",
        )
    if name == "ablate_submodular_vs_std_nov":
        # BhBrsEngine (v3) with standard novelty evaluator instead of concave coverage bonus
        return BhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ablation=BhBrsAblationFlags(enable_lookahead=True, use_submodular_diversity=False),
        )
    if name == "ablate_ood_wrapper":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=_STATE["ood_no_slope"],  # type: ignore[arg-type]
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig.frozen_v4(),
            algorithm_version="v04-ablate-ood",
        )
    if name == "ablate_anchor_preservation":
        return AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ml_v3,
            ood_wrapper=ood_full,
            belief_config=BeliefConfigV4(preserve_anchor=False),
            selector_config=AdaptiveBhBrsConfig.frozen_v4(),
            algorithm_version="v04-ablate-anchor",
        )
    raise ValueError(name)


def _run_ablation_seed(seed: int) -> tuple[int, dict[str, dict[str, float]]]:
    env: SimulationEnvironment = _STATE["env"]  # type: ignore[assignment]
    outcome: ProbabilisticOutcomeModel = _STATE["outcome"]  # type: ignore[assignment]
    ce: CompositionConstraintEngine = _STATE["ce"]  # type: ignore[assignment]
    arch = env.library.list_ids()
    res: dict[str, dict[str, float]] = {}
    for var in ABLATION_VARIANTS:
        eng = _make_ablation_engine(var)
        agents = build_extended_player_cohort()
        logs, horizons = simulate_cohort_with_extra(env, outcome, eng, agents, n_encounters_per_agent=30, base_seed=seed, dwell_steps=6)
        df = EncounterSimulator.logs_to_dataframe(logs)
        res[var] = extended_seed_metrics(logs, df, horizons, arch, ce, env)
    return seed, res


@dataclass
class GradualDriftPlayerAgent(SyntheticPlayerAgent):
    skill_slope: float = 0.0

    @property
    def current_params(self) -> LatentPlayerParams:
        base = super().current_params
        new_skill = max(0.10, min(0.95, base.true_skill + self.skill_slope * self.step_count))
        return LatentPlayerParams(
            true_skill=new_skill,
            aggression=base.aggression,
            defensive=base.defensive,
            evasive=base.evasive,
            resource_discipline=base.resource_discipline,
            telemetry_noise_std=base.telemetry_noise_std,
        )


@dataclass
class TransientFluctuationPlayerAgent(SyntheticPlayerAgent):
    slump_steps: tuple[int, ...] = (8, 9, 18)
    slump_delta: float = -0.32

    @property
    def current_params(self) -> LatentPlayerParams:
        base = super().current_params
        if self.step_count in self.slump_steps:
            return LatentPlayerParams(
                true_skill=max(0.10, min(0.95, base.true_skill + self.slump_delta)),
                aggression=base.aggression,
                defensive=base.defensive,
                evasive=base.evasive,
                resource_discipline=base.resource_discipline,
                telemetry_noise_std=base.telemetry_noise_std,
            )
        return base


@dataclass
class MultiJumpPlayerAgent(SyntheticPlayerAgent):
    @property
    def current_params(self) -> LatentPlayerParams:
        base = super().current_params
        delta = 0.0
        if 8 <= self.step_count < 18:
            delta = -0.30 if int(self.agent_id[-1], 36) % 2 == 0 else +0.26
        elif self.step_count >= 18:
            delta = +0.28 if int(self.agent_id[-1], 36) % 2 == 0 else -0.26
        return LatentPlayerParams(
            true_skill=max(0.10, min(0.95, base.true_skill + delta)),
            aggression=base.aggression,
            defensive=base.defensive,
            evasive=base.evasive,
            resource_discipline=base.resource_discipline,
            telemetry_noise_std=base.telemetry_noise_std,
        )


class HeavyTailOutcomeModel(ProbabilisticOutcomeModel):
    """Student-t(df=2.5) heavy-tailed strain observation noise wrapper."""

    def simulate(self, encounter_id, composition, agent, context, seed: int, predicted_difficulty_hint: float = 0.5) -> SimulatedOutcome:
        out = super().simulate(encounter_id, composition, agent, context, seed, predicted_difficulty_hint)
        rng = np.random.default_rng(seed + 777)
        t_shock = float(np.clip(rng.standard_t(df=2.5) * 0.08, -0.35, 0.35))
        new_actual = float(np.clip(out.actual_experienced_difficulty + t_shock, 0.02, 0.99))
        # Adjust telemetry damage_received slightly in consistent direction with shock
        new_dmg = float(max(0.0, min(out.telemetry.player_max_health, out.telemetry.damage_received + t_shock * 45.0)))
        new_tel = out.telemetry.model_copy(update={"damage_received": new_dmg})
        return replace(out, telemetry=new_tel, actual_experienced_difficulty=new_actual)


def _make_gen_agents(scenario: str) -> list[SyntheticPlayerAgent]:
    base_agents = build_extended_player_cohort()
    if scenario == "gradual_skill_drift":
        out = []
        for idx, a in enumerate(base_agents):
            slope = +0.011 if idx % 2 == 0 else -0.010
            out.append(GradualDriftPlayerAgent(a.agent_id, a.archetype_label, a.params, skill_slope=slope))
        return out
    if scenario == "temporary_fluctuations":
        return [TransientFluctuationPlayerAgent(a.agent_id, a.archetype_label, a.params) for a in base_agents]
    if scenario == "sudden_bidirectional_jumps":
        return [MultiJumpPlayerAgent(a.agent_id, a.archetype_label, a.params) for a in base_agents]
    if scenario == "high_noise_018":
        out = []
        for a in base_agents:
            p = LatentPlayerParams(
                a.params.true_skill, a.params.aggression, a.params.defensive, a.params.evasive, a.params.resource_discipline, telemetry_noise_std=0.18
            )
            out.append(SyntheticPlayerAgent(a.agent_id, a.archetype_label, p))
        return out
    if scenario == "unseen_6arch_frostpeak":
        return _unseen_cohort()
    return base_agents


class _FlexDimWarmDLinUCB(WarmDLinUCBBaseline):
    """WarmDLinUCBBaseline generalized to handle unseen archetype libraries (e.g., 6 archetypes in Frostpeak)."""

    def __init__(self, library, offline_obs):
        super().__init__(library=library, offline_obs=None)
        dummy_ctx = _STATE["env"].create_context("northern_forest") if library is _STATE["env"].library else _STATE["exp_env"].create_context("frostpeak_citadel")
        from algorithm.generation.composition import EncounterComposition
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


GENERALIZATION_SCENARIOS = [
    "decoupled_shifted_linear",
    "decoupled_sigmoid",
    "heavy_tailed_noise",
    "high_noise_018",
    "gradual_skill_drift",
    "sudden_bidirectional_jumps",
    "temporary_fluctuations",
    "missing_obs_25pct",
    "session_T6_short",
    "session_T45_long",
    "unseen_6arch_frostpeak",
]


def _run_gen_seed(seed: int) -> tuple[int, dict[str, dict[str, dict[str, float]]]]:
    std_env: SimulationEnvironment = _STATE["env"]  # type: ignore[assignment]
    exp_env: SimulationEnvironment = _STATE["exp_env"]  # type: ignore[assignment]
    ml_v3: CalibratedDifficultyModelV3 = _STATE["ml_v3"]  # type: ignore[assignment]
    obs_train = _STATE["obs_train"]  # type: ignore[assignment]
    ce: CompositionConstraintEngine = _STATE["ce"]  # type: ignore[assignment]

    out: dict[str, dict[str, dict[str, float]]] = {}
    for scen in GENERALIZATION_SCENARIOS:
        use_env = exp_env if scen == "unseen_6arch_frostpeak" else std_env
        use_ce: CompositionConstraintEngine = _STATE["exp_ce"] if scen == "unseen_6arch_frostpeak" else ce  # type: ignore[assignment]
        use_ood = _STATE["ood_exp"] if scen == "unseen_6arch_frostpeak" else _STATE["ood_full"]  # type: ignore[assignment]
        arch = use_env.library.list_ids()

        if scen == "decoupled_shifted_linear":
            outcome = DecoupledOutcomeModelV3(use_env.library, DecoupledSimulatorConfig(name="dec_lin", target_mode="shifted_linear"))
        elif scen == "decoupled_sigmoid":
            outcome = DecoupledOutcomeModelV3(use_env.library, DecoupledSimulatorConfig(name="dec_sig", target_mode="sigmoid"))
        elif scen == "heavy_tailed_noise":
            outcome = HeavyTailOutcomeModel(use_env.library)
        else:
            outcome = ProbabilisticOutcomeModel(use_env.library)

        n_enc = 6 if scen == "session_T6_short" else (45 if scen == "session_T45_long" else 30)
        miss_p = 0.25 if scen == "missing_obs_25pct" else 0.0

        methods = {
            "continuous_dda_em_irt": V3MatchedContinuousDDABaseline(use_env.library, ml_v3),
            "warm_d_linucb": _FlexDimWarmDLinUCB(use_env.library, offline_obs=obs_train),
            "brs_ec_cal_h1": _make_ablation_engine("ablate_h2_lookahead_h1", use_env, use_ood),  # type: ignore[arg-type]
            "adaptive_bh_brs": _make_ablation_engine("full_adaptive_v04", use_env, use_ood),  # type: ignore[arg-type]
            "adaptive_no_anchor": _make_ablation_engine("ablate_anchor_preservation", use_env, use_ood),  # type: ignore[arg-type]
        }
        out[scen] = {}
        for mname, gen in methods.items():
            agents = _make_gen_agents(scen)
            logs, horizons = simulate_cohort_with_extra(
                use_env, outcome, gen, agents, n_encounters_per_agent=n_enc, base_seed=seed, dwell_steps=6, missing_obs_prob=miss_p
            )
            df = EncounterSimulator.logs_to_dataframe(logs)
            out[scen][mname] = extended_seed_metrics(logs, df, horizons, arch, use_ce, use_env)
    return seed, out


def main() -> None:
    parser = argparse.ArgumentParser(description="Phase 5 Ablations & Simulator Generalization")
    parser.add_argument("--workers", type=int, default=min(6, max(1, (os.cpu_count() or 4) // 2)))
    parser.add_argument("--ablation-seeds", type=int, default=50)
    parser.add_argument("--gen-seeds", type=int, default=20)
    parser.add_argument("--out-dir", default=str(ROOT / "experiments" / "results_v5"))
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    t0 = time.perf_counter()

    abl_seeds = list(range(2000, 2000 + args.ablation_seeds))
    gen_seeds = list(range(2100, 2100 + args.gen_seeds))

    abl_map: dict[int, dict[str, dict[str, float]]] = {}
    gen_map: dict[int, dict[str, dict[str, dict[str, float]]]] = {}

    if args.workers <= 1:
        _init_worker()
        for s in abl_seeds:
            _, r = _run_ablation_seed(s)
            abl_map[s] = r
        for s in gen_seeds:
            _, r = _run_gen_seed(s)
            gen_map[s] = r
    else:
        with ProcessPoolExecutor(max_workers=args.workers, initializer=_init_worker) as pool:
            f_abl = [pool.submit(_run_ablation_seed, s) for s in abl_seeds]
            f_gen = [pool.submit(_run_gen_seed, s) for s in gen_seeds]
            for fut in as_completed(f_abl):
                s, r = fut.result()
                abl_map[s] = r
            for fut in as_completed(f_gen):
                s, r = fut.result()
                gen_map[s] = r

    # Summarize ablations
    abl_rows_by_var: dict[str, list[dict[str, float]]] = {v: [abl_map[s][v] for s in abl_seeds] for v in ABLATION_VARIANTS}
    abl_summary = {}
    base_rows = abl_rows_by_var["full_adaptive_v04"]
    for v in ABLATION_VARIANTS:
        rows = abl_rows_by_var[v]
        m_summary = {}
        for k in ("diff_mismatch", "cold_mismatch", "steady_mismatch", "overload_violation", "flow_hit", "catastrophic", "unique_per_player", "fallback_rate", "h2_rate", "skill_mae", "sat_proxy"):
            vals = [r[k] for r in rows]
            bvals = [r[k] for r in base_rows]
            p_w = None if v == "full_adaptive_v04" else _paired_wilcoxon_p(vals, bvals)
            m_summary[k] = {
                "mean": round(float(np.mean(vals)), 5),
                "std": round(float(np.std(vals, ddof=1)), 5),
                "ci95": _bootstrap_ci95(vals, seed=42),
                "delta_vs_full": round(float(np.mean(vals) - np.mean(bvals)), 5),
                "delta_ci95": bootstrap_diff_ci95(vals, bvals, seed=42),
                "wilcoxon_p_vs_full": None if p_w is None else round(p_w, 6),
                "hedges_g_vs_full": hedges_g_paired(vals, bvals),
                "cliffs_delta_vs_full": _cliffs_delta(vals, bvals),
            }
        abl_summary[v] = m_summary

    (out_dir / "ablation_50seed_results.json").write_text(
        json.dumps({"seeds": [abl_seeds[0], abl_seeds[-1]], "n_seeds": len(abl_seeds), "ablations": abl_summary}, indent=2),
        encoding="utf-8",
    )

    # Summarize generalization scenarios
    gen_summary = {}
    gen_methods = ["continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs", "adaptive_no_anchor"]
    for scen in GENERALIZATION_SCENARIOS:
        gen_summary[scen] = {}
        for m in gen_methods:
            rows = [gen_map[s][scen][m] for s in gen_seeds]
            gen_summary[scen][m] = {
                k: {
                    "mean": round(float(np.mean([r[k] for r in rows])), 5),
                    "std": round(float(np.std([r[k] for r in rows], ddof=1)), 5),
                    "ci95": _bootstrap_ci95([r[k] for r in rows], seed=42),
                }
                for k in ("diff_mismatch", "cold_mismatch", "overload_violation", "flow_hit", "catastrophic", "unique_per_player", "fallback_rate", "h2_rate", "skill_mae", "sat_proxy")
            }
        # Paired Adaptive vs ContinuousDDA and Adaptive vs H=1 on diff_mismatch and overload_violation
        a_mm = [gen_map[s][scen]["adaptive_bh_brs"]["diff_mismatch"] for s in gen_seeds]
        h1_mm = [gen_map[s][scen]["brs_ec_cal_h1"]["diff_mismatch"] for s in gen_seeds]
        dda_mm = [gen_map[s][scen]["continuous_dda_em_irt"]["diff_mismatch"] for s in gen_seeds]
        a_ov = [gen_map[s][scen]["adaptive_bh_brs"]["overload_violation"] for s in gen_seeds]
        dda_ov = [gen_map[s][scen]["continuous_dda_em_irt"]["overload_violation"] for s in gen_seeds]
        gen_summary[scen]["_paired_tests"] = {
            "adaptive_vs_h1_mismatch_diff": round(float(np.mean(a_mm) - np.mean(h1_mm)), 5),
            "adaptive_vs_h1_mismatch_p": _paired_wilcoxon_p(a_mm, h1_mm),
            "adaptive_vs_dda_mismatch_diff": round(float(np.mean(a_mm) - np.mean(dda_mm)), 5),
            "adaptive_vs_dda_mismatch_p": _paired_wilcoxon_p(a_mm, dda_mm),
            "adaptive_vs_dda_overload_diff": round(float(np.mean(a_ov) - np.mean(dda_ov)), 5),
            "adaptive_vs_dda_overload_p": _paired_wilcoxon_p(a_ov, dda_ov),
        }

    (out_dir / "generalization_20seed_results.json").write_text(
        json.dumps({"seeds": [gen_seeds[0], gen_seeds[-1]], "n_seeds": len(gen_seeds), "scenarios": gen_summary}, indent=2),
        encoding="utf-8",
    )
    print(f"Completed 50-seed ablations + 20-seed generalization in {time.perf_counter() - t0:.1f}s")


if __name__ == "__main__":
    main()
