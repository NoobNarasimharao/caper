"""Versioned Validated Psychometric & Exploratory Questionnaires for CAPER Human Study.

Instruments:
  1. Flow Short Scale (FSS; Rheinberg, Vollmeyer, & Engeser, 2003) — 16 items, 9-pt Likert.
     Free for non-commercial academic research with attribution; verbatim wording preserved.
  2. Intrinsic Motivation Inventory (IMI; Ryan & Deci / selfdeterminationtheory.org) —
     Interest/Enjoyment (5), Perceived Competence (4), Pressure/Tension (4), 7-pt Likert.
     Free for non-commercial academic research without special permission.
  3. Researcher-Created Exploratory Items & Neutral Post-Study Comparison — cleanly tagged
     `researcher_created_exploratory` and separated from validated instruments.
"""

from __future__ import annotations

from typing import Any

QUESTIONNAIRE_SCHEMA_VERSION = "caper-q-v1.0"

QUESTIONNAIRE_DEFINITIONS: dict[str, dict[str, Any]] = {
    "background_pre": {
        "questionnaire_id": "background_pre",
        "version": QUESTIONNAIRE_SCHEMA_VERSION,
        "title": "Playtest Experience Background (Anonymous)",
        "source_type": "researcher_created_exploratory",
        "citation": "Non-PII demographic/gaming familiarity baseline.",
        "instructions": "Please answer a few brief background questions before starting the controls tutorial.",
        "items": [
            {
                "id": "bg_hours_week",
                "prompt": "Approximately how many hours per week do you play action or adventure video games?",
                "type": "choice",
                "options": ["0 hours", "1-3 hours", "4-10 hours", "11-20 hours", "21+ hours"],
                "required": True,
            },
            {
                "id": "bg_action_rpg_familiarity",
                "prompt": "How familiar are you with third-person melee/dodge action combat games?",
                "type": "likert",
                "min": 1,
                "max": 7,
                "min_label": "Not at all familiar",
                "max_label": "Very familiar",
                "required": True,
            },
            {
                "id": "bg_mouse_kb_comfort",
                "prompt": "How comfortable are you playing 3D games with mouse and keyboard (WASD + Mouse)?",
                "type": "likert",
                "min": 1,
                "max": 7,
                "min_label": "Not comfortable",
                "max_label": "Very comfortable",
                "required": True,
            },
        ],
    },
    "per_encounter_brief": {
        "questionnaire_id": "per_encounter_brief",
        "version": QUESTIONNAIRE_SCHEMA_VERSION,
        "title": "Quick Encounter Check",
        "source_type": "researcher_created_exploratory",
        "citation": "Neutral single-item challenge probe (pilot-gated).",
        "instructions": "Rate the encounter you just finished before continuing.",
        "items": [
            {
                "id": "enc_perceived_challenge",
                "prompt": "How challenging did that encounter feel for you right now?",
                "type": "likert",
                "min": 1,
                "max": 7,
                "min_label": "Far too easy",
                "mid_label": "Just right",
                "max_label": "Far too hard",
                "required": True,
            }
        ],
    },
    "post_block_fss_imi": {
        "questionnaire_id": "post_block_fss_imi",
        "version": QUESTIONNAIRE_SCHEMA_VERSION,
        "title": "Post-Block Gameplay Experience Survey",
        "source_type": "mixed_validated_plus_exploratory",
        "citation": (
            "FSS items 1-16: Rheinberg, Vollmeyer, & Engeser (2003); "
            "IMI subscales: selfdeterminationtheory.org; exploratory items labeled separately."
        ),
        "instructions": "Please rate your experience during the session block you just completed.",
        "items": [
            # FSS 1..13 (1=Not at all .. 9=Very much)
            {"id": "fss_1", "subscale": "fss_absorption", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I feel just the right amount of challenge.", "required": True},
            {"id": "fss_2", "subscale": "fss_fluency", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "My thoughts/activities run fluidly and smoothly.", "required": True},
            {"id": "fss_3", "subscale": "fss_absorption", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I do not notice time passing.", "required": True},
            {"id": "fss_4", "subscale": "fss_fluency", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I have no difficulty concentrating.", "required": True},
            {"id": "fss_5", "subscale": "fss_fluency", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "My mind is completely clear.", "required": True},
            {"id": "fss_6", "subscale": "fss_absorption", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I am totally absorbed in what I am doing.", "required": True},
            {"id": "fss_7", "subscale": "fss_fluency", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "The right thoughts/movements occur of their own accord.", "required": True},
            {"id": "fss_8", "subscale": "fss_fluency", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I know what I have to do each step of the way.", "required": True},
            {"id": "fss_9", "subscale": "fss_fluency", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I feel that I have everything under control.", "required": True},
            {"id": "fss_10", "subscale": "fss_absorption", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I am completely lost in thought.", "required": True},
            {"id": "fss_11", "subscale": "fss_worry", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "Something important to me is at stake here.", "required": True},
            {"id": "fss_12", "subscale": "fss_worry", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I must not make any mistakes here.", "required": True},
            {"id": "fss_13", "subscale": "fss_worry", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "prompt": "I am worried about failing.", "required": True},
            # FSS 14..16 demands-skill fit (1=Too low .. 5=Just right .. 9=Too high)
            {"id": "fss_14", "subscale": "fss_balance", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "min_label": "Too low", "mid_label": "Just right", "max_label": "Too high", "prompt": "Compared to all other activities I pursue, this activity's difficulty is:", "required": True},
            {"id": "fss_15", "subscale": "fss_balance", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "min_label": "Too low", "mid_label": "Just right", "max_label": "Too high", "prompt": "I think that my competence in this area is:", "required": True},
            {"id": "fss_16", "subscale": "fss_balance", "source_type": "validated_instrument", "instrument": "FSS", "type": "likert", "min": 1, "max": 9, "min_label": "Easy", "mid_label": "Just right", "max_label": "Difficult", "prompt": "For me personally, the current demands are:", "required": True},
            # IMI Interest/Enjoyment, Competence, Pressure (1=Not at all true .. 7=Very true)
            {"id": "imi_enjoy_1", "subscale": "imi_enjoyment", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I enjoyed doing this activity very much.", "required": True},
            {"id": "imi_enjoy_2", "subscale": "imi_enjoyment", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "This activity was fun to do.", "required": True},
            {"id": "imi_enjoy_3_r", "subscale": "imi_enjoyment", "reverse": True, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I thought this was a boring activity.", "required": True},
            {"id": "imi_enjoy_4", "subscale": "imi_enjoyment", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I would describe this activity as very interesting.", "required": True},
            {"id": "imi_enjoy_5", "subscale": "imi_enjoyment", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "While I was doing this activity, I was thinking about how much I enjoyed it.", "required": True},
            {"id": "imi_comp_1", "subscale": "imi_competence", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I think I am pretty good at this activity.", "required": True},
            {"id": "imi_comp_2", "subscale": "imi_competence", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I was satisfied with my performance at this task.", "required": True},
            {"id": "imi_comp_3_r", "subscale": "imi_competence", "reverse": True, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "This was an activity that I couldn't do very well.", "required": True},
            {"id": "imi_comp_4", "subscale": "imi_competence", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "After working at this activity for awhile, I felt pretty competent.", "required": True},
            {"id": "imi_press_1", "subscale": "imi_pressure", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I felt very tense while doing this activity.", "required": True},
            {"id": "imi_press_2", "subscale": "imi_pressure", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I was anxious while working on this task.", "required": True},
            {"id": "imi_press_3_r", "subscale": "imi_pressure", "reverse": True, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I felt relaxed while doing these encounters.", "required": True},
            {"id": "imi_press_4", "subscale": "imi_pressure", "reverse": False, "source_type": "validated_instrument", "instrument": "IMI", "type": "likert", "min": 1, "max": 7, "prompt": "I felt pressured while doing this.", "required": True},
            # Exploratory neutral items (1-7 Likert)
            {"id": "exp_fairness", "subscale": "exploratory", "source_type": "researcher_created_exploratory", "type": "likert", "min": 1, "max": 7, "prompt": "The combat difficulty during this session block felt fair and reasonable.", "required": True},
            {"id": "exp_variety", "subscale": "exploratory", "source_type": "researcher_created_exploratory", "type": "likert", "min": 1, "max": 7, "prompt": "The enemy groups across encounters in this block felt varied and distinct.", "required": True},
            {"id": "exp_mental_effort", "subscale": "exploratory", "source_type": "researcher_created_exploratory", "type": "likert", "min": 1, "max": 7, "prompt": "How much mental effort did this block require?", "required": True},
            {"id": "exp_perceived_challenge", "subscale": "exploratory", "source_type": "researcher_created_exploratory", "type": "likert", "min": 1, "max": 7, "min_label": "Far too easy", "mid_label": "Just right", "max_label": "Far too hard", "prompt": "Overall, how challenging was this session block?", "required": True},
        ],
    },
    "final_comparison": {
        "questionnaire_id": "final_comparison",
        "version": QUESTIONNAIRE_SCHEMA_VERSION,
        "title": "Post-Study Comparison (Neutral Order Labels)",
        "source_type": "researcher_created_exploratory",
        "citation": "Non-leading preference & qualitative feedback.",
        "instructions": "Thinking back across the three gameplay blocks (Part 1, Part 2, and Part 3), please share your overall comparison.",
        "items": [
            {
                "id": "preferred_block",
                "prompt": "Which gameplay block did you prefer overall?",
                "type": "choice",
                "options": ["Part 1", "Part 2", "Part 3", "No preference"],
                "required": True,
            },
            {
                "id": "easiest_to_hardest_notice",
                "prompt": "Did any block noticeably stand out in how encounters adapted to you, and why? (Optional)",
                "type": "text",
                "max_length": 1200,
                "required": False,
            },
            {
                "id": "technical_issues_note",
                "prompt": "Did you experience any lag, bug, or confusing instruction during the session? (Optional)",
                "type": "text",
                "max_length": 800,
                "required": False,
            },
        ],
    },
}


def validate_and_score_questionnaire(questionnaire_id: str, responses: dict[str, Any]) -> dict[str, Any]:
    """Validate response bounds/completeness strictly and compute psychometric subscales."""
    schema = QUESTIONNAIRE_DEFINITIONS.get(questionnaire_id)
    if schema is None:
        raise ValueError(f"Unknown questionnaire_id {questionnaire_id!r}.")

    validated_clean: dict[str, Any] = {}
    for item in schema["items"]:
        iid = item["id"]
        val = responses.get(iid)
        if item.get("required") and (val is None or (isinstance(val, str) and not val.strip())):
            raise ValueError(f"Missing required questionnaire item {iid!r}.")
        if val is None:
            continue
        itype = item["type"]
        if itype == "likert":
            try:
                num = int(val)
            except (TypeError, ValueError) as exc:
                raise ValueError(f"Likert item {iid!r} must be integer, got {val!r}.") from exc
            if num < int(item["min"]) or num > int(item["max"]):
                raise ValueError(f"Likert item {iid!r} out of range [{item['min']}, {item['max']}]: {num}.")
            validated_clean[iid] = num
        elif itype == "choice":
            if str(val) not in item["options"]:
                raise ValueError(f"Choice item {iid!r} invalid option {val!r}; allowed={item['options']}.")
            validated_clean[iid] = str(val)
        elif itype == "text":
            txt = str(val).strip()
            max_len = int(item.get("max_length", 1000))
            if len(txt) > max_len:
                raise ValueError(f"Text item {iid!r} exceeds {max_len} characters.")
            validated_clean[iid] = txt

    subscales: dict[str, Any] = {}
    if questionnaire_id == "post_block_fss_imi":
        fluency_vals = [validated_clean[k] for k in ("fss_2", "fss_4", "fss_5", "fss_7", "fss_8", "fss_9")]
        absorp_vals = [validated_clean[k] for k in ("fss_1", "fss_3", "fss_6", "fss_10")]
        worry_vals = [validated_clean[k] for k in ("fss_11", "fss_12", "fss_13")]
        bal_vals = [validated_clean[k] for k in ("fss_14", "fss_15")]
        subscales["fss_fluency"] = round(sum(fluency_vals) / len(fluency_vals), 4)
        subscales["fss_absorption"] = round(sum(absorp_vals) / len(absorp_vals), 4)
        subscales["fss_flow_composite"] = round((sum(fluency_vals) + sum(absorp_vals)) / 10.0, 4)
        subscales["fss_worry"] = round(sum(worry_vals) / len(worry_vals), 4)
        bal_raw = sum(bal_vals) / len(bal_vals)
        subscales["fss_balance_raw"] = round(bal_raw, 4)
        subscales["fss_balance_deviation"] = round(abs(bal_raw - 5.0), 4)

        for sub_key in ("imi_enjoyment", "imi_competence", "imi_pressure"):
            vals = []
            for item in schema["items"]:
                if item.get("subscale") == sub_key:
                    raw = validated_clean[item["id"]]
                    vals.append((8 - raw) if item.get("reverse") else raw)
            subscales[sub_key] = round(sum(vals) / len(vals), 4)

        subscales["exploratory"] = {
            "fairness": validated_clean["exp_fairness"],
            "variety": validated_clean["exp_variety"],
            "mental_effort": validated_clean["exp_mental_effort"],
            "perceived_challenge": validated_clean["exp_perceived_challenge"],
        }

    return {"clean_responses": validated_clean, "subscales": subscales}
