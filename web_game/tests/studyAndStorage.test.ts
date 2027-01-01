import { describe, expect, it } from 'vitest';
import {
  buildBlockAssignments,
  LATIN_SQUARE_ORDERS,
  selectNextBalancedOrder,
  StudyManager,
} from '../src/study/studyManager';
import { validateAndScoreQuestionnaire } from '../src/study/questionnaires';
import { encountersToCsv, questionnairesToCsv } from '../src/telemetry/exporters';
import { listSessions, saveSession } from '../src/telemetry/storage';
import type { SessionEncounterRecord } from '../src/types';

function makeDummyEncounter(idx: number, sig = 'guard:1|scout:2'): SessionEncounterRecord {
  return {
    idempotency_key: `idem_${idx}`,
    encounter_id: `enc_${idx}`,
    block_index: 1,
    encounter_index_in_block: idx,
    condition_id: 'Condition_C',
    algorithm_id: 'caper_adaptive_h2',
    algorithm_version: 'caper-bhbrs-v0.4.0',
    region_id: 'northern_forest',
    composition: { guard: 1, scout: 2 },
    composition_signature: sig,
    total_enemies: 3,
    predicted_difficulty: 0.42,
    target_difficulty: 0.5,
    experienced_strain: 0.44,
    overload_flag: false,
    difficulty_uncertainty: 0.08,
    tail_risk: 0.05,
    safe_pool_size: 9,
    rejected_unsafe_count: 2,
    safety_fallback_triggered: false,
    lookahead_horizon_used: 2,
    lookahead_voi: 0.012,
    generation_latency_ms: 4.2,
    skill_mean_before: 0.5,
    skill_std_before: 0.26,
    skill_mean_after: 0.54,
    skill_std_after: 0.22,
    skill_ci_low_after: 0.18,
    skill_ci_high_after: 0.86,
    skill_shift_prob_after: 0.03,
    style_shift_prob_after: 0.01,
    behaviour_after: { aggressive: 0.6, defensive: 0.3, balanced: 0.7, evasive: 0.4, resource_conscious: 0.5 },
    perceived_challenge_rating: 4,
    telemetry: {
      encounter_id: `enc_${idx}`,
      completed: true,
      abandoned: false,
      player_survived: true,
      combat_duration_sec: 28.4,
      damage_dealt: 185,
      damage_received: 22,
      damage_mitigated: 16,
      offensive_actions: 10,
      defensive_actions: 3,
      evasive_actions: 4,
      resources_consumed: 112,
      resources_available: 190,
      player_max_health: 100,
      enemies_defeated: 3,
      total_enemies: 3,
      encounter_difficulty_hint: 0.42,
    },
    novelty_score: 1.0,
    is_fallback: false,
    recorded_at: '2026-01-01T00:00:00Z',
  };
}

describe('Study Protocol, Ethics Gate & Questionnaires', () => {
  it('blocks formal collection by default and cycles all 6 Latin-square orders with neutral labels', () => {
    const mgr = new StudyManager();
    expect(mgr.config.formalCollectionEnabled).toBe(false);
    expect(() =>
      mgr.startSession({ studyTier: 'formal', consentConfirmed: true, adultAgeConfirmed: true, existingTierSessionCount: 0 })
    ).toThrow(/disabled pending institutional ethics/i);

    const orders = LATIN_SQUARE_ORDERS.map((_, idx) => selectNextBalancedOrder(idx));
    expect(orders).toEqual(['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA']);

    const assignments = buildBlockAssignments('CBA');
    expect(assignments.map((b) => b.neutral_label)).toEqual(['Part 1', 'Part 2', 'Part 3']);
    expect(assignments.map((b) => b.condition_id)).toEqual(['Condition_C', 'Condition_B', 'Condition_A']);
  });

  it('matches Python FSS-16 and IMI-13 reverse scoring (8 - raw) exactly', () => {
    const responses: Record<string, number> = {
      fss_1: 6, fss_2: 7, fss_3: 5, fss_4: 8, fss_5: 7, fss_6: 6, fss_7: 6, fss_8: 8, fss_9: 7, fss_10: 5,
      fss_11: 3, fss_12: 4, fss_13: 2,
      fss_14: 6, fss_15: 6, fss_16: 5,
      imi_enjoy_1: 6, imi_enjoy_2: 6, imi_enjoy_3_r: 2, imi_enjoy_4: 7, imi_enjoy_5: 5,
      imi_comp_1: 5, imi_comp_2: 6, imi_comp_3_r: 2, imi_comp_4: 6,
      imi_press_1: 3, imi_press_2: 2, imi_press_3_r: 6, imi_press_4: 3,
      exp_fairness: 6, exp_variety: 5, exp_mental_effort: 4, exp_perceived_challenge: 4,
    };
    const { subscales } = validateAndScoreQuestionnaire('post_block_fss_imi', responses);
    expect(subscales.fss_fluency).toBeCloseTo((7 + 8 + 7 + 6 + 8 + 7) / 6, 4);
    expect(subscales.fss_absorption).toBeCloseTo((6 + 5 + 6 + 5) / 4, 4);
    expect(subscales.fss_worry).toBeCloseTo(3.0, 4);
    expect(subscales.fss_balance_raw).toBeCloseTo(6.0, 4);
    expect(subscales.fss_balance_deviation).toBeCloseTo(1.0, 4);
    // imi_enjoy_3_r = 2 => 8 - 2 = 6 => (6+6+6+7+5)/5 = 6.0
    expect(subscales.imi_enjoyment).toBeCloseTo(6.0, 4);
    // imi_comp_3_r = 2 => 8 - 2 = 6 => (5+6+6+6)/4 = 5.75
    expect(subscales.imi_competence).toBeCloseTo(5.75, 4);
    // imi_press_3_r = 6 => 8 - 6 = 2 => (3+2+2+3)/4 = 2.5
    expect(subscales.imi_pressure).toBeCloseTo(2.5, 4);
  });

  it('persists sessions with strict tier segregation and escapes CSV cells cleanly', async () => {
    const mgr = new StudyManager();
    const pilotSession = mgr.startSession({
      studyTier: 'pilot',
      consentConfirmed: true,
      adultAgeConfirmed: true,
      existingTierSessionCount: 0,
      overrideOrder: 'ABC',
    });
    mgr.submitQuestionnaire('background_pre', {
      bg_hours_week: '4-10 hours',
      bg_action_rpg_familiarity: 5,
      bg_mouse_kb_comfort: 6,
    }, 8.5);
    mgr.completeTutorial();
    mgr.startCurrentBlockCombat();
    mgr.recordEncounterOutcome(makeDummyEncounter(0, 'guard:1|scout:2'));
    mgr.submitQuestionnaire('per_encounter_brief', { enc_perceived_challenge: 4 }, 3.2);
    pilotSession.questionnaires.push({
      idempotency_key: 'q_quote_test',
      questionnaire_id: 'final_comparison',
      questionnaire_version: 'caper-q-v1.0',
      block_index: null,
      condition_id: null,
      responses: { preferred_block: 'Part 2', easiest_to_hardest_notice: 'Great, "adaptive" pacing!' },
      subscales: {},
      response_duration_sec: 12.1,
      submitted_at: '2026-01-01T00:01:00Z',
    });

    await saveSession(pilotSession);
    const pilots = await listSessions('pilot');
    const formals = await listSessions('formal');
    expect(pilots.some((s) => s.session_id === pilotSession.session_id)).toBe(true);
    expect(formals.length).toBe(0);

    const encCsv = encountersToCsv([pilotSession]);
    expect(encCsv).toContain('guard:1|scout:2');
    expect(encCsv).toContain('caper-bhbrs-v0.4.0');

    const qCsv = questionnairesToCsv([pilotSession]);
    expect(qCsv).toContain('\\""adaptive\\""');
  });
});
