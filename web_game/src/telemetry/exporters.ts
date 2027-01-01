import type { ExportedSession } from '../types';

function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function encountersToCsv(sessions: ExportedSession[]): string {
  const headers = [
    'participant_id',
    'session_id',
    'study_tier',
    'is_automated_test',
    'condition_order',
    'session_status',
    'block_index',
    'encounter_index_in_block',
    'condition_id',
    'algorithm_id',
    'algorithm_version',
    'encounter_id',
    'region_id',
    'composition_signature',
    'total_enemies',
    'completed',
    'abandoned',
    'player_survived',
    'combat_duration_sec',
    'damage_dealt',
    'damage_received',
    'damage_mitigated',
    'offensive_actions',
    'defensive_actions',
    'evasive_actions',
    'resources_consumed',
    'resources_available',
    'enemies_defeated',
    'predicted_difficulty',
    'target_difficulty',
    'experienced_strain',
    'overload_flag',
    'difficulty_uncertainty',
    'tail_risk',
    'safe_pool_size',
    'rejected_unsafe_count',
    'safety_fallback_triggered',
    'lookahead_horizon_used',
    'lookahead_voi',
    'novelty_score',
    'generation_latency_ms',
    'skill_mean_before',
    'skill_std_before',
    'skill_mean_after',
    'skill_std_after',
    'skill_ci_low_after',
    'skill_ci_high_after',
    'skill_shift_prob_after',
    'style_shift_prob_after',
    'beh_aggressive',
    'beh_defensive',
    'beh_balanced',
    'beh_evasive',
    'beh_resource_conscious',
    'perceived_challenge_rating',
    'is_fallback',
    'recorded_at',
  ];

  const rows: string[] = [headers.join(',')];
  for (const s of sessions) {
    for (const e of s.encounters) {
      const t = e.telemetry;
      rows.push(
        [
          s.participant_id,
          s.session_id,
          s.study_tier,
          s.is_automated_test,
          s.condition_order ?? '',
          s.status,
          e.block_index,
          e.encounter_index_in_block,
          e.condition_id,
          e.algorithm_id,
          e.algorithm_version,
          e.encounter_id,
          e.region_id,
          e.composition_signature,
          e.total_enemies,
          t.completed,
          t.abandoned,
          t.player_survived,
          t.combat_duration_sec.toFixed(4),
          t.damage_dealt.toFixed(2),
          t.damage_received.toFixed(2),
          t.damage_mitigated.toFixed(2),
          t.offensive_actions,
          t.defensive_actions,
          t.evasive_actions,
          t.resources_consumed.toFixed(2),
          t.resources_available.toFixed(2),
          t.enemies_defeated,
          e.predicted_difficulty.toFixed(6),
          e.target_difficulty.toFixed(6),
          e.experienced_strain.toFixed(6),
          e.overload_flag,
          e.difficulty_uncertainty.toFixed(6),
          e.tail_risk.toFixed(6),
          e.safe_pool_size,
          e.rejected_unsafe_count,
          e.safety_fallback_triggered,
          e.lookahead_horizon_used,
          e.lookahead_voi.toFixed(6),
          e.novelty_score.toFixed(6),
          e.generation_latency_ms.toFixed(3),
          e.skill_mean_before.toFixed(6),
          e.skill_std_before.toFixed(6),
          e.skill_mean_after.toFixed(6),
          e.skill_std_after.toFixed(6),
          e.skill_ci_low_after.toFixed(6),
          e.skill_ci_high_after.toFixed(6),
          e.skill_shift_prob_after.toFixed(6),
          e.style_shift_prob_after.toFixed(6),
          e.behaviour_after.aggressive.toFixed(4),
          e.behaviour_after.defensive.toFixed(4),
          e.behaviour_after.balanced.toFixed(4),
          e.behaviour_after.evasive.toFixed(4),
          e.behaviour_after.resource_conscious.toFixed(4),
          e.perceived_challenge_rating ?? '',
          e.is_fallback,
          e.recorded_at,
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }
  return rows.join('\r\n');
}

export function questionnairesToCsv(sessions: ExportedSession[]): string {
  const headers = [
    'participant_id',
    'session_id',
    'study_tier',
    'condition_order',
    'questionnaire_id',
    'questionnaire_version',
    'block_index',
    'condition_id',
    'response_duration_sec',
    'submitted_at',
    'subscales_json',
    'responses_json',
  ];
  const rows: string[] = [headers.join(',')];
  for (const s of sessions) {
    for (const q of s.questionnaires) {
      rows.push(
        [
          s.participant_id,
          s.session_id,
          s.study_tier,
          s.condition_order ?? '',
          q.questionnaire_id,
          q.questionnaire_version,
          q.block_index ?? '',
          q.condition_id ?? '',
          q.response_duration_sec.toFixed(2),
          q.submitted_at,
          JSON.stringify(q.subscales),
          JSON.stringify(q.responses),
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }
  return rows.join('\r\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSessionJson(session: ExportedSession): void {
  const name = `caper_${session.study_tier}_${session.participant_id}_${session.session_id}.json`;
  downloadTextFile(name, JSON.stringify(session, null, 2), 'application/json;charset=utf-8');
}

export function exportConsolidatedJson(sessions: ExportedSession[], label = 'consolidated'): void {
  const payload = {
    schema_version: 'caper-web-bundle-v1.0',
    exported_at: new Date().toISOString(),
    session_count: sessions.length,
    tiers_present: Array.from(new Set(sessions.map((s) => s.study_tier))),
    sessions,
  };
  downloadTextFile(`caper_${label}_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2));
}
