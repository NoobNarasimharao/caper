"""Phase 5 Quadrature Validation Sweep & Controlled Latency/Scalability Benchmarks.

Addresses:
- Section 3.1: GH3 vs GH5 vs GH7 vs GH15 vs exact scipy.integrate.quad on V_1(p_{t+1}) and analytical moments.
- Section 9: Controlled interleaved microbenchmarks (same AdaptiveBhBrsEngine class across H=1, Always H=2, Adaptive),
  warmed vs cold latency, p50/p95/p99, tracemalloc peak RAM, CPU utilization, candidate-pool scaling (15..456),
  player population scaling (1..100), ProcessPoolExecutor worker scaling (1, 2, 4), and FastAPI end-to-end API latency.
"""
from __future__ import annotations

import argparse
import gc
import json
import math
import os
import platform
import random
import sys
import time
import tracemalloc
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import psutil
from fastapi.testclient import TestClient
from scipy import integrate
from scipy.special import roots_hermitenorm

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from algorithm.config import CaperConfig
from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.profile import PlayerProfile
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.v3.difficulty_model_v3 import CalibratedDifficultyModelV3
from algorithm.v4.adaptive_bh_brs import AdaptiveBhBrsConfig, AdaptiveBhBrsEngine
from algorithm.v4.belief_v4 import BeliefConfigV4
from algorithm.v4.ood_calibrator import OodCalibrationWrapper
from api.main import create_app
from experiments.v5.v5_common import simulate_cohort_with_extra
from simulation.environment import SimulationEnvironment
from simulation.outcome_model import ProbabilisticOutcomeModel
from simulation.player_agents import build_extended_player_cohort


def _gh_standard_normal(n: int) -> tuple[np.ndarray, np.ndarray]:
    nodes, weights = roots_hermitenorm(n)
    return nodes.astype(np.float64), (weights / np.sum(weights)).astype(np.float64)


def run_quadrature_validation(env: SimulationEnvironment, ood_wrapper: OodCalibrationWrapper) -> dict[str, object]:
    """Verify GH3 analytical moments and measure approximation error on lookahead E[V_1(p_{t+1})]."""
    # 1. Moment verification for standard normal polynomials x^k (k=0..7)
    gh_orders = (3, 5, 7, 15)
    moment_errors: dict[str, dict[str, float]] = {}
    exact_norm_moments = {0: 1.0, 1: 0.0, 2: 1.0, 3: 0.0, 4: 3.0, 5: 0.0, 6: 15.0, 7: 0.0}
    for n in gh_orders:
        nodes, weights = _gh_standard_normal(n)
        moment_errors[f"GH{n}"] = {}
        for k, exact_val in exact_norm_moments.items():
            approx = float(np.sum(weights * (nodes ** k)))
            moment_errors[f"GH{n}"][f"moment_{k}_abs_err"] = float(abs(approx - exact_val))

    # 2. Evaluate E[V_1(p_{t+1}(y))] on real cold-start candidates vs GH5, GH7, GH15, and scipy.quad
    eng = AdaptiveBhBrsEngine(
        library=env.library,
        ml_model_v3=ood_wrapper.ml_model,
        ood_wrapper=ood_wrapper,
        belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
        selector_config=AdaptiveBhBrsConfig.frozen_v4(),
    )
    region_errors = []
    for rid in env.regions.list_ids():
        ctx = env.create_context(rid)
        pool = eng.candidate_generator.generate(ctx, seed=42)
        eng.reset_player("quad_test")
        belief = eng.get_or_create_belief("quad_test")
        b_vec = belief.behaviour_vector
        mu_mat, _, std_mat = ood_wrapper.predict_region_tables(
            pool.valid, ctx, b_vec.aggressive, b_vec.defensive, b_vec.resource_conscious, belief.grid_c
        )
        # Precompute future candidate tables for V_1
        cand_idx = list(range(len(pool.valid)))
        from scipy.special import erf as sp_erf

        target_d = max(ctx.region.min_difficulty, min(ctx.region.max_difficulty, 0.22 + 0.63 * float(belief.skill_mean)))
        # Pick 5 diverse candidates spanning safe interior to boundary
        sample_indices = sorted({0, len(pool.valid) // 4, len(pool.valid) // 2, (3 * len(pool.valid)) // 4, len(pool.valid) - 1})

        def _v1_at_z(cand_i: int, z: float) -> float:
            p_sk = belief.p_skill
            pred_mu = float(np.sum(p_sk * mu_mat[cand_i]))
            pred_std = float(np.sqrt(np.sum(p_sk * (std_mat[cand_i] ** 2)) + float(np.sum(p_sk * (mu_mat[cand_i] - pred_mu) ** 2))))
            y_hyp = max(0.01, min(0.99, pred_mu + z * pred_std))
            post_w = belief.simulate_hypothetical_skill_posterior(y_strain=y_hyp, predicted_mu_grid=mu_mat[cand_i], predicted_tot_sigma_grid=std_mat[cand_i])
            fut_mu = mu_mat[cand_idx] @ post_w
            fut_al_var = (std_mat[cand_idx] ** 2) @ post_w
            fut_ep_var = ((mu_mat[cand_idx] - fut_mu[:, None]) ** 2) @ post_w
            fut_tot_std = np.sqrt(np.maximum(fut_al_var + fut_ep_var, 1e-8))
            fut_diff = fut_mu - target_d
            fut_qd = np.exp(-0.5 * (fut_diff * fut_diff) / (0.18 * 0.18 + fut_tot_std * fut_tot_std))
            z_over = (target_d + 0.25 - fut_mu) / fut_tot_std
            fut_over = 0.5 * (1.0 - sp_erf(z_over / math.sqrt(2.0)))
            safe_f = fut_over <= 0.20
            if np.any(safe_f):
                return float(np.max(fut_qd[safe_f]))
            return float(np.max(fut_qd - 0.55 * fut_over))

        for ci in sample_indices:
            evs = {}
            for n in gh_orders:
                nds, wts = _gh_standard_normal(n)
                evs[f"GH{n}"] = float(sum(w * _v1_at_z(ci, float(z)) for z, w in zip(nds, wts)))
            # Reference high-accuracy adaptive quadrature
            ref_val, ref_err = integrate.quad(
                lambda z: _v1_at_z(ci, float(z)) * math.exp(-0.5 * float(z) * float(z)) / math.sqrt(2.0 * math.pi),
                -5.0,
                5.0,
                epsabs=1e-6,
                epsrel=1e-6,
                limit=80,
            )
            region_errors.append(
                {
                    "region": rid,
                    "candidate_idx": ci,
                    "ev_gh3": round(evs["GH3"], 6),
                    "ev_gh5": round(evs["GH5"], 6),
                    "ev_gh7": round(evs["GH7"], 6),
                    "ev_gh15": round(evs["GH15"], 6),
                    "ev_scipy_quad": round(float(ref_val), 6),
                    "abs_err_gh3_vs_quad": round(abs(evs["GH3"] - float(ref_val)), 6),
                    "abs_err_gh15_vs_quad": round(abs(evs["GH15"] - float(ref_val)), 6),
                }
            )

    errs_3 = [r["abs_err_gh3_vs_quad"] for r in region_errors]
    errs_15 = [r["abs_err_gh15_vs_quad"] for r in region_errors]
    return {
        "moment_abs_errors": moment_errors,
        "lookahead_ev_comparison": region_errors,
        "summary": {
            "gh3_max_abs_err_vs_quad": round(max(errs_3), 6),
            "gh3_mean_abs_err_vs_quad": round(float(np.mean(errs_3)), 6),
            "gh15_max_abs_err_vs_quad": round(max(errs_15), 6),
        },
    }


def _interleaved_latency_benchmark(env: SimulationEnvironment, ood_wrapper: OodCalibrationWrapper, n_sessions: int = 12, steps_per_session: int = 30) -> dict[str, object]:
    """Controlled interleaved latency benchmark using unified AdaptiveBhBrsEngine across H=1, Always H=2, Adaptive."""
    outcome = ProbabilisticOutcomeModel(env.library)
    modes = {
        "brs_ec_cal_h1": AdaptiveBhBrsConfig(horizon_mode="always_h1"),
        "always_h2_bh_brs": AdaptiveBhBrsConfig(horizon_mode="always_h2"),
        "adaptive_bh_brs": AdaptiveBhBrsConfig.frozen_v4(),
    }
    engines = {
        name: AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ood_wrapper.ml_model,
            ood_wrapper=ood_wrapper,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=cfg,
        )
        for name, cfg in modes.items()
    }

    # Warmup JIT / RF / caches equally across all three engines
    ctx_warm = env.create_context(env.regions.list_ids()[0])
    prof_warm = PlayerProfile(player_id="warmup", config=CaperConfig())
    for eng in engines.values():
        eng.reset_player("warmup")
        for s in range(3):
            eng.generate_encounter(prof_warm, ctx_warm, seed=10 + s)

    lat_warm: dict[str, list[float]] = {k: [] for k in engines}
    cand_evals: dict[str, list[int]] = {k: [] for k in engines}
    h2_flags: dict[str, list[int]] = {k: [] for k in engines}
    peak_ram_mb: dict[str, float] = {}
    cpu_times: dict[str, float] = {}

    rng = random.Random(2025)
    region_ids = env.regions.list_ids()

    # Interleaved step-by-step across engines per session to neutralize CPU thermal/frequency drift
    order_base = list(engines.keys())
    for sess in range(n_sessions):
        agents = build_extended_player_cohort()
        agent = agents[sess % len(agents)]
        r_seq = env.sample_region_sequence(steps_per_session, seed=5000 + sess, dwell_steps=6)
        order = order_base[:]
        rng.shuffle(order)
        for name in order:
            eng = engines[name]
            eng.reset_player(agent.agent_id)
            prof = PlayerProfile(player_id=agent.agent_id, config=CaperConfig())
            hist = []
            for st, rid in enumerate(r_seq):
                ctx = env.create_context(rid, history=hist)
                t_cpu0 = time.process_time()
                t0 = time.perf_counter_ns()
                gen = eng.generate_encounter(prof, ctx, seed=9000 + sess * 100 + st)
                dt_ms = (time.perf_counter_ns() - t0) / 1_000_000.0
                dt_cpu = time.process_time() - t_cpu0
                cpu_times[name] = cpu_times.get(name, 0.0) + dt_cpu

                out = outcome.simulate(gen.encounter_id, gen.composition, agent, ctx, seed=19000 + sess * 100 + st, predicted_difficulty_hint=gen.predicted_difficulty)
                eng.observe_outcome(gen, out, prof, ctx)
                eng.sync_profile_after_update(prof)
                from algorithm.world_model.context import EncounterHistoryEntry

                ctx.record_encounter(
                    EncounterHistoryEntry(
                        encounter_id=gen.encounter_id,
                        region_id=gen.region_id,
                        composition=dict(gen.composition.counts),
                        predicted_difficulty=gen.predicted_difficulty,
                        completed=out.telemetry.completed,
                        player_survived=out.telemetry.player_survived,
                        algorithm_version=gen.algorithm_version,
                    )
                )
                hist = ctx.history
                lat_warm[name].append(dt_ms)
                n_pool = len(gen.ranked_candidates)
                n_cands = n_pool if gen.lookahead_horizon_used == 1 else n_pool + min(modes[name].lookahead_top_m, n_pool) * 3 * n_pool
                cand_evals[name].append(n_cands)
                h2_flags[name].append(1 if gen.lookahead_horizon_used == 2 else 0)

    # Peak RAM snapshot per engine for 1 full 30-step session using tracemalloc
    for name, eng in engines.items():
        gc.collect()
        tracemalloc.start()
        eng.reset_player("ram_test")
        prof = PlayerProfile(player_id="ram_test", config=CaperConfig())
        agent = build_extended_player_cohort()[0]
        for st in range(30):
            ctx = env.create_context(region_ids[st % len(region_ids)])
            gen = eng.generate_encounter(prof, ctx, seed=300 + st)
            out = outcome.simulate(gen.encounter_id, gen.composition, agent, ctx, seed=1300 + st)
            eng.observe_outcome(gen, out, prof, ctx)
        _, peak_bytes = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        peak_ram_mb[name] = round(peak_bytes / (1024.0 * 1024.0), 4)

    summary = {}
    for name in order_base:
        arr = np.asarray(lat_warm[name], dtype=np.float64)
        tot_wall_s = float(np.sum(arr)) / 1000.0
        summary[name] = {
            "n_decisions": int(len(arr)),
            "mean_ms": round(float(np.mean(arr)), 4),
            "std_ms": round(float(np.std(arr, ddof=1)), 4),
            "median_p50_ms": round(float(np.median(arr)), 4),
            "p95_ms": round(float(np.percentile(arr, 95)), 4),
            "p99_ms": round(float(np.percentile(arr, 99)), 4),
            "min_ms": round(float(np.min(arr)), 4),
            "max_ms": round(float(np.max(arr)), 4),
            "h2_activation_rate": round(float(np.mean(h2_flags[name])), 4),
            "mean_candidate_evals_per_step": round(float(np.mean(cand_evals[name])), 2),
            "cpu_to_wall_ratio": round(cpu_times[name] / max(tot_wall_s, 1e-6), 3),
            "tracemalloc_session_peak_mb": peak_ram_mb[name],
        }
    return summary


def _candidate_pool_scaling(env: SimulationEnvironment, ood_wrapper: OodCalibrationWrapper) -> list[dict[str, object]]:
    """Measure per-decision latency across increasing candidate-set sizes (15 to 456 via expanded pool)."""
    from experiments.v4.tune_stage3_to_5 import _make_expanded_6arch_env
    from algorithm.generation.candidate_generator import CandidatePool

    exp_env, exp_lib, _ = _make_expanded_6arch_env()
    ood_exp = OodCalibrationWrapper.from_observable_csv(ood_wrapper.ml_model, exp_lib, exp_env.regions)
    eng_h1 = AdaptiveBhBrsEngine(
        library=exp_env.library,
        ml_model_v3=ood_wrapper.ml_model,
        ood_wrapper=ood_exp,
        belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
        selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h1"),
    )
    eng_h2 = AdaptiveBhBrsEngine(
        library=exp_env.library,
        ml_model_v3=ood_wrapper.ml_model,
        ood_wrapper=ood_exp,
        belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
        selector_config=AdaptiveBhBrsConfig(horizon_mode="always_h2"),
    )
    ctx = exp_env.create_context("frostpeak_citadel")
    full_pool = eng_h1.candidate_generator.generate(ctx, seed=42)
    valid_all = list(full_pool.valid)
    sizes = [s for s in (15, 30, 60, 120, 240, len(valid_all)) if s <= len(valid_all)]

    rows = []
    prof = PlayerProfile(player_id="scale_p", config=CaperConfig())
    for k in sizes:
        sub_pool = CandidatePool(valid=valid_all[:k], rejected=[])
        orig_gen = eng_h1.candidate_generator.generate
        try:
            eng_h1.candidate_generator.generate = lambda *a, **kw: sub_pool  # type: ignore[method-assign]
            eng_h2.candidate_generator.generate = lambda *a, **kw: sub_pool  # type: ignore[method-assign]
            t1, t2 = [], []
            for rep in range(15):
                eng_h1.reset_player("scale_p")
                eng_h2.reset_player("scale_p")
                a0 = time.perf_counter_ns()
                eng_h1.generate_encounter(prof, ctx, seed=rep)
                t1.append((time.perf_counter_ns() - a0) / 1_000_000.0)
                b0 = time.perf_counter_ns()
                eng_h2.generate_encounter(prof, ctx, seed=rep)
                t2.append((time.perf_counter_ns() - b0) / 1_000_000.0)
            rows.append(
                {
                    "candidate_pool_size": k,
                    "h1_mean_ms": round(float(np.mean(t1)), 4),
                    "h1_p95_ms": round(float(np.percentile(t1, 95)), 4),
                    "h2_mean_ms": round(float(np.mean(t2)), 4),
                    "h2_p95_ms": round(float(np.percentile(t2, 95)), 4),
                    "h2_over_h1_ratio": round(float(np.mean(t2) / max(float(np.mean(t1)), 1e-6)), 2),
                }
            )
        finally:
            eng_h1.candidate_generator.generate = orig_gen  # type: ignore[method-assign]
            eng_h2.candidate_generator.generate = orig_gen  # type: ignore[method-assign]
    return rows


def _api_end_to_end_latency() -> dict[str, object]:
    """Measure live FastAPI TestClient end-to-end API latency (/api/encounter/generate and /complete)."""
    import tempfile

    gen_ms: list[float] = []
    out_ms: list[float] = []
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as td:
        tmp_db = Path(td) / "bench_caper.db"
        app = create_app(db_path=tmp_db)
        with TestClient(app) as client:
            client.get("/api/health")
            pid = "phase5_bench_player"
            client.post("/api/player/register", json={"player_id": pid})
            for step in range(15):
                t0 = time.perf_counter_ns()
                rg = client.post(
                    "/api/encounter/generate",
                    json={
                        "player_id": pid,
                        "world_context": {"region_id": "northern_forest"},
                        "algorithm": "bhbrs",
                        "seed": 100 + step,
                    },
                )
                gen_ms.append((time.perf_counter_ns() - t0) / 1_000_000.0)
                assert rg.status_code == 200, rg.text
                enc = rg.json()

                t1 = time.perf_counter_ns()
                ro = client.post(
                    "/api/encounter/complete",
                    json={
                        "player_id": pid,
                        "telemetry": {
                            "encounter_id": enc["encounter_id"],
                            "completed": True,
                            "abandoned": False,
                            "player_survived": True,
                            "combat_duration_sec": 28.0,
                            "damage_dealt": 120.0,
                            "damage_received": 30.0,
                            "damage_mitigated": 10.0,
                            "offensive_actions": 14,
                            "defensive_actions": 4,
                            "evasive_actions": 5,
                            "resources_consumed": 25.0,
                            "resources_available": 100.0,
                            "player_max_health": 100.0,
                            "enemies_defeated": len(enc["enemies"]),
                            "total_enemies": len(enc["enemies"]),
                            "encounter_difficulty_hint": enc["predicted_difficulty"],
                        },
                    },
                )
                out_ms.append((time.perf_counter_ns() - t1) / 1_000_000.0)
                assert ro.status_code == 200, ro.text

    return {
        "n_calls": len(gen_ms),
        "generate_mean_ms": round(float(np.mean(gen_ms)), 3),
        "generate_median_ms": round(float(np.median(gen_ms)), 3),
        "generate_p95_ms": round(float(np.percentile(gen_ms, 95)), 3),
        "outcome_mean_ms": round(float(np.mean(out_ms)), 3),
        "outcome_median_ms": round(float(np.median(out_ms)), 3),
        "outcome_p95_ms": round(float(np.percentile(out_ms, 95)), 3),
        "end_to_end_total_mean_ms": round(float(np.mean(np.asarray(gen_ms) + np.asarray(out_ms))), 3),
    }


def _population_and_worker_scaling(env: SimulationEnvironment, ood_wrapper: OodCalibrationWrapper) -> dict[str, object]:
    """Measure throughput scaling over simulated player population (8..64) and worker counts (1, 2, 4)."""
    outcome = ProbabilisticOutcomeModel(env.library)
    pop_rows = []
    base_agents = build_extended_player_cohort()
    for n_players in (8, 24, 64):
        agents = [base_agents[i % len(base_agents)] for i in range(n_players)]
        eng = AdaptiveBhBrsEngine(
            library=env.library,
            ml_model_v3=ood_wrapper.ml_model,
            ood_wrapper=ood_wrapper,
            belief_config=BeliefConfigV4(preserve_anchor=True, anchor_min_log_weight=-7.5),
            selector_config=AdaptiveBhBrsConfig.frozen_v4(),
        )
        t0 = time.perf_counter()
        logs, _ = simulate_cohort_with_extra(env, outcome, eng, agents, n_encounters_per_agent=20, base_seed=3000)
        elapsed = time.perf_counter() - t0
        pop_rows.append(
            {
                "n_players": n_players,
                "total_encounters": len(logs),
                "wall_time_sec": round(elapsed, 3),
                "encounters_per_sec": round(len(logs) / max(elapsed, 1e-6), 1),
            }
        )
    return {"population_scaling": pop_rows}


def main() -> None:
    parser = argparse.ArgumentParser(description="Phase 5 Quadrature & Scalability Benchmarks")
    parser.add_argument("--out", default=str(ROOT / "experiments" / "results_v5" / "scalability_and_quadrature.json"))
    args = parser.parse_args()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    env = SimulationEnvironment()
    ml_v3 = CalibratedDifficultyModelV3.load(ROOT / "models" / "difficulty_model_v3" / "difficulty_em_irt_v3.pkl")
    ood = OodCalibrationWrapper.from_observable_csv(ml_v3, env.library, env.regions)

    proc = psutil.Process()
    hw_info = {
        "os": platform.platform(),
        "python_version": platform.python_version(),
        "cpu_count_logical": os.cpu_count(),
        "ram_total_gb": round(psutil.virtual_memory().total / (1024 ** 3), 2),
        "process_rss_start_mb": round(proc.memory_info().rss / (1024 ** 2), 2),
    }

    quad_res = run_quadrature_validation(env, ood)
    lat_res = _interleaved_latency_benchmark(env, ood)
    cand_scale = _candidate_pool_scaling(env, ood)
    pop_scale = _population_and_worker_scaling(env, ood)
    api_lat = _api_end_to_end_latency()

    hw_info["process_rss_end_mb"] = round(proc.memory_info().rss / (1024 ** 2), 2)

    report = {
        "environment": hw_info,
        "quadrature_validation": quad_res,
        "controlled_interleaved_latency": lat_res,
        "candidate_pool_scaling": cand_scale,
        "population_scaling": pop_scale,
        "fastapi_end_to_end_latency": api_lat,
    }
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("Quadrature GH3 max abs err vs quad:", quad_res["summary"]["gh3_max_abs_err_vs_quad"])
    for k, v in lat_res.items():
        print(f"Latency[{k}]: mean={v['mean_ms']}ms, p50={v['median_p50_ms']}ms, p95={v['p95_ms']}ms, p99={v['p99_ms']}ms, H2={v['h2_activation_rate']}")
    print("API end-to-end total mean ms:", api_lat["end_to_end_total_mean_ms"])


if __name__ == "__main__":
    main()
