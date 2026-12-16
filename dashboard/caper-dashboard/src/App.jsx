import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { caperApi } from "./api.js";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "player", label: "Player Modelling" },
  { id: "history", label: "Encounter History" },
  { id: "experiments", label: "Experiment Comparison" },
  { id: "explain", label: "Algorithm Explainability" },
];

function EmptyState({ title, description }) {
  return (
    <div className="caper-card p-4 text-center text-secondary my-3">
      <h5 className="text-light mb-2">{title}</h5>
      <p className="mb-0 small">{description}</p>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("overview");
  const [health, setHealth] = useState(null);
  const [players, setPlayers] = useState([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [encounters, setEncounters] = useState([]);
  const [experiments, setExperiments] = useState(null);
  const [selectedEncounterId, setSelectedEncounterId] = useState("");
  const [regions, setRegions] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [h, p, e, exp, regs] = await Promise.all([
        caperApi.getHealth(),
        caperApi.listPlayers(),
        caperApi.getRecentEncounters(100),
        caperApi.getExperiments(),
        caperApi.getRegions(),
      ]);
      setHealth(h);
      setPlayers(p);
      setEncounters(e);
      setExperiments(exp);
      setRegions(regs);
      if (p.length > 0 && !selectedPlayerId) setSelectedPlayerId(p[0].player_id);
      if (e.length > 0 && !selectedEncounterId) setSelectedEncounterId(e[0].encounter_id);
    } catch (err) {
      setError(`Backend unavailable (${err.message}). Start FastAPI with: uvicorn api.main:app --reload`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectedPlayer = useMemo(
    () => players.find((p) => p.player_id === selectedPlayerId) || null,
    [players, selectedPlayerId]
  );

  const selectedEncounter = useMemo(
    () => encounters.find((e) => e.encounter_id === selectedEncounterId) || encounters[0] || null,
    [encounters, selectedEncounterId]
  );

  const overviewStats = useMemo(() => {
    const total = encounters.length;
    const completed = encounters.filter((e) => e.completed === true).length;
    const uniqueComps = new Set(encounters.map((e) => e.composition_signature)).size;
    const avgLatency =
      total > 0
        ? encounters.reduce((acc, e) => acc + (e.generation_latency_ms || 0), 0) / total
        : 0;
    const contextViolations = encounters.filter((e) => e.context_score <= 0).length;
    return {
      total,
      completed,
      uniqueComps,
      avgLatency: avgLatency.toFixed(2),
      contextViolations,
      version: health?.algorithm_version || "N/A",
    };
  }, [encounters, health]);

  const playerTimelineData = useMemo(() => {
    if (!selectedPlayer || !selectedPlayer.capability_history) return [];
    return selectedPlayer.capability_history.map((item, idx) => ({
      step: idx + 1,
      combat: Number((item.capability?.combat_effectiveness ?? 0).toFixed(3)),
      aggression: Number((item.capability?.aggression_tendency ?? 0).toFixed(3)),
      defense: Number((item.capability?.defensive_tendency ?? 0).toFixed(3)),
      resource: Number((item.capability?.resource_management ?? 0).toFixed(3)),
      confidence: Number(
        (
          (item.confidence || []).reduce((a, b) => a + b, 0) /
          Math.max(1, (item.confidence || []).length)
        ).toFixed(3)
      ),
    }));
  }, [selectedPlayer]);

  return (
    <div className="container-fluid py-4 px-4">
      <header className="d-flex flex-wrap justify-content-between align-items-center mb-4 pb-3 border-bottom border-secondary">
        <div>
          <h2 className="mb-1 fw-bold text-info">CAPER Research & Analytics Dashboard</h2>
          <p className="mb-0 text-secondary small">
            Context-Aware Player-Experience-Based Encounter Recomposition
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className={`badge ${health ? "bg-success" : "bg-danger"}`}>
            {health ? `API Online (${health.algorithm_version})` : "API Offline"}
          </span>
          <button className="btn btn-sm btn-outline-info" onClick={loadAll} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh Data"}
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-warning" role="alert">
          {error}
        </div>
      )}

      <ul className="nav nav-pills mb-4 gap-2">
        {TABS.map((tab) => (
          <li className="nav-item" key={tab.id}>
            <button
              className={`nav-link ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>

      {activeTab === "overview" && (
        <div>
          <div className="row g-3 mb-4">
            {[
              { label: "Total Encounters Generated", value: overviewStats.total },
              { label: "Completed Encounters", value: overviewStats.completed },
              { label: "Unique Compositions", value: overviewStats.uniqueComps },
              { label: "Avg Generation Latency (ms)", value: overviewStats.avgLatency },
              { label: "Context Violations", value: overviewStats.contextViolations },
              { label: "Algorithm Version", value: overviewStats.version },
            ].map((kpi) => (
              <div className="col-md-4 col-lg-2" key={kpi.label}>
                <div className="caper-card p-3 h-100">
                  <div className="small text-secondary mb-1">{kpi.label}</div>
                  <div className="caper-kpi">{kpi.value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="caper-card p-3">
            <h5 className="mb-3">Configured Open-World Regions ({regions.length})</h5>
            {regions.length === 0 ? (
              <EmptyState
                title="No Regions Loaded"
                description="Connect to the CAPER FastAPI backend to inspect configured regions."
              />
            ) : (
              <div className="table-responsive">
                <table className="table table-dark table-dark-custom table-sm align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Region</th>
                      <th>Environment</th>
                      <th>Allowed Archetypes</th>
                      <th>Enemy Bounds</th>
                      <th>Difficulty Limits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regions.map((r) => (
                      <tr key={r.region_id}>
                        <td className="fw-semibold">{r.display_name}</td>
                        <td>{r.environment_type}</td>
                        <td>{r.allowed_archetypes.join(", ")}</td>
                        <td>
                          {r.min_enemies} – {r.max_enemies}
                        </td>
                        <td>
                          {r.min_difficulty.toFixed(2)} – {r.max_difficulty.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "player" && (
        <div>
          {players.length === 0 ? (
            <EmptyState
              title="No Player Telemetry Recorded"
              description="Register a player or complete encounters in Unity / simulation to view live player models."
            />
          ) : (
            <div>
              <div className="mb-3 d-flex align-items-center gap-3">
                <label className="form-label mb-0">Select Player:</label>
                <select
                  className="form-select form-select-sm bg-dark text-light border-secondary w-auto"
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                >
                  {players.map((p) => (
                    <option key={p.player_id} value={p.player_id}>
                      {p.player_id} ({p.total_encounters} encounters)
                    </option>
                  ))}
                </select>
              </div>

              {selectedPlayer && (
                <div className="row g-3">
                  <div className="col-lg-5">
                    <div className="caper-card p-3 h-100">
                      <h5 className="mb-3">Capability & Confidence</h5>
                      <ul className="list-group list-group-flush">
                        {[
                          ["Combat Effectiveness", selectedPlayer.capability.combat_effectiveness, selectedPlayer.capability_confidence[0]],
                          ["Aggression Tendency", selectedPlayer.capability.aggression_tendency, selectedPlayer.capability_confidence[1]],
                          ["Defensive Tendency", selectedPlayer.capability.defensive_tendency, selectedPlayer.capability_confidence[2]],
                          ["Resource Management", selectedPlayer.capability.resource_management, selectedPlayer.capability_confidence[3]],
                        ].map(([name, val, conf]) => (
                          <li key={name} className="list-group-item bg-transparent text-light d-flex justify-content-between">
                            <span>{name}</span>
                            <span>
                              <strong>{Number(val).toFixed(3)}</strong>{" "}
                              <span className="text-secondary small">(conf {Number(conf).toFixed(2)})</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                      <h6 className="mt-4 mb-2 text-info">Behavioural Tendencies (Continuous)</h6>
                      <div className="d-flex flex-wrap gap-2">
                        {Object.entries(selectedPlayer.behaviour).map(([k, v]) => (
                          <span key={k} className="badge bg-secondary p-2">
                            {k}: {Number(v).toFixed(2)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="col-lg-7">
                    <div className="caper-card p-3 h-100">
                      <h5 className="mb-3">Capability & Confidence Trajectory</h5>
                      {playerTimelineData.length === 0 ? (
                        <EmptyState
                          title="No Updates Yet"
                          description="Submit encounter telemetry to observe capability evolution over time."
                        />
                      ) : (
                        <ResponsiveContainer width="100%" height={280}>
                          <LineChart data={playerTimelineData}>
                            <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                            <XAxis dataKey="step" stroke="#94a3b8" />
                            <YAxis domain={[0, 1]} stroke="#94a3b8" />
                            <Tooltip />
                            <Legend />
                            <Line type="monotone" dataKey="combat" stroke="#38bdf8" />
                            <Line type="monotone" dataKey="aggression" stroke="#f87171" />
                            <Line type="monotone" dataKey="defense" stroke="#34d399" />
                            <Line type="monotone" dataKey="resource" stroke="#fbbf24" />
                            <Line type="monotone" dataKey="confidence" stroke="#c084fc" strokeDasharray="4 4" />
                          </LineChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <div className="caper-card p-3">
          <h5 className="mb-3">Generated Encounter History</h5>
          {encounters.length === 0 ? (
            <EmptyState
              title="No Encounters Generated Yet"
              description="Encounters generated via Unity or POST /api/encounter/generate will appear here."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-dark-custom table-sm align-middle">
                <thead>
                  <tr>
                    <th>Encounter ID</th>
                    <th>Player</th>
                    <th>Region</th>
                    <th>Composition</th>
                    <th>Pred. Diff</th>
                    <th>Novelty</th>
                    <th>Outcome</th>
                    <th>Version</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {encounters.map((e) => (
                    <tr
                      key={e.encounter_id}
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setSelectedEncounterId(e.encounter_id);
                        setActiveTab("explain");
                      }}
                    >
                      <td className="font-monospace small">{e.encounter_id}</td>
                      <td>{e.player_id}</td>
                      <td>{e.region_id}</td>
                      <td>{e.composition_signature}</td>
                      <td>{e.predicted_difficulty.toFixed(2)}</td>
                      <td>{e.novelty_score.toFixed(2)}</td>
                      <td>
                        {e.completed === null
                          ? "Pending"
                          : e.completed
                          ? "Completed"
                          : "Failed"}
                      </td>
                      <td className="small">{e.algorithm_version}</td>
                      <td className="small text-secondary">{e.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "experiments" && (
        <div>
          {!experiments || !experiments.has_results ? (
            <EmptyState
              title="No Experiment Results Available"
              description="Run `python experiments/run_all_experiments.py` to populate baseline comparisons and ablation results."
            />
          ) : (
            <div className="d-flex flex-column gap-4">
              <div className="caper-card p-3">
                <h5 className="mb-3">Baseline Comparison (Seed {experiments.seed})</h5>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={experiments.baselines}>
                    <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                    <XAxis dataKey="method" stroke="#94a3b8" />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="mean_difficulty_mismatch" name="Difficulty Mismatch" fill="#f87171" />
                    <Bar dataKey="consecutive_cosine_similarity" name="Consecutive Similarity" fill="#fbbf24" />
                    <Bar dataKey="mean_behavioural_suitability" name="Behavioural Fit" fill="#38bdf8" />
                    <Bar dataKey="satisfaction_proxy_mean" name="Synthetic Proxy" fill="#34d399" />
                  </BarChart>
                </ResponsiveContainer>
                <div className="table-responsive mt-3">
                  <table className="table table-dark table-dark-custom table-sm">
                    <thead>
                      <tr>
                        <th>Method</th>
                        <th>Unique / Player</th>
                        <th>Consec. Sim</th>
                        <th>Diff. Mismatch</th>
                        <th>Behav. Fit</th>
                        <th>Violations</th>
                        <th>Latency (ms)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {experiments.baselines.map((b) => (
                        <tr key={b.method}>
                          <td className="fw-semibold">{b.method}</td>
                          <td>{b.unique_compositions_per_player}</td>
                          <td>{b.consecutive_cosine_similarity}</td>
                          <td>{b.mean_difficulty_mismatch}</td>
                          <td>{b.mean_behavioural_suitability}</td>
                          <td>{b.hard_constraint_violations}</td>
                          <td>{b.mean_latency_ms}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="caper-card p-3">
                <h5 className="mb-3">Ablation Study</h5>
                <div className="table-responsive">
                  <table className="table table-dark table-dark-custom table-sm">
                    <thead>
                      <tr>
                        <th>Variant</th>
                        <th>Cold-Start Diff Mismatch</th>
                        <th>Full Diff Mismatch</th>
                        <th>Consec. Similarity</th>
                        <th>Behav. Fit</th>
                        <th>Unique / Player</th>
                      </tr>
                    </thead>
                    <tbody>
                      {experiments.ablations.map((a) => (
                        <tr key={a.variant}>
                          <td className="fw-semibold">{a.variant}</td>
                          <td>{a.cold_start_difficulty_mismatch}</td>
                          <td>{a.full_difficulty_mismatch}</td>
                          <td>{a.consecutive_cosine_similarity}</td>
                          <td>{a.mean_behavioural_suitability}</td>
                          <td>{a.unique_compositions_per_player}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "explain" && (
        <div>
          {!selectedEncounter ? (
            <EmptyState
              title="No Encounter Selected"
              description="Generate an encounter or click a row in Encounter History to inspect candidate scoring and rejection reasons."
            />
          ) : (
            <div className="d-flex flex-column gap-3">
              <div className="caper-card p-3">
                <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
                  <h5 className="mb-0">Explainability Trace: {selectedEncounter.encounter_id}</h5>
                  <select
                    className="form-select form-select-sm bg-dark text-light border-secondary w-auto"
                    value={selectedEncounter.encounter_id}
                    onChange={(e) => setSelectedEncounterId(e.target.value)}
                  >
                    {encounters.map((e) => (
                      <option key={e.encounter_id} value={e.encounter_id}>
                        {e.encounter_id} ({e.region_id}: {e.composition_signature})
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-info mb-2">{selectedEncounter.selection_explanation}</p>
                <div className="small text-secondary">
                  Weights: {JSON.stringify(selectedEncounter.weights_used)} | Confidence:{" "}
                  {JSON.stringify(selectedEncounter.confidence_summary)}
                </div>
              </div>

              <div className="row g-3">
                <div className="col-lg-8">
                  <div className="caper-card p-3 h-100">
                    <h6>Valid Candidates Ranked ({selectedEncounter.ranked_candidates.length})</h6>
                    <div className="table-responsive">
                      <table className="table table-dark table-dark-custom table-sm">
                        <thead>
                          <tr>
                            <th>Composition</th>
                            <th>Pred. Diff</th>
                            <th>Qd</th>
                            <th>Qb</th>
                            <th>Qn</th>
                            <th>Qc</th>
                            <th>Total Q(E)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedEncounter.ranked_candidates.map((c) => (
                            <tr
                              key={c.signature}
                              className={
                                c.signature === selectedEncounter.composition_signature ? "table-active" : ""
                              }
                            >
                              <td className="fw-semibold">{c.signature}</td>
                              <td>{c.predicted_difficulty.toFixed(2)}</td>
                              <td>{c.qd.toFixed(3)}</td>
                              <td>{c.qb.toFixed(3)}</td>
                              <td>{c.qn.toFixed(3)}</td>
                              <td>{c.qc.toFixed(3)}</td>
                              <td className="fw-bold text-info">{c.total_score.toFixed(3)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                <div className="col-lg-4">
                  <div className="caper-card p-3 h-100">
                    <h6>Rejected Candidates ({selectedEncounter.rejected_candidates.length})</h6>
                    {selectedEncounter.rejected_candidates.length === 0 ? (
                      <p className="small text-secondary">No invalid candidates probed for this request.</p>
                    ) : (
                      <ul className="list-group list-group-flush">
                        {selectedEncounter.rejected_candidates.map((r, idx) => (
                          <li key={`${r.signature}_${idx}`} className="list-group-item bg-transparent text-light small">
                            <strong>{r.signature}</strong>: {r.reasons.join(", ")}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
