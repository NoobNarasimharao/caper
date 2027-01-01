import type {
  AlgorithmId,
  ConditionId,
  ExportedSession,
  QuestionnaireSubmissionRecord,
  RegionId,
  SessionEncounterRecord,
  StudyTier,
} from '../types';
import { ENCOUNTER_CONSTANTS } from '../game/constants';
import { QUESTIONNAIRE_SCHEMA_VERSION, validateAndScoreQuestionnaire } from './questionnaires';

/** Balanced 6-order Latin-square counterbalancing (exact HUMAN_STUDY_PROTOCOL.md / api/routes/study.py). */
export const LATIN_SQUARE_ORDERS = ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA'] as const;

export const CONDITION_TO_ALGORITHM: Record<ConditionId, AlgorithmId> = {
  Condition_A: 'continuous_dda',
  Condition_B: 'caper_h1',
  Condition_C: 'caper_adaptive_h2',
};

const LETTER_TO_CONDITION: Record<string, ConditionId> = {
  A: 'Condition_A',
  B: 'Condition_B',
  C: 'Condition_C',
};

export interface StudyBlockAssignment {
  block_index: number; // 1..3
  neutral_label: string; // 'Part 1', 'Part 2', 'Part 3'
  condition_id: ConditionId;
  algorithm_id: AlgorithmId;
}

export type StudyStage =
  | 'welcome_consent'
  | 'background_pre'
  | 'tutorial'
  | 'block_intro'
  | 'block_combat'
  | 'encounter_probe'
  | 'post_block_survey'
  | 'rest_break'
  | 'final_comparison'
  | 'complete'
  | 'withdrawn';

export interface StudyConfig {
  /** Strictly false by default until institutional ethics approval is recorded. */
  formalCollectionEnabled: boolean;
  ethicsProtocolVersion: string;
  encountersPerBlock: number;
  restBreakSeconds: number;
}

export const DEFAULT_STUDY_CONFIG: StudyConfig = {
  formalCollectionEnabled: false,
  ethicsProtocolVersion: 'ethics-pending-v1.0',
  encountersPerBlock: ENCOUNTER_CONSTANTS.studyBlockEncounters,
  restBreakSeconds: ENCOUNTER_CONSTANTS.studyRestBreakSeconds,
};

function makeAnonId(prefix: string): string {
  const arr = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return `${prefix}_${Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function buildBlockAssignments(orderCode: string): StudyBlockAssignment[] {
  const code = orderCode.toUpperCase();
  if (!LATIN_SQUARE_ORDERS.includes(code as (typeof LATIN_SQUARE_ORDERS)[number])) {
    throw new Error(`Invalid Latin-square order '${orderCode}'.`);
  }
  return code.split('').map((ch, idx) => {
    const cid = LETTER_TO_CONDITION[ch];
    return {
      block_index: idx + 1,
      neutral_label: `Part ${idx + 1}`,
      condition_id: cid,
      algorithm_id: CONDITION_TO_ALGORITHM[cid],
    };
  });
}

/** Deterministic balanced Latin-square assignment based on prior formal/pilot session count. */
export function selectNextBalancedOrder(existingOrderCount: number): string {
  return LATIN_SQUARE_ORDERS[existingOrderCount % LATIN_SQUARE_ORDERS.length];
}

/** Blinded within-subjects crossover study controller. */
export class StudyManager {
  public stage: StudyStage = 'welcome_consent';
  public config: StudyConfig;
  public session: ExportedSession | null = null;
  public currentBlockIndex = 1; // 1..3
  public currentEncounterInBlock = 0; // 0..encountersPerBlock-1
  public lastEncounterRecord: SessionEncounterRecord | null = null;
  private readonly usedIdempotencyKeys = new Set<string>();

  constructor(config: Partial<StudyConfig> = {}) {
    this.config = { ...DEFAULT_STUDY_CONFIG, ...config };
  }

  /** Enforce ethics gate before creating a formal study session. */
  startSession(params: {
    studyTier: StudyTier;
    consentConfirmed: boolean;
    adultAgeConfirmed: boolean;
    existingTierSessionCount: number;
    overrideOrder?: string;
  }): ExportedSession {
    if (params.studyTier === 'formal' && !this.config.formalCollectionEnabled) {
      throw new Error(
        'Formal research data collection is disabled pending institutional ethics (IRB) approval. Use Pilot Test or Automated Test mode instead.'
      );
    }
    if (!params.consentConfirmed || !params.adultAgeConfirmed) {
      throw new Error('Participant consent and adult age confirmation are required.');
    }

    const order = params.overrideOrder ?? selectNextBalancedOrder(params.existingTierSessionCount);
    const assignments = buildBlockAssignments(order);
    const participantId = makeAnonId('p');
    const sessionId = makeAnonId('s');
    const now = new Date().toISOString();

    this.session = {
      schema_version: 'caper-web-export-v1.0',
      participant_id: participantId,
      session_id: sessionId,
      study_tier: params.studyTier,
      is_automated_test: params.studyTier === 'automated_test',
      condition_order: order,
      status: 'active',
      block_assignments: assignments,
      background: null,
      encounters: [],
      questionnaires: [],
      started_at: now,
      completed_at: null,
      withdrawn_at: null,
      withdrawal_reason: null,
      consent_metadata: {
        consent_confirmed: true,
        adult_age_confirmed: true,
        ethics_status: params.studyTier === 'formal' ? 'ethics_confirmed_by_researcher' : 'informal_pilot_or_test_only',
        protocol_version: this.config.ethicsProtocolVersion,
        consented_at: now,
      },
    };
    this.currentBlockIndex = 1;
    this.currentEncounterInBlock = 0;
    this.usedIdempotencyKeys.clear();
    this.stage = 'background_pre';
    return this.session;
  }

  getCurrentBlock(): StudyBlockAssignment {
    if (!this.session) throw new Error('No active study session.');
    return this.session.block_assignments[this.currentBlockIndex - 1];
  }

  getRegionForCurrentEncounter(): RegionId {
    const regions = ENCOUNTER_CONSTANTS.studyBlockRegions;
    return regions[this.currentEncounterInBlock % regions.length];
  }

  submitQuestionnaire(
    questionnaireId: string,
    responses: Record<string, string | number | undefined>,
    durationSec: number
  ): QuestionnaireSubmissionRecord {
    if (!this.session) throw new Error('No active study session.');
    const scored = validateAndScoreQuestionnaire(questionnaireId, responses);
    const block =
      questionnaireId === 'post_block_fss_imi' || questionnaireId === 'per_encounter_brief'
        ? this.getCurrentBlock()
        : null;

    const idemKey =
      questionnaireId === 'per_encounter_brief'
        ? `q_${this.session.session_id}_b${this.currentBlockIndex}_e${this.currentEncounterInBlock}`
        : `q_${this.session.session_id}_${questionnaireId}_b${block?.block_index ?? 0}`;

    if (this.usedIdempotencyKeys.has(idemKey)) {
      const existing = this.session.questionnaires.find((q) => q.idempotency_key === idemKey);
      if (existing) return existing;
    }

    const record: QuestionnaireSubmissionRecord = {
      idempotency_key: idemKey,
      questionnaire_id: questionnaireId,
      questionnaire_version: QUESTIONNAIRE_SCHEMA_VERSION,
      block_index: block?.block_index ?? null,
      condition_id: block?.condition_id ?? null,
      responses: scored.clean_responses,
      subscales: scored.subscales,
      response_duration_sec: Math.max(0, durationSec),
      submitted_at: new Date().toISOString(),
    };
    this.usedIdempotencyKeys.add(idemKey);
    this.session.questionnaires.push(record);

    if (questionnaireId === 'background_pre') {
      this.session.background = scored.clean_responses;
      this.stage = 'tutorial';
    } else if (questionnaireId === 'per_encounter_brief') {
      const rating = scored.clean_responses.enc_perceived_challenge;
      if (this.lastEncounterRecord && typeof rating === 'number') {
        this.lastEncounterRecord.perceived_challenge_rating = rating;
      }
      this.currentEncounterInBlock += 1;
      if (this.currentEncounterInBlock >= this.config.encountersPerBlock) {
        this.stage = 'post_block_survey';
      } else {
        this.stage = 'block_combat';
      }
    } else if (questionnaireId === 'post_block_fss_imi') {
      if (this.currentBlockIndex >= this.session.block_assignments.length) {
        this.stage = 'final_comparison';
      } else {
        this.stage = 'rest_break';
      }
    } else if (questionnaireId === 'final_comparison') {
      this.session.status = 'completed';
      this.session.completed_at = new Date().toISOString();
      this.stage = 'complete';
    }
    return record;
  }

  completeTutorial(): void {
    this.currentBlockIndex = 1;
    this.currentEncounterInBlock = 0;
    this.stage = 'block_intro';
  }

  startCurrentBlockCombat(): void {
    this.currentEncounterInBlock = 0;
    this.stage = 'block_combat';
  }

  recordEncounterOutcome(record: SessionEncounterRecord): void {
    if (!this.session) throw new Error('No active study session.');
    if (!this.usedIdempotencyKeys.has(record.idempotency_key)) {
      this.usedIdempotencyKeys.add(record.idempotency_key);
      this.session.encounters.push(record);
    }
    this.lastEncounterRecord = record;
    this.stage = 'encounter_probe';
  }

  finishRestBreak(): void {
    this.currentBlockIndex += 1;
    this.currentEncounterInBlock = 0;
    this.stage = 'block_intro';
  }

  withdraw(reason = 'participant_requested'): void {
    if (!this.session) return;
    this.session.status = 'withdrawn';
    this.session.withdrawn_at = new Date().toISOString();
    this.session.withdrawal_reason = reason;
    this.stage = 'withdrawn';
  }
}
