# Counterbalancing & Condition Isolation Protocol

## 1. Six-Order Balanced Latin-Square Assignment

All three experimental conditions use neutral participant-facing identifiers:
- `Condition_A` -> **Phase Alpha** (`continuous_dda` — Conventional Scalar Dynamic Difficulty Adjustment)
- `Condition_B` -> **Phase Beta** (`brsec_cal` — `BRS-EC-Cal` Matched `H=1` Control)
- `Condition_C` -> **Phase Gamma** (`frozen_bh_brs` — Frozen Phase 4 `BH-BRS` / Adaptive Horizon)

Because 3 conditions permit $3! = 6$ complete permutations, participants are pre-assigned via reproducible stratified round-robin / deterministic block-randomization per cohort block of 6:
1. `ABC`
2. `ACB`
3. `BAC`
4. `BCA`
5. `CAB`
6. `CBA`

Within each block of 6 enrolled session slots (`k % 6`), a deterministic permutation seeded by study configuration `assignment_seed` shuffles the 6 permutations so every consecutive cohort of 6 participants balances **first-order position** (2 in Pos 1, 2 in Pos 2, 2 in Pos 3) and **immediate sequential carryover transitions** ($A \to B$, $B \to A$, etc.).

---

## 2. Safeguards Against Assignment Bias & Carryover Transfer

1. **Pre-Session Immutable Assignment:** The condition order is generated at `POST /api/study/session/create` before any gameplay telemetry exists and is never reordered based on observed participant skill, tutorial metrics, or performance.
2. **Strict Condition State Isolation:**
   - Calling `POST /api/study/session/{session_id}/block/start` creates an **isolated synthetic engine player slot** (`{session_id}__block_{block_index}_{condition_id}`), resetting:
     - Bayesian skill & playstyle belief state (`BeliefStateV3`/`V4` re-initialized to prior `P_0`),
     - Continuous DDA scalar EMA state,
     - `WorldContext` recent encounter history (`history = []`),
     - Player health (`100 HP`) and stamina (`100`) in Unity (`PlayerController.ResetForEncounter()`).
   - Tutorial and Practice sessions run against a completely separate local non-adaptive practice mode and **never** seed or warm-start experimental blocks.
3. **Mandatory Inter-Block Rest & Reset:** A timed minimum rest break (`>= 30 s` configurable, opt-in continue after cooldown) separates adjacent experimental blocks to reduce fatigue and residual arousal carryover.
4. **Blinding:**
   - Unity participant HUD and dialogs display only `"Session Part 1 of 3"`, `"Session Part 2 of 3"`, `"Session Part 3 of 3"`, with F3 research debug telemetry disabled (`allowDebugOverlay = false`).
   - Backend admin outcome comparisons support `formal_collection_enabled` + `hide_comparative_outcomes_during_collection` blinding safeguards to prevent premature peeking and optional stopping.
