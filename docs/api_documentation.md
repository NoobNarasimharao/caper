# CAPER REST API Documentation

Base URL: `http://127.0.0.1:8000`  
Interactive OpenAPI docs available at `/docs` when running `uvicorn api.main:app`.

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Service status, algorithm version, ML model load flag, counts |
| `POST` | `/api/player/register` | Register a player profile (idempotent) |
| `POST` | `/api/player/telemetry` | Submit standalone encounter telemetry to update player model |
| `GET` | `/api/player/{player_id}/profile` | Fetch capability, behaviour, confidence, and update history |
| `GET` | `/api/players` | List all registered players |
| `POST` | `/api/encounter/generate` | Generate a context-valid CAPER encounter with explainability trace |
| `POST` | `/api/encounter/complete` | Record encounter outcome telemetry and update player profile |
| `GET` | `/api/encounter/history/{player_id}` | Fetch persisted encounters for a player |
| `GET` | `/api/encounter/recent` | Fetch recent encounters across players |
| `GET` | `/api/world/regions` | List configured regions, terrain features, spawn zones, and rules |
| `GET` | `/api/enemies/archetypes` | List configurable enemy archetypes and stats |
| `GET` | `/api/experiments` | Return saved experiment results (or clean empty state if unrun) |
