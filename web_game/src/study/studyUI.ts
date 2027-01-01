import { QUESTIONNAIRE_DEFINITIONS, type QuestionnaireItem, type QuestionnaireSchema } from './questionnaires';
import type { StudyTier } from '../types';
import type { StudyManager } from './studyManager';

export interface StudyUiCallbacks {
  onStartConsent: (opts: {
    tier: StudyTier;
    consentConfirmed: boolean;
    adultAgeConfirmed: boolean;
    enableFormalOverride: boolean;
  }) => Promise<void>;
  onQuestionnaireSubmitted: (qid: string, responses: Record<string, string | number | undefined>, durationSec: number) => void;
  onTutorialComplete: () => void;
  onStartBlockCombat: () => void;
  onFinishRestBreak: () => void;
  onExportSession: () => void;
  onWithdraw: (purgeLocal: boolean) => void;
  onExitToMenu: () => void;
}

/** Blinded participant UI ensuring algorithm identities never leak into participant-facing screens. */
export class StudyUI {
  public readonly element: HTMLDivElement;
  private restTimerId: number | null = null;
  private formOpenedAt = 0;

  constructor(private readonly callbacks: StudyUiCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'study-overlay hidden';
  }

  show(): void {
    this.element.classList.remove('hidden');
  }

  hide(): void {
    this.clearRestTimer();
    this.element.classList.add('hidden');
  }

  private clearRestTimer(): void {
    if (this.restTimerId !== null) {
      window.clearInterval(this.restTimerId);
      this.restTimerId = null;
    }
  }

  render(mgr: StudyManager): void {
    this.clearRestTimer();
    this.show();

    switch (mgr.stage) {
      case 'welcome_consent':
        this.renderConsent(mgr);
        break;
      case 'background_pre':
        this.renderQuestionnaire(QUESTIONNAIRE_DEFINITIONS.background_pre, null, 'Continue to Controls Practice');
        break;
      case 'tutorial':
        this.renderTutorial(mgr);
        break;
      case 'block_intro': {
        const blk = mgr.getCurrentBlock();
        this.renderBlockIntro(blk.neutral_label, blk.block_index, mgr.config.encountersPerBlock);
        break;
      }
      case 'block_combat':
        this.hide();
        break;
      case 'encounter_probe':
        this.renderQuestionnaire(
          QUESTIONNAIRE_DEFINITIONS.per_encounter_brief,
          `${mgr.getCurrentBlock().neutral_label} — Encounter ${mgr.currentEncounterInBlock + 1} of ${mgr.config.encountersPerBlock}`,
          'Next Encounter'
        );
        break;
      case 'post_block_survey':
        this.renderQuestionnaire(
          QUESTIONNAIRE_DEFINITIONS.post_block_fss_imi,
          `End of ${mgr.getCurrentBlock().neutral_label} — Short Experience Survey`,
          'Submit Survey'
        );
        break;
      case 'rest_break':
        this.renderRestBreak(mgr.config.restBreakSeconds, mgr.currentBlockIndex);
        break;
      case 'final_comparison':
        this.renderQuestionnaire(QUESTIONNAIRE_DEFINITIONS.final_comparison, null, 'Complete Session');
        break;
      case 'complete':
        this.renderComplete(mgr);
        break;
      case 'withdrawn':
        this.renderWithdrawn(mgr);
        break;
    }
  }

  private renderConsent(mgr: StudyManager): void {
    this.element.innerHTML = `
      <div class="study-card wide">
        <div class="study-eyebrow">Research Study Protocol</div>
        <h2>Adaptive Combat Encounter Study</h2>
        <div class="study-notice ${mgr.config.formalCollectionEnabled ? 'ok' : 'warn'}">
          ${mgr.config.formalCollectionEnabled
            ? '<strong>Formal Collection Enabled:</strong> Institutional ethics approval has been explicitly confirmed by the researcher.'
            : '<strong>Formal Data Collection Disabled by Default:</strong> Formal study collection remains locked pending institutional ethics (IRB) approval. You may run a clearly labeled <em>Pilot Test</em> or <em>Automated Test</em> session (stored strictly separate from formal data).'}
        </div>

        <div class="consent-box">
          <h3>Study Overview &amp; Privacy</h3>
          <ul>
            <li>You will complete <strong>3 short gameplay blocks</strong> labeled neutrally (<em>Part 1, Part 2, Part 3</em>), each containing <strong>${mgr.config.encountersPerBlock} combat encounters</strong> followed by a brief survey.</li>
            <li>Combat mechanics, visuals, starting health/stamina, and controls remain identical across all three blocks.</li>
            <li><strong>Zero personal information is collected</strong> (no name, email, IP, or account login). You receive a random anonymous identifier.</li>
            <li>Anonymous gameplay logs are buffered locally for offline reliability and automatically synced to Firebase Cloud Firestore (<code>caper-web-study</code>) when online. You may pause, withdraw, or delete your session at any moment without penalty.</li>
          </ul>
        </div>

        <form class="study-form" id="consentForm">
          <label class="field-label">Session Tier</label>
          <select id="studyTierSelect" class="input-field">
            <option value="pilot" selected>Pilot Test (informal local testing — segregated from formal data)</option>
            <option value="automated_test">Automated / QA Test (non-human verification — segregated)</option>
            <option value="formal" ${mgr.config.formalCollectionEnabled ? '' : 'disabled'}>Formal Research Study ${mgr.config.formalCollectionEnabled ? '(ethics confirmed)' : '(locked pending ethics approval)'}</option>
          </select>

          <details class="researcher-gate">
            <summary>Researcher Ethics Gate (IRB Unlock)</summary>
            <p class="small-muted">Only check this box if institutional ethics approval has been formally granted for this deployment.</p>
            <label class="check-row"><input type="checkbox" id="formalUnlockChk" ${mgr.config.formalCollectionEnabled ? 'checked' : ''} /> Confirm ethics approval &amp; unlock Formal Study tier</label>
          </details>

          <label class="check-row"><input type="checkbox" id="ageChk" required /> I confirm I am 18 years of age or older.</label>
          <label class="check-row"><input type="checkbox" id="consentChk" required /> I understand this study is voluntary, anonymous, and I can stop at any time.</label>

          <div id="consentError" class="form-error hidden"></div>

          <div class="study-actions">
            <button type="button" class="btn-ghost" id="btnConsentBack">Back to Menu</button>
            <button type="submit" class="btn-primary">Continue</button>
          </div>
        </form>
      </div>
    `;

    const unlockChk = this.element.querySelector<HTMLInputElement>('#formalUnlockChk')!;
    const tierSel = this.element.querySelector<HTMLSelectElement>('#studyTierSelect')!;
    unlockChk.addEventListener('change', () => {
      const formalOpt = tierSel.querySelector<HTMLOptionElement>('option[value="formal"]')!;
      formalOpt.disabled = !unlockChk.checked;
      formalOpt.textContent = unlockChk.checked
        ? 'Formal Research Study (ethics confirmed)'
        : 'Formal Research Study (locked pending ethics approval)';
      if (!unlockChk.checked && tierSel.value === 'formal') tierSel.value = 'pilot';
    });

    this.element.querySelector('#btnConsentBack')!.addEventListener('click', () => this.callbacks.onExitToMenu());
    this.element.querySelector<HTMLFormElement>('#consentForm')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = this.element.querySelector<HTMLDivElement>('#consentError')!;
      errEl.classList.add('hidden');
      try {
        await this.callbacks.onStartConsent({
          tier: tierSel.value as StudyTier,
          consentConfirmed: this.element.querySelector<HTMLInputElement>('#consentChk')!.checked,
          adultAgeConfirmed: this.element.querySelector<HTMLInputElement>('#ageChk')!.checked,
          enableFormalOverride: unlockChk.checked,
        });
      } catch (err) {
        errEl.textContent = (err as Error).message;
        errEl.classList.remove('hidden');
      }
    });
  }

  private renderTutorial(mgr: StudyManager): void {
    const blk = mgr.getCurrentBlock();
    this.element.innerHTML = `
      <div class="study-card wide">
        <div class="study-eyebrow">Step 2 · Controls Briefing</div>
        <h2>Combat Controls &amp; Rules</h2>
        <div class="tutorial-grid">
          <div class="tut-item"><kbd>WASD / Arrows</kbd><span>Move relative to camera</span></div>
          <div class="tut-item"><kbd>Mouse / RMB Drag</kbd><span>Look around · <kbd>Scroll</kbd> Zoom</span></div>
          <div class="tut-item"><kbd>Left Click / J</kbd><span>Melee Attack (14 stamina, 28 dmg)</span></div>
          <div class="tut-item"><kbd>Right Click / Shift</kbd><span>Hold Block (72% dmg mitigation)</span></div>
          <div class="tut-item"><kbd>Space</kbd><span>Dodge Roll (brief invulnerability)</span></div>
          <div class="tut-item"><kbd>Esc</kbd><span>Pause / Withdraw anytime</span></div>
        </div>
        <p class="small-muted">
          You will play <strong>${mgr.session?.block_assignments.length ?? 3} blocks</strong> (${blk.neutral_label} starts next),
          each with <strong>${mgr.config.encountersPerBlock} encounters</strong> inside the stone courtyard.
          Your health and stamina refill fully before every encounter.
        </p>
        <div class="study-actions">
          <button type="button" class="btn-ghost" id="btnTutWithdraw">Withdraw</button>
          <button type="button" class="btn-primary" id="btnTutStart">Begin ${blk.neutral_label}</button>
        </div>
      </div>
    `;
    this.element.querySelector('#btnTutWithdraw')!.addEventListener('click', () => this.callbacks.onWithdraw(false));
    this.element.querySelector('#btnTutStart')!.addEventListener('click', () => this.callbacks.onTutorialComplete());
  }

  private renderBlockIntro(label: string, blockIdx: number, count: number): void {
    this.element.innerHTML = `
      <div class="study-card">
        <div class="study-eyebrow">Block ${blockIdx} of 3</div>
        <h2>${label}</h2>
        <p>You are about to begin <strong>${label}</strong> (${count} short combat encounters). Each encounter ends when all enemies are defeated or you fall in combat.</p>
        <div class="study-actions">
          <button type="button" class="btn-ghost" id="btnBlkWithdraw">Withdraw</button>
          <button type="button" class="btn-primary" id="btnBlkGo">Start Encounter 1</button>
        </div>
      </div>
    `;
    this.element.querySelector('#btnBlkWithdraw')!.addEventListener('click', () => this.callbacks.onWithdraw(false));
    this.element.querySelector('#btnBlkGo')!.addEventListener('click', () => this.callbacks.onStartBlockCombat());
  }

  private renderRestBreak(seconds: number, completedBlockIdx: number): void {
    let remaining = seconds;
    this.element.innerHTML = `
      <div class="study-card">
        <div class="study-eyebrow">Rest Break</div>
        <h2>Take a Brief Pause</h2>
        <p>Part ${completedBlockIdx} is complete. Relax your hands before starting Part ${completedBlockIdx + 1}.</p>
        <div class="rest-countdown" id="restCountdown">${remaining}s</div>
        <div class="study-actions">
          <button type="button" class="btn-ghost" id="btnRestWithdraw">Withdraw</button>
          <button type="button" class="btn-primary" id="btnRestContinue">Continue to Part ${completedBlockIdx + 1}</button>
        </div>
      </div>
    `;
    const cdEl = this.element.querySelector<HTMLDivElement>('#restCountdown')!;
    this.restTimerId = window.setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      cdEl.textContent = remaining > 0 ? `${remaining}s` : 'Ready';
      if (remaining === 0) this.clearRestTimer();
    }, 1000);
    this.element.querySelector('#btnRestWithdraw')!.addEventListener('click', () => this.callbacks.onWithdraw(false));
    this.element.querySelector('#btnRestContinue')!.addEventListener('click', () => {
      this.clearRestTimer();
      this.callbacks.onFinishRestBreak();
    });
  }

  private renderQuestionnaire(schema: QuestionnaireSchema, subtitle: string | null, submitLabel: string): void {
    this.formOpenedAt = performance.now();
    const isLong = schema.items.length > 6;
    const itemsHtml = schema.items.map((it) => this.renderItemHtml(it)).join('');
    this.element.innerHTML = `
      <div class="study-card ${isLong ? 'wide tall-scroll' : ''}">
        <div class="study-eyebrow">${subtitle ?? schema.title}</div>
        <h2>${schema.title}</h2>
        <p class="small-muted">${schema.instructions}</p>
        <form class="study-form" id="qForm">
          ${itemsHtml}
          <div id="qErr" class="form-error hidden"></div>
          <div class="study-actions">
            <button type="button" class="btn-ghost" id="btnQWithdraw">Withdraw</button>
            <button type="submit" class="btn-primary">${submitLabel}</button>
          </div>
        </form>
      </div>
    `;
    this.element.querySelector('#btnQWithdraw')!.addEventListener('click', () => this.callbacks.onWithdraw(false));
    this.element.querySelector<HTMLFormElement>('#qForm')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = this.element.querySelector<HTMLDivElement>('#qErr')!;
      errEl.classList.add('hidden');
      const formData = new FormData(e.currentTarget as HTMLFormElement);
      const responses: Record<string, string | number | undefined> = {};
      for (const it of schema.items) {
        const raw = formData.get(it.id);
        if (raw === null || raw === '') {
          responses[it.id] = undefined;
        } else if (it.type === 'likert') {
          responses[it.id] = Number(raw);
        } else {
          responses[it.id] = String(raw);
        }
      }
      try {
        const dur = (performance.now() - this.formOpenedAt) / 1000;
        this.callbacks.onQuestionnaireSubmitted(schema.questionnaire_id, responses, dur);
      } catch (err) {
        errEl.textContent = (err as Error).message;
        errEl.classList.remove('hidden');
      }
    });
  }

  private renderItemHtml(it: QuestionnaireItem): string {
    if (it.type === 'likert') {
      const min = it.min ?? 1;
      const max = it.max ?? 7;
      const opts: string[] = [];
      for (let v = min; v <= max; v++) {
        opts.push(`
          <label class="likert-pill">
            <input type="radio" name="${it.id}" value="${v}" ${it.required ? 'required' : ''} />
            <span>${v}</span>
          </label>
        `);
      }
      return `
        <div class="q-item">
          <div class="q-prompt">${it.prompt}</div>
          <div class="likert-row">${opts.join('')}</div>
          <div class="likert-anchors">
            <span>${it.min_label ?? (min === 1 ? 'Not at all' : String(min))}</span>
            <span>${it.mid_label ?? ''}</span>
            <span>${it.max_label ?? 'Very much'}</span>
          </div>
        </div>
      `;
    }
    if (it.type === 'choice') {
      const opts = (it.options ?? []).map((o) => `<option value="${o}">${o}</option>`).join('');
      return `
        <div class="q-item">
          <label class="q-prompt" for="${it.id}">${it.prompt}</label>
          <select id="${it.id}" name="${it.id}" class="input-field" ${it.required ? 'required' : ''}>
            <option value="">Select an option...</option>
            ${opts}
          </select>
        </div>
      `;
    }
    return `
      <div class="q-item">
        <label class="q-prompt" for="${it.id}">${it.prompt}</label>
        <textarea id="${it.id}" name="${it.id}" class="input-field" rows="3" maxlength="${it.max_length ?? 1000}" placeholder="Optional comment..."></textarea>
      </div>
    `;
  }

  private renderComplete(mgr: StudyManager): void {
    const s = mgr.session!;
    this.element.innerHTML = `
      <div class="study-card">
        <div class="study-eyebrow">Session Saved Locally</div>
        <h2>Thank You for Participating</h2>
        <p>Your anonymous session (<strong>${s.participant_id}</strong>, tier: <code>${s.study_tier}</code>) recorded <strong>${s.encounters.length} encounters</strong> and <strong>${s.questionnaires.length} survey submissions</strong>.</p>
        <p class="small-muted">Your anonymous session syncs automatically to Firebase Cloud Firestore when online (and stays buffered locally if offline). You can also download a backup JSON copy below.</p>
        <div class="study-actions">
          <button type="button" class="btn-primary" id="btnDownloadEnd">Download Session JSON</button>
          <button type="button" class="btn-ghost" id="btnFinishMenu">Return to Menu</button>
        </div>
      </div>
    `;
    this.element.querySelector('#btnDownloadEnd')!.addEventListener('click', () => this.callbacks.onExportSession());
    this.element.querySelector('#btnFinishMenu')!.addEventListener('click', () => this.callbacks.onExitToMenu());
  }

  private renderWithdrawn(mgr: StudyManager): void {
    this.element.innerHTML = `
      <div class="study-card">
        <div class="study-eyebrow">Withdrawn</div>
        <h2>Session Ended</h2>
        <p>Your participation has stopped. Session <strong>${mgr.session?.participant_id ?? ''}</strong> is marked as withdrawn.</p>
        <div class="study-actions">
          <button type="button" class="btn-danger" id="btnPurgeLocal">Delete Local Session Copy</button>
          <button type="button" class="btn-primary" id="btnWithdrawMenu">Return to Menu</button>
        </div>
      </div>
    `;
    this.element.querySelector('#btnPurgeLocal')!.addEventListener('click', () => this.callbacks.onWithdraw(true));
    this.element.querySelector('#btnWithdrawMenu')!.addEventListener('click', () => this.callbacks.onExitToMenu());
  }
}
