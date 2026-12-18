# Questionnaire Selection, Psychometric Verification & Licensing

All human-study questionnaires are strictly stored in versioned config (`questionnaire_definitions`) and cleanly tagged by **source type**: `validated_instrument` vs. `researcher_created_exploratory`.

---

## 1. Selected Validated Instruments

### A. Flow Short Scale (FSS — Rheinberg, Vollmeyer & Engeser, 2003)
- **Constructs Measured:** Subjective Flow experience (*Fluency of Performance*, *Absorption by Activity*), Worry check, and perceived *Challenge–Skill Demands Balance*.
- **Items & Anchors:** 16 items total (`1–13` rated on 7-point or original 9-point `1 = Not at all` to `9 = Very much` scale — CAPER standardizes on the canonical 9-point scale for `1–13` and original 9-point bipolar items `14–16`, e.g., `too low .. just right .. too high` where `5` represents perceived challenge–skill equilibrium).
- **Subscales:**
  - *Fluency* (6 items: 2, 4, 5, 7, 8, 9)
  - *Absorption* (4 items: 1, 3, 6, 10)
  - *Flow Composite* (10 items: mean of items `1..10`)
  - *Demands–Skill Balance Deviation* (`|mean(item_14, item_15) - 5.0|` for challenge–skill fit).
- **Reliability Baseline:** Published literature reports internal consistency Cronbach's $\alpha \approx 0.90$ across fluency/absorption items.
- **Licensing & Attribution:** Free to use in non-commercial academic research with full citation (`Rheinberg, F., Vollmeyer, R., & Engeser, S., 2003`); commercial redistribution remains restricted by Hogrefe. Original item wording is preserved verbatim without modification in formal administration.

### B. Intrinsic Motivation Inventory (IMI — Ryan & Deci / Self-Determination Theory)
- **Selected Subscales (13 items total on `1 = Not at all true` to `7 = Very true`):**
  1. *Interest / Enjoyment* (5 items; 1 reverse-scored `(R)`).
  2. *Perceived Competence* (4 items; 1 reverse-scored `(R)`).
  3. *Pressure / Tension* (4 items; 1 reverse-scored `(R)`, indexing frustration/overload stress).
- **Licensing & Attribution:** Official SDT documentation (`selfdeterminationtheory.org`) grants permission for non-commercial academic research without requiring separate written authorization, while prohibiting commercial use without explicit permission.

---

## 2. Researcher-Created Exploratory & Neutral Post-Block / Per-Encounter Items

Separated cleanly from validated subscales in schema and scoring:

1. **Brief Per-Encounter Perceived Challenge Item (1–7 single tap after encounter completion, configurable on/off during pilot):**  
   - *Neutral prompt:* `"How challenging did that encounter feel for you right now?"` (`1 = Far too easy`, `4 = Just right`, `7 = Far too hard`).
   - *Pilot Gate:* Monitored during pilot testing for disruption/fatigue; retained in formal study only if median response time $\le 4\text{ s}$ and pilot participants report minimal immersion interruption.
2. **Post-Block Exploratory Items (`1–7` Likert, non-leading wording):**
   - *Perceived Encounter Variety:* `"The enemy groups across this session block felt varied and distinct."`
   - *Perceived Fairness:* `"The difficulty progression during this block felt fair and reasonable."`
   - *Perceived Mental Effort:* `"How much mental effort was required to handle this session block?"`
3. **Final Study Comparison & Background Questionnaire:**
   - Pre-study demographics/gaming background (`hours/week`, action-RPG familiarity, controller/mouse comfort) — no PII (no name, email, IP, or precise age DOB).
   - Post-study forced preference (`Phase A / B / C / No preference`) using purely neutral labels + optional open-ended feedback asking why, with zero mention of AI algorithms or expected winners.
