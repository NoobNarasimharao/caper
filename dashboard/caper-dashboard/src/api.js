const API_BASE = import.meta.env.VITE_API_BASE || "";

async function fetchJson(path, options = {}) {
  const resp = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error(`HTTP ${resp.status}: ${detail}`);
  }
  return resp.json();
}

export const caperApi = {
  getHealth: () => fetchJson("/api/health"),
  listPlayers: () => fetchJson("/api/players"),
  getPlayerProfile: (playerId) => fetchJson(`/api/player/${encodeURIComponent(playerId)}/profile`),
  getRecentEncounters: (limit = 50) => fetchJson(`/api/encounter/recent?limit=${limit}`),
  getPlayerEncounters: (playerId) => fetchJson(`/api/encounter/history/${encodeURIComponent(playerId)}`),
  getRegions: () => fetchJson("/api/world/regions"),
  getArchetypes: () => fetchJson("/api/enemies/archetypes"),
  getExperiments: () => fetchJson("/api/experiments"),
  generateEncounter: (playerId, regionId, spawnZoneId = null, algorithm = "bhbrs") =>
    fetchJson("/api/encounter/generate", {
      method: "POST",
      body: JSON.stringify({
        player_id: playerId,
        world_context: { region_id: regionId, spawn_zone_id: spawnZoneId },
        algorithm,
      }),
    }),
};
