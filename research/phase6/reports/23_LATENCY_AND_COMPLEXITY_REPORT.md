# CAPER Phase 6 — Latency, Memory & Complexity Report

**Source Evidence:** `experiments/results_v5/scalability_and_quadrature.json`  
**Environment:** Windows 11 (`10.0.26300`), Python `3.14.7`, Intel 16 logical cores, `7.73 GB` RAM, CPU-only (zero GPU/HPC).

---

## 1. Core Algorithm Microbenchmark vs. Full API Round-Trip

| Mode / Endpoint | Mean (ms) | Median p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Peak `tracemalloc` (MB) | Mean Cand. Evals | $H{=}2$ Rate |
|---|---|---|---|---|---|---|---|---|
| **BRS-EC-Cal ($H{=}1$)** | `3.89` | `2.53` | `9.51` | `10.13` | `43.14` | `3.61` | `21.67` | `0.0%` |
| **Adaptive BH-BRS v0.4** | **`4.28`** | **`2.78`** | **`11.97`** | **`13.31`** | **`14.55`** | `3.70` | `138.13` | `14.17%` |
| **Always $H{=}2$ BH-BRS** | `7.40` | `5.69` | `15.37` | `16.25` | `16.87` | `3.71` | `541.67` | `100.0%` |
| **API `POST /encounter/generate`** | `11.95` | `11.92` | `12.72` | --- | --- | --- | --- | --- |
| **API `POST /encounter/complete`** | `11.73` | `10.48` | `16.90` | --- | --- | --- | --- | --- |
| **Total API Round-Trip** | **`23.68`** | --- | --- | --- | --- | --- | --- | --- |

*Note on real-time suitability:* Between-encounter recomposition does **not** run inside the 60 Hz (`16.67 ms`) rendering loop; it executes asynchronously during room/wave transitions with a soft target budget of `< 50–100 ms`. At `4.28 ms` mean core (`11.97 ms` p95) and `23.68 ms` full HTTP/SQLite round-trip, CAPER satisfies transition-time latency budgets on standard desktop CPUs.

## 2. Scaling Laws & Throughput
- **Candidate Pool Scaling (Uncached, $N \in [15, 240]$):**
  - `N=15`: `H1=2.10 ms`, `H2=3.77 ms` (`1.80x`)
  - `N=30`: `H1=3.45 ms`, `H2=6.08 ms` (`1.76x`)
  - `N=60`: `H1=6.78 ms`, `H2=11.01 ms` (`1.62x`)
  - `N=120`: `H1=12.93 ms`, `H2=20.54 ms` (`1.59x`)
  - `N=240`: `H1=25.20 ms`, `H2=39.47 ms` (`1.57x`)
- **Population Throughput (Single Process):** `185.3 enc/s` (`8` players) $\to$ `190.3 enc/s` (`24`) $\to$ `195.3 enc/s` (`64`).
- **Process RSS:** `230.12 MB` start $\to$ `267.49 MB` end.
