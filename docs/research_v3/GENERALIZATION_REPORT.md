# Out-of-Distribution Generalization Report (`Exp F`)

This report evaluates whether Phase 3 `BH-BRS` (`v0.3.0`) generalizes without oracle `true_skill` labels across: (1) mismatched simulator strain physics & target curves (`DecoupledOutcomeModelV3`), (2) completely unseen player profiles, and (3) an expanded 6-archetype world catalog & unseen region (`frostpeak_citadel`).

---

## 1. Decoupled Simulator Transfer (`30` Seeds Each, `7,200` Encounters/Method)

### Regime F1: Shifted Linear Target (`0.25 + 0.58 * skill`, Decoupled Strain Weights `[0.50, 0.22, 0.16, 0.28]`, `52s` norm)

| Method | Mismatch | Cold Mismatch | Overload | Fallback Rate | Skill MAE | CI95 Cov (Width) | Unique/P |
|---|---|---|---|---|---|---|---|
| `Continuous DDA` | `0.2317` | `0.2482` | `0.0854` | `—` | `0.2609` | `0.6035 (0.4949)` | `9.992` |
| `BRS-EC v0.2` *(Oracle ML)* | `0.1944` | `0.2240` | `0.0304` | `—` | `0.0697` | `1.0000 (0.5674)` | `10.446` |
| `BRS-EC-Cal H=1` | `0.2120` | `0.2464` | `0.0546` | `0.0117` | `0.0804` | `0.9138 (0.4668)` | `10.654` |
| **`BH-BRS H=2`** | **`0.2118`** | **`0.2361`** | `0.0586` | **`0.0122`** | **`0.0759`** | **`0.9222 (0.4593)`** | `10.537` |

### Regime F2: Non-Linear Sigmoid Target Curve (Unknown S-Curve Preference)

| Method | Mismatch | Cold Mismatch | Overload | Fallback Rate | Skill MAE | CI95 Cov |
|---|---|---|---|---|---|---|
| `Continuous DDA` | `0.2511` | `0.2676` | `0.1017` | `—` | `0.2609` | `0.6035` |
| `BRS-EC v0.2` *(Oracle ML)* | `0.2006` | `0.2385` | `0.0225` | `—` | `0.0697` | `1.0000` |
| `BRS-EC-Cal H=1` | **`0.2172`** | `0.2505` | `0.0682` | `0.0117` | `0.0804` | `0.9138` |
| `BH-BRS H=2` | `0.2179` | **`0.2410`** | `0.0704` | `0.0122` | **`0.0759`** | **`0.9222`** |

**Observation:** Both `v0.3.0` variants beat `Continuous DDA` cleanly across mismatched strain weights and unknown non-linear target curves. Again, `BH-BRS H=2` lowers `skill_mae` (`0.0804 -> 0.0759`), improves cold-start alignment (`0.2464 -> 0.2361` / `0.2505 -> 0.2410`), and sharpens/improves CI coverage (`92.22%` vs `91.38%`). Notice `BRS-EC v0.2`'s oracle-trained `MLDifficultyModel` stays lower on mismatch (`0.1944`/`0.2006`) on the seen `A–H` archetypes, whereas fallback-free safety holds at `98.8%` for `BH-BRS`.

---

## 2. Unseen 6-Player Cohort (`GlassCannon`, `TacticalTurtle`, `HighNoiseNovice`, `VeteranAllRounder`, `EvasiveStriker`, `Speedrunner`) on Decoupled Simulator (`15` Seeds)

| Method | Mismatch | Cold Mismatch | Flow Hit | Overload | Skill MAE | CI95 Cov (Width) |
|---|---|---|---|---|---|---|
| `BRS-EC v0.2` *(Oracle ML)* | `0.2338` | `0.2658` | `0.3037` | **`0.0514`** | `0.0904` | `0.9991 (0.6390)` |
| `BRS-EC-Cal H=1` | `0.2332` | `0.2641` | `0.3319` | `0.0630` | `0.0727` | `0.9681 (0.4893)` |
| **`BH-BRS H=2`** | **`0.2326`** | **`0.2586`** | **`0.3343`** | `0.0653` | **`0.0702`** | **`0.9736 (0.4867)`** |

**Crucial Finding:** When evaluated on **completely unseen player archetypes AND decoupled combat physics**, **non-circular `BH-BRS H=2` outperforms oracle-trained `BRS-EC v0.2`** across full mismatch (`0.2326` vs `0.2338`), cold-start mismatch (`0.2586` vs `0.2658`), flow-hit rate (`33.43%` vs `30.37%`), skill MAE (`0.0702` vs `0.0904`, **`-22.3%` error reduction!**), and credible interval sharpness (`0.4867` vs `0.6390` width)!

---

## 3. Expanded 6-Archetype Catalog & Unseen Region (`frostpeak_citadel`, Zero ML Model, `10` Seeds)

| Method | Mismatch | Cold Mismatch | Overload | Skill MAE | CI95 Cov | Unique/P |
|---|---|---|---|---|---|---|
| `BRS-EC v0.2 (Unseen Catalog)` | `0.2742` | `0.2921` | **`0.0517`** | `0.1800` | **`0.7417`** | **`11.283`** |
| `BH-BRS v0.3 (Unseen Catalog)` | **`0.2693`** | **`0.2687`** | `0.1083` | **`0.1748`** | `0.6617` | `8.250` |

**Honest Limitation Found:** When operating *without* any fitted surrogate (`ml_model_v3=None`) on brand-new enemy archetypes (`pyromancer`, `warden`), our static linear heuristic `tot_std = 0.085` under-covers uncertainty (`66.17%`) and permits higher overload (`10.83%`), demonstrating that new content expansions should undergo brief automated beta rollout + EM-IRT calibration before production gating.
