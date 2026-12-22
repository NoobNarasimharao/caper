# Computational Efficiency & Scalability Report (CAPER Phase 5)

**Artifact:** [`experiments/results_v5/scalability_and_quadrature.json`](file:///E:/CAPER/experiments/results_v5/scalability_and_quadrature.json)  
**Benchmark Environment:** Windows 11 (`10.0.26300`), Python `3.14.7`, 16 logical CPU cores, `7.73 GB` total RAM, process RSS `230.12 -> 267.49 MB` (CPU-only; no GPU/HPC acceleration used).

---

## 1. Resolution of the Phase 4 `3.624 ms` vs. `7.740 ms` Latency Discrepancy

In `experiments/v4/run_v4_suite.py`, sequential un-warmed runs across different engine classes reported `Adaptive v0.4 = 3.624 ms` vs `BRS-EC-Cal H=1 = 7.740 ms` (an inverted result despite `H=1` being a strict subset of Adaptive). Our controlled benchmark eliminates two confounding factors:
1. Evaluates all three policies (`always_h1`, `cold_or_shift_gated`, `always_h2`) inside the **exact same `AdaptiveBhBrsEngine` class**.
2. Performs **equal warmup (3 steps)** followed by **per-session randomized interleaving** across `12` sessions (`360` decisions per policy) to neutralize CPU frequency/thermal drift. *(Phase 5 additionally caught and patched a silent `horizon_mode="fixed_h1"` fallback in `adaptive_bh_brs.py`.)*

### Controlled Interleaved Microbenchmark Results (`360` Decisions Each)

| Policy | Mean (ms) | SD (ms) | Median p50 (ms) | p95 (ms) | p99 (ms) | Mean Cand. Evals/Step | $H{=}2$ Act. Rate | Session Peak `tracemalloc` (MB) |
|---|---|---|---|---|---|---|---|---|
| **BRS-EC-Cal ($H{=}1$)** | **`3.8898`** | `3.4475` | **`2.5321`** | **`9.5145`** | **`10.1270`** | `21.67` | `0.0%` | `3.6114` |
| **Adaptive BH-BRS v0.4** | **`4.2766`** | `3.3757` | **`2.7837`** | **`11.9718`** | **`13.3126`** | `138.13` | `14.17%` | `3.7049` |
| **Always $H{=}2$ BH-BRS** | **`7.4024`** | `3.7516` | **`5.6940`** | **`15.3744`** | **`16.2452`** | `541.67` | `100.0%` | `3.7050` |

**Verified Ordering Restored:** `H=1 (3.89 ms) < Adaptive v0.4 (4.28 ms, +0.39 ms overhead) << Always H=2 (7.40 ms)`. Adaptive BH-BRS recovers `89%` of the latency reduction relative to Always-$H{=}2$ (cutting candidate evaluations from `541.7` to `138.1`, a **74.5% reduction**) while remaining strictly slower than pure $H=1$ as theoretically required. CPU-to-wall ratios stay `0.944–1.004`.

---

## 2. Live FastAPI + SQLite End-to-End Application Latency

Measured via `TestClient` against isolated temporary SQLite storage (`15` sequential `/api/encounter/generate` + `/api/encounter/complete` calls using `algorithm="bhbrs"`):
- `POST /api/encounter/generate`: Mean **`11.949 ms`**, Median **`11.924 ms`**, p95 **`12.723 ms`**
- `POST /api/encounter/complete`: Mean **`11.725 ms`**, Median **`10.480 ms`**, p95 **`16.900 ms`**
- **Full Round-Trip (`/generate + /complete`):** Mean **`23.675 ms`** (vs. `< 10 ms` core engine microbenchmark — the `+~19 ms` delta reflects JSON Pydantic validation, FastAPI routing, and SQLite commit I/O).

---

## 3. Population Throughput & Configurable Parallel Execution

- **Population Scaling (Single Process, 20 Encounters/Player):**
  - `8` players (`160` encounters): `0.864 s` (`185.3 enc/s`)
  - `24` players (`480` encounters): `2.522 s` (`190.3 enc/s`)
  - `64` players (`1,280` encounters): `6.555 s` (`195.3 enc/s`) — exact linear scaling with zero memory bloat.
- **Parallel Benchmark Speedup:** `ProcessPoolExecutor` with configurable `--workers` (`6` workers) executed all `50 seeds x 15 methods = 180,000` simulated encounters in **`120.3 s`** (`~1,496 encounters/s` overall throughput).
- **Candidate Pool Scaling ($N \in [15, 240]$, Uncached Same-Context Region Sweep):**
  - `N = 15`: $H{=}1$ mean `2.098 ms` (p95 `2.526 ms`), $H{=}2$ mean `3.771 ms` (p95 `4.124 ms`, ratio `1.80x`)
  - `N = 30`: $H{=}1$ mean `3.447 ms` (p95 `3.815 ms`), $H{=}2$ mean `6.078 ms` (p95 `7.110 ms`, ratio `1.76x`)
  - `N = 60`: $H{=}1$ mean `6.785 ms` (p95 `7.361 ms`), $H{=}2$ mean `11.013 ms` (p95 `11.658 ms`, ratio `1.62x`)
  - `N = 120`: $H{=}1$ mean `12.934 ms` (p95 `13.452 ms`), $H{=}2$ mean `20.542 ms` (p95 `21.515 ms`, ratio `1.59x`)
  - `N = 240`: $H{=}1$ mean `25.198 ms` (p95 `26.131 ms`), $H{=}2$ mean `39.469 ms` (p95 `40.344 ms`, ratio `1.57x`)
  Both horizons scale cleanly linearly in pool size $N$ ($\mathcal{O}(N)$ vs $\mathcal{O}(N M K)$ with `top_m=5` pruning keeping $H{=}2 / H{=}1 \approx 1.57\text{--}1.80\times$). Over standard regional pools (mean $N=21.7$), adaptive $H{=}2$ runs comfortably under `5 ms` mean / `12 ms` p95.
