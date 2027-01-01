import type { GeneratedEncounterPlan } from '../types';

export interface HudSnapshot {
  mode: 'free_play' | 'study';
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  regionLabel: string;
  activeEnemies: number;
  totalEnemies: number;
  bannerTitle: string | null;
  bannerDetail: string | null;
  bannerKind: 'victory' | 'defeat' | 'info' | null;
  pointerLocked: boolean;
  devStatsVisible: boolean;
  lastPlan: GeneratedEncounterPlan | null;
  skillMean: number;
  skillCiLow: number;
  skillCiHigh: number;
  skillShiftProb: number;
  styleShiftProb: number;
  encountersCompleted: number;
  studyBlockLabel?: string;
  studyProgressLabel?: string;
  fallbackWarning?: boolean;
  paused: boolean;
}

export interface HudCallbacks {
  onResume: () => void;
  onExitToMenu: () => void;
  onRestartEncounter?: () => void;
  onToggleDevStats?: () => void;
  onExportSession?: () => void;
  onPauseToggle?: () => void;
  onWithdrawStudy?: () => void;
}

/** Dark-fantasy minimal HUD keeping Study mode strictly blind to algorithm internals. */
export class CombatHud {
  public readonly element: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly hpText: HTMLSpanElement;
  private readonly stamFill: HTMLDivElement;
  private readonly stamText: HTMLSpanElement;
  private readonly regionEl: HTMLDivElement;
  private readonly enemyCountEl: HTMLDivElement;
  private readonly studyBadgeEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly bannerTitleEl: HTMLDivElement;
  private readonly bannerDetailEl: HTMLDivElement;
  private readonly bannerActionsEl: HTMLDivElement;
  private readonly devPanelEl: HTMLDivElement;
  private readonly devBodyEl: HTMLDivElement;
  private readonly lockHintEl: HTMLDivElement;
  private readonly pauseOverlayEl: HTMLDivElement;
  private readonly pauseTitleEl: HTMLHeadingElement;
  private readonly pauseWithdrawBtn: HTMLButtonElement;
  private readonly fallbackEl: HTMLDivElement;
  private readonly topControlsEl: HTMLDivElement;

  constructor(private readonly callbacks: HudCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'game-hud';
    this.element.innerHTML = `
      <div class="hud-top-left">
        <div class="hud-region-card">
          <div class="hud-region-label" data-ref="region">Outpost Courtyard</div>
          <div class="hud-study-badge hidden" data-ref="studyBadge"></div>
          <div class="hud-enemy-count hidden" data-ref="enemyCount"></div>
        </div>
        <div class="hud-fallback hidden" data-ref="fallback">Offline Fallback Active</div>
      </div>

      <div class="hud-top-right" data-ref="topControls">
        <button class="hud-chip-btn" data-action="dev" title="Toggle Adaptation Inspector (F3)">F3 Stats</button>
        <button class="hud-chip-btn" data-action="export">Export JSON</button>
        <button class="hud-chip-btn" data-action="pause">Esc Pause</button>
      </div>

      <div class="hud-banner hidden" data-ref="banner">
        <div class="hud-banner-title" data-ref="bannerTitle"></div>
        <div class="hud-banner-detail" data-ref="bannerDetail"></div>
        <div class="hud-banner-actions" data-ref="bannerActions"></div>
      </div>

      <div class="hud-dev-panel hidden" data-ref="devPanel">
        <div class="hud-dev-header">
          <span>CAPER Adaptation Inspector</span>
          <span class="hud-dev-tag">FREE PLAY ONLY</span>
        </div>
        <div class="hud-dev-body" data-ref="devBody"></div>
      </div>

      <div class="hud-bottom-left">
        <div class="hud-bar-wrap">
          <div class="hud-bar-label"><span>HEALTH</span><span data-ref="hpText">100 / 100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill hp" data-ref="hpFill"></div></div>
        </div>
        <div class="hud-bar-wrap">
          <div class="hud-bar-label"><span>STAMINA</span><span data-ref="stamText">100 / 100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill stam" data-ref="stamFill"></div></div>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="hud-lock-hint" data-ref="lockHint">Click viewport to lock mouse · or drag RMB/MMB to orbit</div>
        <div class="hud-controls-legend">
          <span><kbd>WASD</kbd> Move</span>
          <span><kbd>LMB/J</kbd> Attack</span>
          <span><kbd>RMB/Shift</kbd> Block</span>
          <span><kbd>Space</kbd> Dodge</span>
          <span><kbd>Scroll</kbd> Zoom</span>
        </div>
      </div>

      <div class="hud-pause hidden" data-ref="pauseOverlay">
        <div class="hud-pause-card">
          <h2 data-ref="pauseTitle">Paused</h2>
          <p class="hud-pause-sub">Combat simulation is paused. You can resume at any time or return to the main menu.</p>
          <div class="hud-pause-actions">
            <button class="btn-primary" data-action="resume">Resume</button>
            <button class="btn-secondary hidden" data-action="restart">Restart Free Play</button>
            <button class="btn-danger hidden" data-ref="withdrawBtn" data-action="withdraw">Withdraw from Study</button>
            <button class="btn-ghost" data-action="menu">Return to Menu</button>
          </div>
        </div>
      </div>
    `;

    const q = <T extends HTMLElement>(sel: string) => this.element.querySelector<T>(sel)!;
    this.hpFill = q('[data-ref="hpFill"]');
    this.hpText = q('[data-ref="hpText"]');
    this.stamFill = q('[data-ref="stamFill"]');
    this.stamText = q('[data-ref="stamText"]');
    this.regionEl = q('[data-ref="region"]');
    this.enemyCountEl = q('[data-ref="enemyCount"]');
    this.studyBadgeEl = q('[data-ref="studyBadge"]');
    this.bannerEl = q('[data-ref="banner"]');
    this.bannerTitleEl = q('[data-ref="bannerTitle"]');
    this.bannerDetailEl = q('[data-ref="bannerDetail"]');
    this.bannerActionsEl = q('[data-ref="bannerActions"]');
    this.devPanelEl = q('[data-ref="devPanel"]');
    this.devBodyEl = q('[data-ref="devBody"]');
    this.lockHintEl = q('[data-ref="lockHint"]');
    this.pauseOverlayEl = q('[data-ref="pauseOverlay"]');
    this.pauseTitleEl = q('[data-ref="pauseTitle"]');
    this.pauseWithdrawBtn = q('[data-ref="withdrawBtn"]');
    this.fallbackEl = q('[data-ref="fallback"]');
    this.topControlsEl = q('[data-ref="topControls"]');

    this.element.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');
      if (!btn) return;
      const act = btn.dataset.action;
      if (act === 'dev') this.callbacks.onToggleDevStats?.();
      else if (act === 'export') this.callbacks.onExportSession?.();
      else if (act === 'pause') this.callbacks.onPauseToggle?.();
      else if (act === 'resume') this.callbacks.onResume();
      else if (act === 'restart') this.callbacks.onRestartEncounter?.();
      else if (act === 'withdraw') this.callbacks.onWithdrawStudy?.();
      else if (act === 'menu') this.callbacks.onExitToMenu();
    });
  }

  update(snap: HudSnapshot): void {
    const hpPct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
    const stPct = Math.max(0, Math.min(100, (snap.stamina / snap.maxStamina) * 100));
    this.hpFill.style.width = `${hpPct}%`;
    this.hpText.textContent = `${Math.ceil(snap.hp)} / ${Math.round(snap.maxHp)}`;
    this.stamFill.style.width = `${stPct}%`;
    this.stamText.textContent = `${Math.round(snap.stamina)} / ${Math.round(snap.maxStamina)}`;

    this.regionEl.textContent = snap.regionLabel;
    if (snap.activeEnemies > 0) {
      this.enemyCountEl.textContent = `Enemies Remaining: ${snap.activeEnemies} / ${snap.totalEnemies}`;
      this.enemyCountEl.classList.remove('hidden');
    } else {
      this.enemyCountEl.classList.add('hidden');
    }

    if (snap.mode === 'study' && snap.studyBlockLabel) {
      this.studyBadgeEl.textContent = `${snap.studyBlockLabel} · ${snap.studyProgressLabel ?? ''}`;
      this.studyBadgeEl.classList.remove('hidden');
    } else {
      this.studyBadgeEl.classList.add('hidden');
    }

    this.fallbackEl.classList.toggle('hidden', !snap.fallbackWarning);

    // Strictly hide dev stats & export buttons during blinded Research Study
    const devBtn = this.topControlsEl.querySelector<HTMLButtonElement>('[data-action="dev"]')!;
    const expBtn = this.topControlsEl.querySelector<HTMLButtonElement>('[data-action="export"]')!;
    devBtn.classList.toggle('hidden', snap.mode === 'study');
    expBtn.classList.toggle('hidden', snap.mode === 'study');

    if (snap.bannerTitle) {
      this.bannerEl.classList.remove('hidden', 'victory', 'defeat', 'info');
      if (snap.bannerKind) this.bannerEl.classList.add(snap.bannerKind);
      this.bannerTitleEl.textContent = snap.bannerTitle;
      this.bannerDetailEl.textContent = snap.bannerDetail ?? '';
      this.bannerActionsEl.innerHTML = '';
    } else {
      this.bannerEl.classList.add('hidden');
    }

    this.lockHintEl.classList.toggle('hidden', snap.pointerLocked);

    // Pause modal
    this.pauseOverlayEl.classList.toggle('hidden', !snap.paused);
    this.pauseTitleEl.textContent = snap.mode === 'study' ? 'Study Session Paused' : 'Paused';
    this.pauseWithdrawBtn.classList.toggle('hidden', snap.mode !== 'study');
    const restartBtn = this.pauseOverlayEl.querySelector<HTMLButtonElement>('[data-action="restart"]')!;
    restartBtn.classList.toggle('hidden', snap.mode !== 'free_play');

    // Developer inspector strictly in free_play
    const showDev = snap.mode === 'free_play' && snap.devStatsVisible;
    this.devPanelEl.classList.toggle('hidden', !showDev);
    if (showDev) {
      const p = snap.lastPlan;
      const beh = p?.behaviour_estimate;
      this.devBodyEl.innerHTML = `
        <div class="dev-grid">
          <div><label>Skill Posterior</label><span>${snap.skillMean.toFixed(3)} [${snap.skillCiLow.toFixed(2)}, ${snap.skillCiHigh.toFixed(2)}]</span></div>
          <div><label>Encounters Done</label><span>${snap.encountersCompleted}</span></div>
          <div><label>Shift Prob (Skill / Style)</label><span>${snap.skillShiftProb.toFixed(2)} / ${snap.styleShiftProb.toFixed(2)}</span></div>
          <div><label>Active Algorithm</label><span>${p ? p.algorithm_version : 'awaiting zone'}</span></div>
          <div><label>Last Composition</label><span>${p ? p.composition_signature : '—'}</span></div>
          <div><label>Pred / Target Diff</label><span>${p ? `${p.predicted_difficulty.toFixed(3)} / ${p.target_difficulty.toFixed(3)}` : '—'}</span></div>
          <div><label>Horizon / VoI</label><span>${p ? `H=${p.lookahead_horizon_used} (VoI ${p.lookahead_voi.toFixed(4)})` : '—'}</span></div>
          <div><label>Tail Risk / Safe Pool</label><span>${p ? `${p.tail_risk.toFixed(3)} (${p.safe_pool_size} safe, ${p.rejected_unsafe_count} cut)` : '—'}</span></div>
          <div><label>Diversity / Fallback</label><span>${p ? `${p.novelty_score.toFixed(2)} / ${p.safety_fallback_triggered ? 'YES' : 'no'}` : '—'}</span></div>
          <div><label>Decision Latency</label><span>${p ? `${p.generation_latency_ms.toFixed(2)} ms` : '—'}</span></div>
        </div>
        ${beh ? `
          <div class="dev-bars">
            ${this.barRow('Agg', beh.aggressive, '#f97316')}
            ${this.barRow('Def', beh.defensive, '#3b82f6')}
            ${this.barRow('Eva', beh.evasive, '#10b981')}
            ${this.barRow('Res', beh.resource_conscious, '#eab308')}
          </div>` : ''}
      `;
    }
  }

  private barRow(lbl: string, val: number, color: string): string {
    const pct = Math.max(0, Math.min(100, val * 100));
    return `<div class="dev-bar"><span>${lbl}</span><div class="dev-bar-track"><div style="width:${pct}%;background:${color}"></div></div><em>${val.toFixed(2)}</em></div>`;
  }
}
