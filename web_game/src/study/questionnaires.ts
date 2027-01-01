/** Exact verbatim port of api/study_questionnaires.py (FSS-16, IMI-13, Background, Per-Encounter, Final Comparison). */

export const QUESTIONNAIRE_SCHEMA_VERSION = 'caper-q-v1.0';

export interface QuestionnaireItem {
  id: string;
  prompt: string;
  type: 'likert' | 'choice' | 'text';
  required: boolean;
  subscale?: string;
  source_type?: string;
  instrument?: string;
  reverse?: boolean;
  min?: number;
  max?: number;
  min_label?: string;
  mid_label?: string;
  max_label?: string;
  options?: string[];
  max_length?: number;
}

export interface QuestionnaireSchema {
  questionnaire_id: string;
  version: string;
  title: string;
  source_type: string;
  citation: string;
  instructions: string;
  items: QuestionnaireItem[];
}

export const QUESTIONNAIRE_DEFINITIONS: Record<string, QuestionnaireSchema> = {
  background_pre: {
    questionnaire_id: 'background_pre',
    version: QUESTIONNAIRE_SCHEMA_VERSION,
    title: 'Playtest Experience Background (Anonymous)',
    source_type: 'researcher_created_exploratory',
    citation: 'Non-PII demographic/gaming familiarity baseline.',
    instructions: 'Please answer a few brief background questions before starting the controls tutorial.',
    items: [
      {
        id: 'bg_hours_week',
        prompt: 'Approximately how many hours per week do you play action or adventure video games?',
        type: 'choice',
        options: ['0 hours', '1-3 hours', '4-10 hours', '11-20 hours', '21+ hours'],
        required: true,
      },
      {
        id: 'bg_action_rpg_familiarity',
        prompt: 'How familiar are you with third-person melee/dodge action combat games?',
        type: 'likert',
        min: 1,
        max: 7,
        min_label: 'Not at all familiar',
        max_label: 'Very familiar',
        required: true,
      },
      {
        id: 'bg_mouse_kb_comfort',
        prompt: 'How comfortable are you playing 3D games with mouse and keyboard (WASD + Mouse)?',
        type: 'likert',
        min: 1,
        max: 7,
        min_label: 'Not comfortable',
        max_label: 'Very comfortable',
        required: true,
      },
    ],
  },
  per_encounter_brief: {
    questionnaire_id: 'per_encounter_brief',
    version: QUESTIONNAIRE_SCHEMA_VERSION,
    title: 'Quick Encounter Check',
    source_type: 'researcher_created_exploratory',
    citation: 'Neutral single-item challenge probe (pilot-gated).',
    instructions: 'Rate the encounter you just finished before continuing.',
    items: [
      {
        id: 'enc_perceived_challenge',
        prompt: 'How challenging did that encounter feel for you right now?',
        type: 'likert',
        min: 1,
        max: 7,
        min_label: 'Far too easy',
        mid_label: 'Just right',
        max_label: 'Far too hard',
        required: true,
      },
    ],
  },
  post_block_fss_imi: {
    questionnaire_id: 'post_block_fss_imi',
    version: QUESTIONNAIRE_SCHEMA_VERSION,
    title: 'Post-Block Gameplay Experience Survey',
    source_type: 'mixed_validated_plus_exploratory',
    citation: 'FSS items 1-16: Rheinberg, Vollmeyer, & Engeser (2003); IMI subscales: selfdeterminationtheory.org; exploratory items labeled separately.',
    instructions: 'Please rate your experience during the session block you just completed.',
    items: [
      { id: 'fss_1', subscale: 'fss_absorption', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I feel just the right amount of challenge.', required: true },
      { id: 'fss_2', subscale: 'fss_fluency', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'My thoughts/activities run fluidly and smoothly.', required: true },
      { id: 'fss_3', subscale: 'fss_absorption', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I do not notice time passing.', required: true },
      { id: 'fss_4', subscale: 'fss_fluency', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I have no difficulty concentrating.', required: true },
      { id: 'fss_5', subscale: 'fss_fluency', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'My mind is completely clear.', required: true },
      { id: 'fss_6', subscale: 'fss_absorption', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I am totally absorbed in what I am doing.', required: true },
      { id: 'fss_7', subscale: 'fss_fluency', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'The right thoughts/movements occur of their own accord.', required: true },
      { id: 'fss_8', subscale: 'fss_fluency', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I know what I have to do each step of the way.', required: true },
      { id: 'fss_9', subscale: 'fss_fluency', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I feel that I have everything under control.', required: true },
      { id: 'fss_10', subscale: 'fss_absorption', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I am completely lost in thought.', required: true },
      { id: 'fss_11', subscale: 'fss_worry', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'Something important to me is at stake here.', required: true },
      { id: 'fss_12', subscale: 'fss_worry', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I must not make any mistakes here.', required: true },
      { id: 'fss_13', subscale: 'fss_worry', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, prompt: 'I am worried about failing.', required: true },
      { id: 'fss_14', subscale: 'fss_balance', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, min_label: 'Too low', mid_label: 'Just right', max_label: 'Too high', prompt: "Compared to all other activities I pursue, this activity's difficulty is:", required: true },
      { id: 'fss_15', subscale: 'fss_balance', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, min_label: 'Too low', mid_label: 'Just right', max_label: 'Too high', prompt: 'I think that my competence in this area is:', required: true },
      { id: 'fss_16', subscale: 'fss_balance', source_type: 'validated_instrument', instrument: 'FSS', type: 'likert', min: 1, max: 9, min_label: 'Easy', mid_label: 'Just right', max_label: 'Difficult', prompt: 'For me personally, the current demands are:', required: true },
      { id: 'imi_enjoy_1', subscale: 'imi_enjoyment', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I enjoyed doing this activity very much.', required: true },
      { id: 'imi_enjoy_2', subscale: 'imi_enjoyment', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'This activity was fun to do.', required: true },
      { id: 'imi_enjoy_3_r', subscale: 'imi_enjoyment', reverse: true, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I thought this was a boring activity.', required: true },
      { id: 'imi_enjoy_4', subscale: 'imi_enjoyment', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I would describe this activity as very interesting.', required: true },
      { id: 'imi_enjoy_5', subscale: 'imi_enjoyment', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'While I was doing this activity, I was thinking about how much I enjoyed it.', required: true },
      { id: 'imi_comp_1', subscale: 'imi_competence', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I think I am pretty good at this activity.', required: true },
      { id: 'imi_comp_2', subscale: 'imi_competence', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I was satisfied with my performance at this task.', required: true },
      { id: 'imi_comp_3_r', subscale: 'imi_competence', reverse: true, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: "This was an activity that I couldn't do very well.", required: true },
      { id: 'imi_comp_4', subscale: 'imi_competence', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'After working at this activity for awhile, I felt pretty competent.', required: true },
      { id: 'imi_press_1', subscale: 'imi_pressure', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I felt very tense while doing this activity.', required: true },
      { id: 'imi_press_2', subscale: 'imi_pressure', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I was anxious while working on this task.', required: true },
      { id: 'imi_press_3_r', subscale: 'imi_pressure', reverse: true, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I felt relaxed while doing these encounters.', required: true },
      { id: 'imi_press_4', subscale: 'imi_pressure', reverse: false, source_type: 'validated_instrument', instrument: 'IMI', type: 'likert', min: 1, max: 7, prompt: 'I felt pressured while doing this.', required: true },
      { id: 'exp_fairness', subscale: 'exploratory', source_type: 'researcher_created_exploratory', type: 'likert', min: 1, max: 7, prompt: 'The combat difficulty during this session block felt fair and reasonable.', required: true },
      { id: 'exp_variety', subscale: 'exploratory', source_type: 'researcher_created_exploratory', type: 'likert', min: 1, max: 7, prompt: 'The enemy groups across encounters in this block felt varied and distinct.', required: true },
      { id: 'exp_mental_effort', subscale: 'exploratory', source_type: 'researcher_created_exploratory', type: 'likert', min: 1, max: 7, prompt: 'How much mental effort did this block require?', required: true },
      { id: 'exp_perceived_challenge', subscale: 'exploratory', source_type: 'researcher_created_exploratory', type: 'likert', min: 1, max: 7, min_label: 'Far too easy', mid_label: 'Just right', max_label: 'Far too hard', prompt: 'Overall, how challenging was this session block?', required: true },
    ],
  },
  final_comparison: {
    questionnaire_id: 'final_comparison',
    version: QUESTIONNAIRE_SCHEMA_VERSION,
    title: 'Post-Study Comparison (Neutral Order Labels)',
    source_type: 'researcher_created_exploratory',
    citation: 'Non-leading preference & qualitative feedback.',
    instructions: 'Thinking back across the three gameplay blocks (Part 1, Part 2, and Part 3), please share your overall comparison.',
    items: [
      { id: 'preferred_block', prompt: 'Which gameplay block did you prefer overall?', type: 'choice', options: ['Part 1', 'Part 2', 'Part 3', 'No preference'], required: true },
      { id: 'easiest_to_hardest_notice', prompt: 'Did any block noticeably stand out in how encounters adapted to you, and why? (Optional)', type: 'text', max_length: 1200, required: false },
      { id: 'technical_issues_note', prompt: 'Did you experience any lag, bug, or confusing instruction during the session? (Optional)', type: 'text', max_length: 800, required: false },
    ],
  },
};

function round4(x: number): number {
  return Math.round(x * 10000) / 10000;
}

export function validateAndScoreQuestionnaire(
  questionnaireId: string,
  responses: Record<string, string | number | undefined>
): { clean_responses: Record<string, string | number>; subscales: Record<string, unknown> } {
  const schema = QUESTIONNAIRE_DEFINITIONS[questionnaireId];
  if (!schema) throw new Error(`Unknown questionnaire_id '${questionnaireId}'.`);

  const clean: Record<string, string | number> = {};
  for (const item of schema.items) {
    const val = responses[item.id];
    const missing = val === undefined || val === null || (typeof val === 'string' && !val.trim());
    if (item.required && missing) {
      throw new Error(`Missing required questionnaire item '${item.id}'.`);
    }
    if (missing) continue;
    if (item.type === 'likert') {
      const num = Number(val);
      if (!Number.isInteger(num)) throw new Error(`Likert item '${item.id}' must be an integer.`);
      if (num < (item.min ?? 1) || num > (item.max ?? 7)) {
        throw new Error(`Likert item '${item.id}' out of range [${item.min}, ${item.max}].`);
      }
      clean[item.id] = num;
    } else if (item.type === 'choice') {
      const str = String(val);
      if (!item.options?.includes(str)) {
        throw new Error(`Choice item '${item.id}' invalid option '${str}'.`);
      }
      clean[item.id] = str;
    } else {
      const txt = String(val).trim();
      if (txt.length > (item.max_length ?? 1000)) {
        throw new Error(`Text item '${item.id}' exceeds ${item.max_length ?? 1000} characters.`);
      }
      clean[item.id] = txt;
    }
  }

  const subscales: Record<string, unknown> = {};
  if (questionnaireId === 'post_block_fss_imi') {
    const num = (k: string) => clean[k] as number;
    const fluency = ['fss_2', 'fss_4', 'fss_5', 'fss_7', 'fss_8', 'fss_9'].map(num);
    const absorp = ['fss_1', 'fss_3', 'fss_6', 'fss_10'].map(num);
    const worry = ['fss_11', 'fss_12', 'fss_13'].map(num);
    const bal = ['fss_14', 'fss_15'].map(num);
    const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const balRaw = mean(bal);

    subscales.fss_fluency = round4(mean(fluency));
    subscales.fss_absorption = round4(mean(absorp));
    subscales.fss_flow_composite = round4((fluency.reduce((a, b) => a + b, 0) + absorp.reduce((a, b) => a + b, 0)) / 10.0);
    subscales.fss_worry = round4(mean(worry));
    subscales.fss_balance_raw = round4(balRaw);
    subscales.fss_balance_deviation = round4(Math.abs(balRaw - 5.0));

    for (const subKey of ['imi_enjoyment', 'imi_competence', 'imi_pressure']) {
      const vals = schema.items
        .filter((it) => it.subscale === subKey)
        .map((it) => {
          const raw = num(it.id);
          return it.reverse ? 8 - raw : raw;
        });
      subscales[subKey] = round4(mean(vals));
    }

    subscales.exploratory = {
      fairness: num('exp_fairness'),
      variety: num('exp_variety'),
      mental_effort: num('exp_mental_effort'),
      perceived_challenge: num('exp_perceived_challenge'),
    };
  }

  return { clean_responses: clean, subscales };
}
