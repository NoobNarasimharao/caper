import './styles.css';
import { createController, loadCaperModels, type LoadedModels } from './caper/engineFactory';
import { DashboardUI } from './dashboard/dashboardUI';
import { GameRuntime } from './game/gameRuntime';
import { StudyManager } from './study/studyManager';
import { StudyUI } from './study/studyUI';
import {
  attachOnlineSyncListener,
  deleteSessionFromCloud,
  flushPendingCloudQueue,
  onCloudSyncState,
  syncSessionToCloud,
} from './telemetry/cloudSync';
import { exportSessionJson } from './telemetry/exporters';
import { deleteSession, listSessions, saveSession } from './telemetry/storage';
import type { ExportedSession } from './types';

function randomAnonId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

class CaperWebApp {
  private readonly appEl: HTMLElement;
  private models: LoadedModels | null = null;
  private modelState: 'loading' | 'ready' | 'fallback' = 'loading';
  private modelMsg = 'Loading trained Random Forest models (v3 100-tree + v1 80-tree)...';
  private activeGame: GameRuntime | null = null;
  private studyUI: StudyUI | null = null;
  private freePlaySession: ExportedSession | null = null;
  private gameContainer: HTMLDivElement | null = null;

  constructor(root: HTMLElement) {
    this.appEl = root;
    this.renderLanding();
    void this.initModels();
    attachOnlineSyncListener();
    void flushPendingCloudQueue();
    onCloudSyncState((state) => {
      const el = this.appEl.querySelector<HTMLDivElement>('#cloudSyncBadge');
      if (!el) return;
      if (state.status === 'syncing') {
        el.textContent = 'Cloud: syncing...';
        el.className = 'cloud-badge syncing';
      } else if (state.status === 'synced') {
        el.textContent = `Cloud: synced${state.pending ? ` (${state.pending} queued)` : ''}`;
        el.className = 'cloud-badge ok';
      } else if (state.status === 'queued') {
        el.textContent = `Cloud: queued (${state.pending})`;
        el.className = 'cloud-badge warn';
      } else {
        el.textContent = 'Cloud: ready (anonymous auto-sync)';
        el.className = 'cloud-badge';
      }
    });
  }

  private async initModels(): Promise<void> {
    try {
      this.models = await loadCaperModels();
      this.modelState = 'ready';
      this.modelMsg = `Models ready · v3 (${this.models.modelV3.nEstimators} trees) & v1 (${this.models.modelV1.nEstimators} trees) loaded client-side`;
    } catch (err) {
      this.models = null;
      this.modelState = 'fallback';
      this.modelMsg = `Model load failed (${(err as Error).message}) — static offline fallback active`;
    }
    const statusEl = this.appEl.querySelector<HTMLDivElement>('#modelStatus');
    if (statusEl) {
      statusEl.className = `model-status ${this.modelState}`;
      statusEl.textContent = this.modelMsg;
    }
  }

  private teardownActive(): void {
    this.activeGame?.dispose();
    this.activeGame = null;
    this.gameContainer?.remove();
    this.gameContainer = null;
    this.studyUI?.hide();
    this.studyUI?.element.remove();
    this.studyUI = null;
  }

  private renderLanding(): void {
    this.teardownActive();
    this.appEl.innerHTML = `
      <main class="landing-screen">
        <div class="landing-inner">
          <div class="landing-hero">
            <div class="landing-badge">Browser Research Prototype · Client-Side Three.js</div>
            <h1>CAPER</h1>
            <p class="landing-sub">
              Adaptive Combat Encounter Generation powered by Bayesian skill estimation, uncertainty-aware difficulty
              modeling, and selective two-step value-of-information planning — running entirely in your browser.
            </p>
            <div id="modelStatus" class="model-status ${this.modelState}">${this.modelMsg}</div>
            <div id="cloudSyncBadge" class="cloud-badge">Cloud: ready (anonymous auto-sync)</div>
          </div>

          <section class="mode-grid">
            <article class="mode-card">
              <div class="mode-tag">Open Exploration</div>
              <h3>Free Play</h3>
              <p>
                Explore all four regions — Northern Forest, Rocky Mountains, Ancient Ruins, and Village Outskirts —
                with live CAPER adaptation and an optional <strong>F3</strong> adaptation inspector.
              </p>
              <button class="btn-primary" id="btnFreePlay">Play Free Play</button>
            </article>

            <article class="mode-card">
              <div class="mode-tag">Controlled Protocol</div>
              <h3>Research Study</h3>
              <p>
                Blinded three-block within-subjects crossover evaluation with Latin-square counterbalancing,
                neutral <em>Part 1 / 2 / 3</em> labels, FSS-16 &amp; IMI-13 questionnaires, and anonymous JSON export.
              </p>
              <button class="btn-secondary" id="btnStudy">Enter Study Mode</button>
            </article>

            <article class="mode-card">
              <div class="mode-tag">Analysis &amp; Export</div>
              <h3>Researcher Dashboard</h3>
              <p>
                Import one or more participant JSON session exports, inspect skill curves, adaptation error,
                overload rates, latency, and questionnaires, and export consolidated CSV/JSON datasets.
              </p>
              <button class="btn-secondary" id="btnDashboard">Open Dashboard</button>
            </article>
          </section>

          <footer class="landing-disclaimer">
            <strong>Ethics &amp; Data Notice:</strong> Formal human-subject data collection is <strong>disabled by default</strong>
            pending institutional ethics (IRB) approval. Free Play, Pilot Test, and Automated Test logs are stored locally
            in your browser and strictly segregated from formal study records. No names, emails, or PII are collected.
          </footer>
        </div>
      </main>
    `;

    this.appEl.querySelector('#btnFreePlay')!.addEventListener('click', () => this.startFreePlay());
    this.appEl.querySelector('#btnStudy')!.addEventListener('click', () => this.startStudy());
    this.appEl.querySelector('#btnDashboard')!.addEventListener('click', () => void this.openDashboard());
  }

  private startFreePlay(): void {
    this.teardownActive();
    const pid = randomAnonId('fp');
    const sid = randomAnonId('s');
    const now = new Date().toISOString();
    this.freePlaySession = {
      schema_version: 'caper-web-export-v1.0',
      participant_id: pid,
      session_id: sid,
      study_tier: 'free_play',
      is_automated_test: false,
      condition_order: null,
      status: 'active',
      block_assignments: [],
      background: null,
      encounters: [],
      questionnaires: [],
      started_at: now,
      completed_at: null,
      withdrawn_at: null,
      withdrawal_reason: null,
    };

    const container = document.createElement('div');
    container.className = 'game-container';
    this.appEl.innerHTML = '';
    this.appEl.appendChild(container);
    this.gameContainer = container;

    const controller = createController(this.models ? 'caper_adaptive_h2' : 'offline_fallback', this.models);
    this.activeGame = new GameRuntime({
      container,
      mode: 'free_play',
      models: this.models,
      controller,
      playerId: pid,
      onEncounterRecorded: (rec) => {
        if (!this.freePlaySession) return;
        this.freePlaySession.encounters.push(rec);
        void saveSession(this.freePlaySession).then(() => syncSessionToCloud(this.freePlaySession!));
      },
      onExportFreePlay: () => {
        if (this.freePlaySession) exportSessionJson(this.freePlaySession);
      },
      onExitToMenu: () => {
        if (this.freePlaySession && this.freePlaySession.encounters.length > 0) {
          this.freePlaySession.status = 'completed';
          this.freePlaySession.completed_at = new Date().toISOString();
          const snap = this.freePlaySession;
          void saveSession(snap).then(() => syncSessionToCloud(snap));
        }
        this.renderLanding();
      },
    });
  }

  private startStudy(): void {
    this.teardownActive();
    const mgr = new StudyManager();

    this.appEl.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'game-container';
    this.appEl.appendChild(container);
    this.gameContainer = container;

    const ui = new StudyUI({
      onStartConsent: async ({ tier, consentConfirmed, adultAgeConfirmed, enableFormalOverride }) => {
        mgr.config.formalCollectionEnabled = enableFormalOverride;
        const prior = await listSessions(tier);
        const session = mgr.startSession({
          studyTier: tier,
          consentConfirmed,
          adultAgeConfirmed,
          existingTierSessionCount: prior.length,
        });
        await saveSession(session);
        void syncSessionToCloud(session);
        ui.render(mgr);
      },
      onQuestionnaireSubmitted: (qid, responses, dur) => {
        mgr.submitQuestionnaire(qid, responses, dur);
        if (mgr.session) {
          const snap = mgr.session;
          void saveSession(snap).then(() => syncSessionToCloud(snap));
        }

        if (mgr.stage === 'block_combat') {
          ui.hide();
          this.launchOrAdvanceStudyCombat(mgr, ui);
        } else if (mgr.stage === 'post_block_survey' || mgr.stage === 'rest_break' || mgr.stage === 'final_comparison' || mgr.stage === 'complete') {
          // Teardown combat arena between blocks so next block starts with fresh isolated controller
          if (mgr.stage === 'rest_break' || mgr.stage === 'final_comparison' || mgr.stage === 'complete') {
            this.activeGame?.dispose();
            this.activeGame = null;
          }
          ui.render(mgr);
        } else {
          ui.render(mgr);
        }
      },
      onTutorialComplete: () => {
        mgr.completeTutorial();
        ui.render(mgr);
      },
      onStartBlockCombat: () => {
        mgr.startCurrentBlockCombat();
        ui.hide();
        this.launchOrAdvanceStudyCombat(mgr, ui);
      },
      onFinishRestBreak: () => {
        mgr.finishRestBreak();
        ui.render(mgr);
      },
      onExportSession: () => {
        if (mgr.session) exportSessionJson(mgr.session);
      },
      onWithdraw: async (purgeLocal) => {
        this.activeGame?.dispose();
        this.activeGame = null;
        if (purgeLocal && mgr.session) {
          const sid = mgr.session.session_id;
          await deleteSession(sid);
          await deleteSessionFromCloud(sid);
          this.renderLanding();
          return;
        }
        mgr.withdraw('participant_requested');
        if (mgr.session) {
          await saveSession(mgr.session);
          void syncSessionToCloud(mgr.session);
        }
        ui.render(mgr);
      },
      onExitToMenu: () => this.renderLanding(),
    });
    this.studyUI = ui;
    this.appEl.appendChild(ui.element);
    ui.render(mgr);
  }

  private launchOrAdvanceStudyCombat(mgr: StudyManager, ui: StudyUI): void {
    const blk = mgr.getCurrentBlock();
    const session = mgr.session!;
    const progressLabel = `Encounter ${mgr.currentEncounterInBlock + 1} / ${mgr.config.encountersPerBlock}`;

    if (!this.activeGame && this.gameContainer) {
      // Fresh isolated controller per block — zero cross-block carryover!
      const isolatedPlayerId = `${session.participant_id}_b${blk.block_index}`;
      const controller = createController(this.models ? blk.algorithm_id : 'offline_fallback', this.models);
      this.activeGame = new GameRuntime({
        container: this.gameContainer,
        mode: 'study',
        models: this.models,
        controller,
        playerId: isolatedPlayerId,
        studySessionId: session.session_id,
        studyConditionId: blk.condition_id,
        studyBlockIndex: blk.block_index,
        studyBlockLabel: blk.neutral_label,
        studyProgressLabel: progressLabel,
        onStudyEncounterEnded: ({ record }) => {
          mgr.recordEncounterOutcome(record);
          if (mgr.session) {
            const snap = mgr.session;
            void saveSession(snap).then(() => syncSessionToCloud(snap));
          }
          ui.render(mgr);
        },
        onWithdrawStudy: () => {
          this.activeGame?.dispose();
          this.activeGame = null;
          mgr.withdraw('participant_requested');
          if (mgr.session) {
            const snap = mgr.session;
            void saveSession(snap).then(() => syncSessionToCloud(snap));
          }
          ui.render(mgr);
        },
        onExitToMenu: () => this.renderLanding(),
      });
    }

    this.activeGame?.setStudyMeta(blk.neutral_label, progressLabel);
    const region = mgr.getRegionForCurrentEncounter();
    this.activeGame?.startStudyEncounter(region, `${blk.neutral_label} · Encounter ${mgr.currentEncounterInBlock + 1}`);
  }

  private async openDashboard(): Promise<void> {
    this.teardownActive();
    this.appEl.innerHTML = '';
    const dash = new DashboardUI(() => this.renderLanding());
    this.appEl.appendChild(dash.element);
    await dash.open();
  }
}

const root = document.getElementById('app');
if (root) {
  new CaperWebApp(root);
}
