import {
  fetchCloudSessions,
  getCurrentUser,
  isResearcherUser,
  signInResearcherGoogle,
  signOutFirebase,
} from '../telemetry/cloudSync';
import {
  downloadTextFile,
  encountersToCsv,
  exportConsolidatedJson,
  questionnairesToCsv,
} from '../telemetry/exporters';
import { deleteSession, listSessions } from '../telemetry/storage';
import type { ConditionId, ExportedSession, SessionEncounterRecord, StudyTier } from '../types';

function mean(vals: number[]): number {
  if (!vals.length) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function percentile(vals: number[], p: number): number {
  if (!vals.length) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * (s.length - 1))));
  return s[idx];
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}

function makeLineSvg(
  seriesList: Array<{ label: string; color: string; values: number[]; dashed?: boolean }>,
  yMin: number,
  yMax: number,
  band?: { low: number[]; high: number[]; color: string }
): string {
  const w = 520;
  const h = 190;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxN = Math.max(2, ...seriesList.map((s) => s.values.length));
  const xPos = (i: number) => padL + (i / Math.max(1, maxN - 1)) * plotW;
  const yPos = (v: number) => padT + (1 - Math.max(0, Math.min(1, (v - yMin) / Math.max(1e-6, yMax - yMin)))) * plotH;

  let grid = '';
  for (let g = 0; g <= 4; g++) {
    const val = yMin + ((yMax - yMin) * g) / 4;
    const yy = yPos(val);
    grid += `<line x1="${padL}" y1="${yy}" x2="${w - padR}" y2="${yy}" stroke="rgba(148,163,184,0.18)" stroke-width="1"/>`;
    grid += `<text x="${padL - 6}" y="${yy + 4}" fill="#94a3b8" font-size="10" text-anchor="end">${val.toFixed(2)}</text>`;
  }

  let bandSvg = '';
  if (band && band.low.length > 1 && band.high.length === band.low.length) {
    const topPts = band.high.map((v, i) => `${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
    const botPts = [...band.low].reverse().map((v, i) => `${xPos(band.low.length - 1 - i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
    bandSvg = `<polygon points="${topPts} ${botPts}" fill="${band.color}" opacity="0.22"/>`;
  }

  const lines = seriesList
    .filter((s) => s.values.length > 0)
    .map((s) => {
      const d = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
      const dots = s.values
        .map((v, i) => `<circle cx="${xPos(i).toFixed(1)}" cy="${yPos(v).toFixed(1)}" r="3" fill="${s.color}"/>`)
        .join('');
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" ${s.dashed ? 'stroke-dasharray="5,4"' : ''}/>${dots}`;
    })
    .join('');

  const legend = seriesList
    .map((s, idx) => `<g transform="translate(${padL + idx * 145}, ${h - 8})"><rect x="0" y="-7" width="10" height="3" fill="${s.color}"/><text x="14" y="-3" fill="#cbd5e1" font-size="10">${escapeHtml(s.label)}</text></g>`)
    .join('');

  return `<svg viewBox="0 0 ${w} ${h}" class="dash-svg">${grid}${bandSvg}${lines}${legend}</svg>`;
}

function makeBarSvg(items: Array<{ label: string; value: number; color: string; fmt?: string }>, maxVal?: number): string {
  const w = 480;
  const h = Math.max(120, items.length * 36 + 24);
  const padL = 138;
  const padR = 64;
  const plotW = w - padL - padR;
  const top = maxVal ?? Math.max(0.01, ...items.map((x) => x.value));

  const rows = items
    .map((it, idx) => {
      const y = 16 + idx * 36;
      const bw = Math.max(2, (Math.max(0, it.value) / top) * plotW);
      return `
        <text x="${padL - 10}" y="${y + 15}" fill="#e2e8f0" font-size="11" text-anchor="end">${escapeHtml(it.label)}</text>
        <rect x="${padL}" y="${y + 3}" width="${plotW}" height="16" rx="4" fill="rgba(148,163,184,0.14)"/>
        <rect x="${padL}" y="${y + 3}" width="${bw.toFixed(1)}" height="16" rx="4" fill="${it.color}"/>
        <text x="${padL + bw + 8}" y="${y + 15}" fill="#cbd5e1" font-size="11">${it.fmt ?? it.value.toFixed(3)}</text>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${w} ${h}" class="dash-svg">${rows}</svg>`;
}

/** Multi-session Researcher Dashboard strictly segregating formal and informal tiers. */
export class DashboardUI {
  public readonly element: HTMLDivElement;
  private sessions: ExportedSession[] = [];
  private activeTier: StudyTier = 'formal';
  private selectedSessionId = 'ALL';
  private cloudCount = 0;
  private localCount = 0;
  private cloudMessage = '';

  constructor(private readonly onBackToMenu: () => void) {
    this.element = document.createElement('div');
    this.element.className = 'dash-shell';
  }

  async open(): Promise<void> {
    await this.reloadAll();
    // Default to whichever tier actually has stored data (prioritizing formal only if present)
    if (!this.sessions.some((s) => s.study_tier === 'formal')) {
      if (this.sessions.some((s) => s.study_tier === 'pilot')) this.activeTier = 'pilot';
      else if (this.sessions.some((s) => s.study_tier === 'free_play')) this.activeTier = 'free_play';
      else if (this.sessions.some((s) => s.study_tier === 'automated_test')) this.activeTier = 'automated_test';
    }
    this.render();
  }

  private async reloadAll(): Promise<void> {
    const local = await listSessions();
    this.localCount = local.length;
    const byId = new Map<string, ExportedSession>();
    for (const s of local) byId.set(s.session_id, s);

    this.cloudCount = 0;
    this.cloudMessage = '';
    if (isResearcherUser(getCurrentUser())) {
      try {
        const cloud = await fetchCloudSessions();
        this.cloudCount = cloud.length;
        for (const s of cloud) {
          const existing = byId.get(s.session_id);
          if (!existing || s.encounters.length >= existing.encounters.length) {
            byId.set(s.session_id, s);
          }
        }
      } catch (err) {
        this.cloudMessage = `Cloud fetch error: ${(err as Error).message}`;
      }
    }
    this.sessions = Array.from(byId.values()).sort((a, b) => (b.started_at || '').localeCompare(a.started_at || ''));
  }

  private filteredSessions(): ExportedSession[] {
    const byTier = this.sessions.filter((s) => s.study_tier === this.activeTier);
    if (this.selectedSessionId === 'ALL') return byTier;
    return byTier.filter((s) => s.session_id === this.selectedSessionId);
  }

  private async importFiles(files: FileList | null): Promise<string> {
    if (!files || !files.length) return '';
    let added = 0;
    let skipped = 0;
    const seen = new Set(this.sessions.map((s) => s.session_id));

    for (const file of Array.from(files)) {
      try {
        const parsed = JSON.parse(await file.text()) as ExportedSession | { sessions?: ExportedSession[] };
        const candidates = 'sessions' in parsed && Array.isArray(parsed.sessions) ? parsed.sessions : [parsed as ExportedSession];
        for (const s of candidates) {
          if (!s || !s.session_id || !Array.isArray(s.encounters)) {
            skipped += 1;
            continue;
          }
          if (!seen.has(s.session_id)) {
            this.sessions.push(s);
            seen.add(s.session_id);
            added += 1;
            if (added === 1) this.activeTier = s.study_tier;
          } else {
            skipped += 1;
          }
        }
      } catch {
        skipped += 1;
      }
    }
    this.selectedSessionId = 'ALL';
    this.render();
    return `Imported ${added} session(s)${skipped ? `, skipped ${skipped} duplicate/invalid` : ''}.`;
  }

  private render(statusMsg = ''): void {
    const tierCounts: Record<StudyTier, number> = {
      formal: this.sessions.filter((s) => s.study_tier === 'formal').length,
      pilot: this.sessions.filter((s) => s.study_tier === 'pilot').length,
      free_play: this.sessions.filter((s) => s.study_tier === 'free_play').length,
      automated_test: this.sessions.filter((s) => s.study_tier === 'automated_test').length,
    };
    const tierSessions = this.sessions.filter((s) => s.study_tier === this.activeTier);
    const active = this.filteredSessions();
    const encs: SessionEncounterRecord[] = active.flatMap((s) => s.encounters);
    const quests = active.flatMap((s) => s.questionnaires);

    const completionRate = encs.length ? encs.filter((e) => e.telemetry.completed && e.telemetry.player_survived).length / encs.length : 0;
    const overloadRate = encs.length ? encs.filter((e) => e.overload_flag).length / encs.length : 0;
    const meanAbsErr = encs.length ? mean(encs.map((e) => Math.abs(e.predicted_difficulty - e.experienced_strain))) : 0;
    const uniqueRatio = encs.length ? new Set(encs.map((e) => e.composition_signature)).size / encs.length : 0;
    const meanLat = mean(encs.map((e) => e.generation_latency_ms));
    const p95Lat = percentile(encs.map((e) => e.generation_latency_ms), 95);
    const h2Rate = encs.length ? encs.filter((e) => e.lookahead_horizon_used === 2).length / encs.length : 0;

    // Group by experimental condition
    const condStats = (['Condition_A', 'Condition_B', 'Condition_C'] as ConditionId[]).map((cid) => {
      const ce = encs.filter((e) => e.condition_id === cid);
      const cq = quests.filter((q) => q.condition_id === cid && q.questionnaire_id === 'post_block_fss_imi');
      return {
        cid,
        n: ce.length,
        mae: ce.length ? mean(ce.map((e) => Math.abs(e.predicted_difficulty - e.experienced_strain))) : 0,
        overload: ce.length ? ce.filter((e) => e.overload_flag).length / ce.length : 0,
        completion: ce.length ? ce.filter((e) => e.telemetry.completed && e.telemetry.player_survived).length / ce.length : 0,
        latency: ce.length ? mean(ce.map((e) => e.generation_latency_ms)) : 0,
        diversity: ce.length ? new Set(ce.map((e) => e.composition_signature)).size / ce.length : 0,
        fssFlow: cq.length ? mean(cq.map((q) => Number(q.subscales.fss_flow_composite ?? 0))) : null,
        imiEnjoy: cq.length ? mean(cq.map((q) => Number(q.subscales.imi_enjoyment ?? 0))) : null,
        imiComp: cq.length ? mean(cq.map((q) => Number(q.subscales.imi_competence ?? 0))) : null,
        imiPress: cq.length ? mean(cq.map((q) => Number(q.subscales.imi_pressure ?? 0))) : null,
      };
    });

    const isInformal = this.activeTier !== 'formal';
    const previewEncs = encs.slice(0, 60);
    const compRows = previewEncs
      .map(
        (e) => `
        <tr>
          <td>${e.block_index}.${e.encounter_index_in_block + 1}</td>
          <td>${escapeHtml(e.condition_id)}</td>
          <td>${escapeHtml(e.region_id.replace(/_/g, ' '))}</td>
          <td><code>${escapeHtml(e.composition_signature)}</code></td>
          <td>${e.predicted_difficulty.toFixed(2)}</td>
          <td>${e.experienced_strain.toFixed(2)}</td>
          <td>${e.skill_mean_after.toFixed(2)}</td>
          <td>H=${e.lookahead_horizon_used}</td>
          <td>${e.overload_flag ? '<span class="pill-warn">Yes</span>' : 'No'}</td>
          <td>${e.generation_latency_ms.toFixed(2)} ms</td>
          <td>${e.perceived_challenge_rating ?? '—'}</td>
        </tr>`
      )
      .join('');

    const user = getCurrentUser();
    const researcherSignedIn = isResearcherUser(user);

    this.element.innerHTML = `
      <header class="dash-header">
        <div>
          <div class="study-eyebrow">CAPER Research Console · Firebase Cloud + Local</div>
          <h1>Researcher Dashboard</h1>
        </div>
        <div class="dash-header-actions">
          ${researcherSignedIn
            ? `<span class="cloud-pill ok">${escapeHtml(user?.email ?? 'Researcher')} (${this.cloudCount} cloud / ${this.localCount} local)</span>
               <button class="btn-secondary" id="dashCloudRefresh">Refresh Cloud</button>
               <button class="btn-ghost" id="dashSignOut">Sign Out</button>`
            : `<button class="btn-primary" id="dashCloudSignIn">Sign in with Google (Load Cloud)</button>`}
          <label class="btn-secondary file-btn">
            Import Session JSON(s)
            <input type="file" id="dashImportInput" accept=".json,application/json" multiple hidden />
          </label>
          <button class="btn-ghost" id="dashRefresh">Reload Local</button>
          <button class="btn-ghost" id="dashBack">Back to Menu</button>
        </div>
      </header>
      ${this.cloudMessage ? `<div class="study-notice warn">${escapeHtml(this.cloudMessage)}</div>` : ''}

      <div class="dash-tier-bar">
        <div class="tier-tabs">
          ${(['formal', 'pilot', 'free_play', 'automated_test'] as StudyTier[])
            .map(
              (t) =>
                `<button class="tier-tab ${this.activeTier === t ? 'active' : ''}" data-tier="${t}">${t.replace('_', ' ').toUpperCase()} (${tierCounts[t]})</button>`
            )
            .join('')}
        </div>
        <div class="tier-right">
          <select id="dashSessionSelect" class="input-field compact">
            <option value="ALL">All ${tierSessions.length} session(s) in tier</option>
            ${tierSessions
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.session_id)}" ${this.selectedSessionId === s.session_id ? 'selected' : ''}>${escapeHtml(s.participant_id)} · ${s.encounters.length} enc · ${s.status}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="study-notice ${isInformal ? 'warn' : 'ok'}">
        ${isInformal
          ? `<strong>Tier Segregation Active:</strong> Viewing <code>${this.activeTier}</code> data only. Informal/pilot/free-play/automated records are strictly excluded from the <code>formal</code> research tier.`
          : '<strong>Formal Research Tier:</strong> Only sessions explicitly created after researcher confirmation of institutional ethics approval appear here. No human data is fabricated.'}
        ${statusMsg ? ` <em>${escapeHtml(statusMsg)}</em>` : ''}
      </div>

      <div class="dash-exports">
        <button class="btn-secondary" id="expJson" ${!active.length ? 'disabled' : ''}>Export Consolidated JSON</button>
        <button class="btn-secondary" id="expEncCsv" ${!encs.length ? 'disabled' : ''}>Export Encounters CSV</button>
        <button class="btn-secondary" id="expQCsv" ${!quests.length ? 'disabled' : ''}>Export Questionnaires CSV</button>
        ${this.selectedSessionId !== 'ALL' ? '<button class="btn-danger" id="delSessionBtn">Delete Selected Local Session</button>' : ''}
      </div>

      ${!active.length
        ? `<div class="empty-card">
            <h3>No sessions in <code>${this.activeTier}</code> tier yet</h3>
            <p>Play Free Play, run a Pilot Test session, or import exported JSON session files above to inspect analytics.</p>
          </div>`
        : `
          <div class="kpi-grid">
            <div class="kpi-card"><label>Sessions</label><strong>${active.length}</strong></div>
            <div class="kpi-card"><label>Encounters</label><strong>${encs.length}</strong></div>
            <div class="kpi-card"><label>Completion Rate</label><strong>${(completionRate * 100).toFixed(1)}%</strong></div>
            <div class="kpi-card"><label>Empirical Overload</label><strong>${(overloadRate * 100).toFixed(1)}%</strong></div>
            <div class="kpi-card"><label>Pred-Strain MAE</label><strong>${meanAbsErr.toFixed(3)}</strong></div>
            <div class="kpi-card"><label>Unique Squad Ratio</label><strong>${(uniqueRatio * 100).toFixed(1)}%</strong></div>
            <div class="kpi-card"><label>Mean / p95 Latency</label><strong>${meanLat.toFixed(2)} / ${p95Lat.toFixed(2)} ms</strong></div>
            <div class="kpi-card"><label>H=2 Lookahead Rate</label><strong>${(h2Rate * 100).toFixed(1)}%</strong></div>
          </div>

          <div class="chart-grid">
            <div class="chart-card">
              <h3>Difficulty Adaptation (Predicted vs Target vs Experienced)</h3>
              ${makeLineSvg(
                [
                  { label: 'Predicted Diff', color: '#38bdf8', values: previewEncs.map((e) => e.predicted_difficulty) },
                  { label: 'Target Diff', color: '#fbbf24', values: previewEncs.map((e) => e.target_difficulty), dashed: true },
                  { label: 'Observed Strain', color: '#f87171', values: previewEncs.map((e) => e.experienced_strain) },
                ],
                0,
                1
              )}
            </div>
            <div class="chart-card">
              <h3>Estimated Skill Progression (with 95% Credible Band)</h3>
              ${makeLineSvg(
                [
                  { label: 'Skill Posterior Mean', color: '#34d399', values: previewEncs.map((e) => e.skill_mean_after) },
                ],
                0,
                1,
                {
                  low: previewEncs.map((e) => e.skill_ci_low_after),
                  high: previewEncs.map((e) => e.skill_ci_high_after),
                  color: '#34d399',
                }
              )}
            </div>
            <div class="chart-card">
              <h3>Condition Comparison — Prediction MAE (Lower is Better)</h3>
              ${makeBarSvg([
                { label: 'Condition A (DDA)', value: condStats[0].mae, color: '#94a3b8' },
                { label: 'Condition B (H=1)', value: condStats[1].mae, color: '#38bdf8' },
                { label: 'Condition C (H=2)', value: condStats[2].mae, color: '#34d399' },
              ])}
            </div>
            <div class="chart-card">
              <h3>Condition Comparison — Mean Decision Latency (ms)</h3>
              ${makeBarSvg([
                { label: 'Condition A (DDA)', value: condStats[0].latency, color: '#94a3b8', fmt: `${condStats[0].latency.toFixed(2)} ms` },
                { label: 'Condition B (H=1)', value: condStats[1].latency, color: '#38bdf8', fmt: `${condStats[1].latency.toFixed(2)} ms` },
                { label: 'Condition C (H=2)', value: condStats[2].latency, color: '#34d399', fmt: `${condStats[2].latency.toFixed(2)} ms` },
              ])}
            </div>
          </div>

          <div class="table-card">
            <h3>Condition Summary &amp; Questionnaire Subscales</h3>
            <table>
              <thead>
                <tr>
                  <th>Condition</th><th>n</th><th>Completion</th><th>Overload</th><th>MAE</th><th>Diversity</th>
                  <th>FSS Flow (1–9)</th><th>IMI Enjoy (1–7)</th><th>IMI Comp (1–7)</th><th>IMI Press (1–7)</th>
                </tr>
              </thead>
              <tbody>
                ${condStats
                  .map(
                    (c) => `
                    <tr>
                      <td><strong>${c.cid}</strong></td>
                      <td>${c.n}</td>
                      <td>${c.n ? `${(c.completion * 100).toFixed(1)}%` : '—'}</td>
                      <td>${c.n ? `${(c.overload * 100).toFixed(1)}%` : '—'}</td>
                      <td>${c.n ? c.mae.toFixed(3) : '—'}</td>
                      <td>${c.n ? `${(c.diversity * 100).toFixed(1)}%` : '—'}</td>
                      <td>${c.fssFlow !== null ? c.fssFlow.toFixed(2) : '—'}</td>
                      <td>${c.imiEnjoy !== null ? c.imiEnjoy.toFixed(2) : '—'}</td>
                      <td>${c.imiComp !== null ? c.imiComp.toFixed(2) : '—'}</td>
                      <td>${c.imiPress !== null ? c.imiPress.toFixed(2) : '—'}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div class="table-card">
            <h3>Encounter Timeline (showing up to 60 of ${encs.length})</h3>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Step</th><th>Condition</th><th>Region</th><th>Composition</th><th>Pred</th><th>Strain</th>
                    <th>Skill After</th><th>Horizon</th><th>Overload</th><th>Latency</th><th>Rating</th>
                  </tr>
                </thead>
                <tbody>${compRows}</tbody>
              </table>
            </div>
          </div>
        `}
    `;

    this.element.querySelector('#dashBack')!.addEventListener('click', () => this.onBackToMenu());
    this.element.querySelector('#dashCloudSignIn')?.addEventListener('click', async () => {
      try {
        await signInResearcherGoogle();
        await this.open();
      } catch (err) {
        this.cloudMessage = (err as Error).message;
        this.render();
      }
    });
    this.element.querySelector('#dashCloudRefresh')?.addEventListener('click', async () => {
      await this.open();
    });
    this.element.querySelector('#dashSignOut')?.addEventListener('click', async () => {
      await signOutFirebase();
      await this.open();
    });
    this.element.querySelector('#dashRefresh')!.addEventListener('click', async () => {
      await this.open();
    });
    this.element.querySelector<HTMLInputElement>('#dashImportInput')!.addEventListener('change', async (e) => {
      const msg = await this.importFiles((e.currentTarget as HTMLInputElement).files);
      if (msg) this.render(msg);
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTier = btn.dataset.tier as StudyTier;
        this.selectedSessionId = 'ALL';
        this.render();
      });
    });
    this.element.querySelector<HTMLSelectElement>('#dashSessionSelect')?.addEventListener('change', (e) => {
      this.selectedSessionId = (e.currentTarget as HTMLSelectElement).value;
      this.render();
    });
    this.element.querySelector('#expJson')?.addEventListener('click', () => exportConsolidatedJson(active, this.activeTier));
    this.element.querySelector('#expEncCsv')?.addEventListener('click', () =>
      downloadTextFile(`caper_${this.activeTier}_encounters.csv`, encountersToCsv(active), 'text/csv;charset=utf-8')
    );
    this.element.querySelector('#expQCsv')?.addEventListener('click', () =>
      downloadTextFile(`caper_${this.activeTier}_questionnaires.csv`, questionnairesToCsv(active), 'text/csv;charset=utf-8')
    );
    this.element.querySelector('#delSessionBtn')?.addEventListener('click', async () => {
      const sid = this.selectedSessionId;
      await deleteSession(sid);
      this.sessions = this.sessions.filter((s) => s.session_id !== sid);
      this.selectedSessionId = 'ALL';
      this.render('Deleted local session.');
    });
  }
}
