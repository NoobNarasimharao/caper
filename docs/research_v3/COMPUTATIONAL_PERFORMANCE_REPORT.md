# Computational Performance Report (`Exp I`)

**Hardware & Software Environment:**
- **OS:** `Windows-11-10.0.26300-SP0`
- **CPU:** `Intel64 Family 6 Model 186 Stepping 2, GenuineIntel`
- **Python:** `3.14.7` (virtual environment `e:\CAPER\.venv`)
- **Measurement Protocol:** `400` interleaved generation + telemetry update calls across all 4 canonical world regions (`single-threaded CPU`, uninstrumented `time.perf_counter_ns()` timing), plus `40`-call peak heap tracking via `tracemalloc`.

---

## 1. Decision Latency & Memory Overhead (`400` Encounters)

| Method | Mean Latency (ms) | Median Latency (ms) | p95 Latency (ms) | Max Latency (ms) | Peak Memory (KB) |
|---|---|---|---|---|---|
| `BRS-EC (v0.2.0)` | `2.913` | `1.910` | `6.590` | `7.835` | `1,866.20` |
| `BRS-EC-Cal (H=1 Control v0.3.0)` | `3.054` | `2.140` | `6.908` | `7.974` | `3,754.47` |
| **`BH-BRS (H=2 Proposed v0.3.0)`** | **`6.557`** | **`5.046`** | **`12.388`** | **`13.114`** | `3,773.49` |

*(Across 30-seed full simulation logs in `Exp D`, per-call mean latency was `3.483 ms` for `BRS-EC v0.2`, `3.533 ms` for `BRS-EC-Cal H=1`, and `6.989 ms` for `BH-BRS H=2`.)*

---

## 2. Candidate Pool Scaling (`rocky_mountains`, Cache Disabled)

Measuring worst-case uncached selection time as candidate catalog size $|E|$ scales (`30` calls/size):

| Candidate Pool Size $|E_{\text{valid}}|$ | Mean Uncached Latency (`BH-BRS H=2`, ms) |
|---|---|
| `15` candidates | `3.066 ms` |
| `57` candidates *(actual max canonical region size)* | `10.117 ms` |
| `114` candidates *(2× catalog stress test)* | `18.135 ms` |
| `228` candidates *(4× catalog stress test)* | `33.061 ms` |

---

## 3. Real-Time Feasibility Assessment

- Open-world ambient encounter recomposition triggers **between** discrete combat encounters (every `15–45 seconds` of play), not per-frame.
- `BH-BRS H=2` (`6.557 ms` mean, `12.388 ms` p95) stays comfortably under even a strict **single 60 FPS frame budget (`16.67 ms`)** on standard CPU hardware and adds only `~3.5 ms` compared to `H=1` (`~10%` of FastAPI's total HTTP + SQLite persistence round-trip `~33.5 ms` measured in `caper.db`).
- Peak memory overhead is `3.77 MB` (`3,773 KB`), negligible for desktop/console targets.
