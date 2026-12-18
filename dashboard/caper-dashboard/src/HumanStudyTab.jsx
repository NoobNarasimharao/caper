import React, { useCallback, useEffect, useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

const SUBVIEWS = [
  { id: "overview", label: "Study Overview" },
  { id: "participant", label: "Participant Session Viewer" },
  { id: "comparison", label: "Algorithm Comparison" },
  { id: "bayesian", label: "Bayesian Player Modelling" },
  { id: "export", label: "Research Data Export" },
];

export default function HumanStudyTab() {
  const [subview, setSubview] = useState("overview");
  const [tier, setTier] = useState("pilot"); // "pilot" | "formal" | "automated_test"
  const [researcherKey, setResearcherKey] = useState(
    () => window.sessionStorage.getItem("caper_researcher_key") || "caper-research-admin-local"
  );
  const [summary, setSummary] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [sessionDetail, setSessionDetail] = useState(null);
  const [studyConfig, setStudyConfig] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const authHeaders = useCallback(
    () => ({ "X-CAPER-Researcher-Key": researcherKey }),
    [researcherKey]
  );

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cfgRes, sumRes, sessRes] = await Promise.all([
        fetch(`${API_BASE}/api/study/config`),
        fetch(`${API_BASE}/api/study/admin/summary?tier=${tier}`, { headers: authHeaders() }),
        fetch(`${API_BASE}/api/study/admin/sessions?tier=${tier}`, { headers: authHeaders() }),
      ]);
      if (cfgRes.ok) {
        setStudyConfig(await cfgRes.json());
      }
      if (!sumRes.ok) {
        const msg = await sumRes.text();
        throw new Error(`Admin Summary (${sumRes.status}): ${msg}`);
      }
      if (!sessRes.ok) {
        const msg = await sessRes.text();
        throw new Error(`Admin Sessions (${sessRes.status}): ${msg}`);
      }
      const sumJson = await sumRes.json();
      const sessJson = await sessRes.json();
      setSummary(sumJson);
      setSessions(sessJson);
      if (sessJson.length > 0 && !sessJson.some((s) => s.session_id === selectedSessionId)) {
        setSelectedSessionId(sessJson[0].session_id);
      } else if (sessJson.length === 0) {
        setSelectedSessionId("");
        setSessionDetail(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load human study telemetry.");
    } finally {
      setLoading(false);
    }
  }, [tier, authHeaders, selectedSessionId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!selectedSessionId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/study/admin/session/${selectedSessionId}/detail`, {
          headers: authHeaders(),
        });
        if (res.ok && active) {
          setSessionDetail(await res.json());
        }
      } catch {
        // handled cleanly by empty detail guard
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedSessionId, authHeaders]);

  const handleKeySave = (val) => {
    setResearcherKey(val);
    window.sessionStorage.setItem("caper_researcher_key", val);
  };

  const triggerExport = async (table, fmt) => {
    try {
      const res = await fetch(
        `${API_BASE}/api/study/admin/export?tier=${tier}&table=${table}&fmt=${fmt}`,
        { headers: authHeaders() }
      );
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `caper_${tier}_${table}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  const ov = summary?.overview;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Study Control Header */}
      <div
        style={{
          background: "#0f172a",
          border: "1px solid #334155",
          borderRadius: 10,
          padding: 16,
          display: "flex",
          flexWrap: "wrap",
          gap: 14,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#38bdf8" }}>
            CAPER Human Playtest &amp; Research Study Console
          </div>
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
            Formal Collection Gate:{" "}
            <strong style={{ color: studyConfig?.formal_collection_enabled ? "#34d399" : "#fbbf24" }}>
              {studyConfig?.formal_collection_enabled ? "ENABLED (ACTIVE IRB)" : "LOCKED (PRE-APPROVAL / PILOT ONLY)"}
            </strong>{" "}
            | Protocol: {studyConfig?.ethics_protocol_ref || "DRAFT"}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label style={{ fontSize: 12, color: "#cbd5e1" }}>Dataset Tier:</label>
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            style={{ background: "#1e293b", color: "#f8fafc", border: "1px solid #475569", borderRadius: 6, padding: "6px 10px" }}
          >
            <option value="pilot">Pilot Study (Human Feasibility)</option>
            <option value="formal">Formal Confirmatory Study</option>
            <option value="automated_test">Automated Synthetic Test Sessions Only</option>
          </select>

          <input
            type="password"
            value={researcherKey}
            onChange={(e) => handleKeySave(e.target.value)}
            placeholder="Researcher Key"
            title="X-CAPER-Researcher-Key header for admin endpoints"
            style={{ background: "#1e293b", color: "#f8fafc", border: "1px solid #475569", borderRadius: 6, padding: "6px 10px", width: 170 }}
          />
          <button
            onClick={fetchAll}
            style={{ background: "#0284c7", color: "white", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer", fontWeight: 600 }}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {tier === "automated_test" && (
        <div style={{ background: "#451a03", border: "1px solid #d97706", color: "#fde68a", padding: 10, borderRadius: 8, fontSize: 13 }}>
          <strong>AUTOMATED TEST DATA VIEW:</strong> Sessions shown here are synthetic verification runs only and are strictly excluded from pilot/formal exports.
        </div>
      )}

      {error && (
        <div style={{ background: "#450a0a", border: "1px solid #dc2626", color: "#fecaca", padding: 10, borderRadius: 8, fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* Sub-view Navigation */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {SUBVIEWS.map((sv) => (
          <button
            key={sv.id}
            onClick={() => setSubview(sv.id)}
            style={{
              padding: "7px 14px",
              borderRadius: 6,
              border: subview === sv.id ? "1px solid #38bdf8" : "1px solid #334155",
              background: subview === sv.id ? "#0369a1" : "#1e293b",
              color: "#f8fafc",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: subview === sv.id ? 600 : 400,
            }}
          >
            {sv.label}
          </button>
        ))}
      </div>

      {/* 1. STUDY OVERVIEW */}
      {subview === "overview" && ov && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          {[
            ["Study Tier", ov.study_tier.toUpperCase()],
            ["Recruitment Target", ov.recruitment_target],
            ["Total Sessions", ov.total_sessions],
            ["Completed Sessions", ov.completed_sessions],
            ["Active / Incomplete", ov.active_or_created_sessions],
            ["Withdrawn Sessions", ov.withdrawn_sessions],
            ["Protocol Deviations", ov.protocol_deviations],
          ].map(([k, v]) => (
            <div key={k} style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, color: "#94a3b8", textTransform: "uppercase" }}>{k}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#f8fafc", marginTop: 4 }}>{v}</div>
            </div>
          ))}

          <div style={{ gridColumn: "1 / -1", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", marginBottom: 8 }}>
              Balanced 6-Order Latin-Square Condition Distribution
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {Object.entries(ov.condition_order_distribution || {}).map(([ord, cnt]) => (
                <div key={ord} style={{ background: "#1e293b", padding: "8px 14px", borderRadius: 6, border: "1px solid #475569" }}>
                  <span style={{ color: "#38bdf8", fontWeight: 700 }}>{ord}</span>: {cnt}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. PARTICIPANT SESSION VIEWER */}
      {subview === "participant" && (
        <div style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 14 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, color: "#cbd5e1", fontWeight: 600 }}>Select Session:</span>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              style={{ background: "#1e293b", color: "#f8fafc", border: "1px solid #475569", borderRadius: 6, padding: "6px 10px" }}
            >
              {sessions.length === 0 && <option value="">No sessions recorded in tier '{tier}'</option>}
              {sessions.map((s) => (
                <option key={s.session_id} value={s.session_id}>
                  {s.participant_id} ({s.session_id}) — Order {s.condition_order} — {s.status} [{s.encounters_logged} enc]
                </option>
              ))}
            </select>
          </div>

          {sessionDetail ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ fontSize: 13, color: "#e2e8f0" }}>
                Participant: <strong>{sessionDetail.session.participant_id}</strong> | Order:{" "}
                <strong style={{ color: "#38bdf8" }}>{sessionDetail.session.condition_order}</strong> | Status:{" "}
                <strong>{sessionDetail.session.status}</strong> | Step: {sessionDetail.session.current_workflow_step}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                {sessionDetail.blocks.map((b) => (
                  <div key={b.block_index} style={{ background: "#1e293b", border: "1px solid #475569", borderRadius: 8, padding: 10 }}>
                    <div style={{ fontWeight: 700, color: "#38bdf8" }}>
                      Block {b.block_index} — {b.condition_id}
                    </div>
                    <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 4 }}>
                      Algorithm: {b.algorithm_version} ({b.algorithm_id})
                    </div>
                    <div style={{ fontSize: 12, color: "#94a3b8" }}>
                      Progress: {b.encounters_completed}/{b.target_encounters} ({b.status})
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid #334155", color: "#94a3b8" }}>
                      <th style={{ padding: 6 }}>Blk</th>
                      <th style={{ padding: 6 }}>Cond</th>
                      <th style={{ padding: 6 }}>Step</th>
                      <th style={{ padding: 6 }}>Squad</th>
                      <th style={{ padding: 6 }}>Strain</th>
                      <th style={{ padding: 6 }}>Self-Rate</th>
                      <th style={{ padding: 6 }}>Overload</th>
                      <th style={{ padding: 6 }}>H</th>
                      <th style={{ padding: 6 }}>Srv / RTT ms</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessionDetail.encounter_timeline.map((e) => (
                      <tr key={e.encounter_id} style={{ borderBottom: "1px solid #1e293b", color: "#e2e8f0" }}>
                        <td style={{ padding: 6 }}>{e.block_index}</td>
                        <td style={{ padding: 6 }}>{e.condition_id}</td>
                        <td style={{ padding: 6 }}>{e.step}</td>
                        <td style={{ padding: 6 }}>{e.composition_signature}</td>
                        <td style={{ padding: 6 }}>{e.observed_gameplay_strain?.toFixed(3)}</td>
                        <td style={{ padding: 6 }}>{e.perceived_challenge_rating ?? "—"}</td>
                        <td style={{ padding: 6, color: e.overload_flag ? "#f87171" : "#34d399" }}>
                          {e.overload_flag ? "YES" : "NO"}
                        </td>
                        <td style={{ padding: 6 }}>{e.lookahead_horizon_used}</td>
                        <td style={{ padding: 6 }}>
                          {e.algorithm_inference_ms ?? "—"} / {e.client_rtt_ms ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div style={{ color: "#94a3b8", fontSize: 13 }}>No participant session selected or available yet.</div>
          )}
        </div>
      )}

      {/* 3. ALGORITHM COMPARISON (EXCLUDES HUMAN LATENT SKILL MAE) */}
      {subview === "comparison" && summary && (
        <div style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 14 }}>
          {summary.comparative_outcomes_locked_for_blinding ? (
            <div style={{ color: "#fbbf24", fontSize: 13 }}>
              <strong>BLINDING LOCK ACTIVE:</strong> Comparative condition outcomes are hidden during formal data collection (`hide_comparative_outcomes=true`) to prevent selective stopping or peeking.
            </div>
          ) : (
            <>
              <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 10 }}>
                Observable behavioral, overload, variety, and latency metrics per condition. Note: Unobservable human latent skill MAE is intentionally omitted.
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid #334155", color: "#94a3b8" }}>
                      <th style={{ padding: 8 }}>Condition</th>
                      <th style={{ padding: 8 }}>Encounters</th>
                      <th style={{ padding: 8 }}>Completion</th>
                      <th style={{ padding: 8 }}>Overload</th>
                      <th style={{ padding: 8 }}>Cold Overload</th>
                      <th style={{ padding: 8 }}>Mean Strain</th>
                      <th style={{ padding: 8 }}>Unique Squads</th>
                      <th style={{ padding: 8 }}>H=2 Rate</th>
                      <th style={{ padding: 8 }}>Srv ms / RTT ms</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary.condition_comparison || []).map((c) => (
                      <tr key={c.condition_id} style={{ borderBottom: "1px solid #1e293b", color: "#f8fafc" }}>
                        <td style={{ padding: 8, fontWeight: 700, color: "#38bdf8" }}>{c.condition_id}</td>
                        <td style={{ padding: 8 }}>{c.n_encounters}</td>
                        <td style={{ padding: 8 }}>{c.completion_rate ?? "—"}</td>
                        <td style={{ padding: 8 }}>{c.overload_rate ?? "—"}</td>
                        <td style={{ padding: 8 }}>{c.cold_start_overload_rate ?? "—"}</td>
                        <td style={{ padding: 8 }}>{c.mean_observed_strain ?? "—"}</td>
                        <td style={{ padding: 8 }}>{c.unique_signatures_total ?? "—"}</td>
                        <td style={{ padding: 8 }}>{c.h2_activation_rate ?? "—"}</td>
                        <td style={{ padding: 8 }}>
                          {c.mean_algorithm_ms ?? "—"} / {c.mean_client_rtt_ms ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. BAYESIAN PLAYER MODELLING */}
      {subview === "bayesian" && (
        <div style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", marginBottom: 8 }}>
            Bayesian Skill Posterior, Entropy, Regime Shift &amp; Lookahead VoI Evolution
          </div>
          {sessionDetail && sessionDetail.belief_snapshots?.length > 0 ? (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ textAlign: "left", borderBottom: "1px solid #334155", color: "#94a3b8" }}>
                    <th style={{ padding: 6 }}>Block</th>
                    <th style={{ padding: 6 }}>Step</th>
                    <th style={{ padding: 6 }}>Skill Posterior Mean ± SD</th>
                    <th style={{ padding: 6 }}>95% CI Width</th>
                    <th style={{ padding: 6 }}>Posterior Entropy</th>
                    <th style={{ padding: 6 }}>Regime Shift P(r≤1)</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionDetail.belief_snapshots.map((sn, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid #1e293b", color: "#e2e8f0" }}>
                      <td style={{ padding: 6 }}>{sn.block_index}</td>
                      <td style={{ padding: 6 }}>{sn.step_index}</td>
                      <td style={{ padding: 6 }}>
                        {sn.skill_mean?.toFixed(3)} ± {sn.skill_std?.toFixed(3)}
                      </td>
                      <td style={{ padding: 6 }}>
                        {(sn.skill_ci_high - sn.skill_ci_low).toFixed(3)} [{sn.skill_ci_low?.toFixed(2)}, {sn.skill_ci_high?.toFixed(2)}]
                      </td>
                      <td style={{ padding: 6 }}>{sn.posterior_entropy != null ? sn.posterior_entropy.toFixed(3) : "—"}</td>
                      <td style={{ padding: 6, color: sn.skill_shift_prob > 0.25 ? "#fbbf24" : "#94a3b8" }}>
                        {sn.skill_shift_prob?.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ color: "#94a3b8", fontSize: 13 }}>Select a session with recorded telemetry snapshots in Participant Session Viewer to inspect posterior evolution.</div>
          )}
        </div>
      )}

      {/* 5. RESEARCH DATA EXPORT */}
      {subview === "export" && (
        <div style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 13, color: "#cbd5e1" }}>
            All exports strictly respect dataset tier segregation (<strong>{tier}</strong>) and automatically exclude <code>consent_records</code>.
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[
              ["encounters", "csv", "Encounter Telemetry (CSV)"],
              ["encounters", "json", "Encounter Telemetry (JSON)"],
              ["questionnaires", "csv", "Questionnaire Responses (CSV)"],
              ["questionnaires", "json", "Questionnaire Responses (JSON)"],
              ["sessions", "csv", "Participant Sessions (CSV)"],
              ["manifest", "json", "Config Manifest & Questionnaire Schemas (JSON)"],
            ].map(([tbl, fmt, label]) => (
              <button
                key={`${tbl}_${fmt}`}
                onClick={() => triggerExport(tbl, fmt)}
                style={{ background: "#1e293b", color: "#38bdf8", border: "1px solid #38bdf8", borderRadius: 6, padding: "8px 14px", cursor: "pointer", fontSize: 13 }}
              >
                Download {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
