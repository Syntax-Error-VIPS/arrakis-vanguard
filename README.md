# Arrakis Vanguard

**Dunesday — Track 2: Arrakis Pulse (The Spice & Sand Protocol)**  
*Others predict the worm. We show our own mining calls it.*

Arrakis Vanguard is a desert survival and resource-intelligence prototype that helps harvesting crews balance spice extraction, sandworm exposure, water runway, and delivery integrity. Each user can create a unique **Arrakis ID** (e.g., `SIETCH-742`) to save isolated simulation runs, routes, and manifest checks.

> **Simulation Notice:** Telemetry, seismic readings, and spice manifests in this prototype are generated from seeded synthetic presets (`normal`, `worm_surge`, `sabotage`) for deterministic live demos—not real-world field data.

## Core Services

1. **Seismic & Worm Risk Scoring:** Random Forest scoring per grid cell using vibration, terrain features, and `harvest_intensity`.
2. **Risk-Aware Field & Route Planning:** Weighted `heapq` A* pathfinding across **Greedy**, **Balanced**, and **Safe** plans with bounded detour penalties.
3. **Water Runway & Shortage Forecasting:** Linear Regression forecasting with rolling smoothing and non-negative clamping to estimate days remaining.
4. **Interactive Harvest & Trade-Off Simulator:** Live Canvas heatmap where adjusting `harvest_intensity` updates risk exposure, routes, and resource deltas.
5. **Spice Delivery & Sabotage Verification:** Rule engine checking mined vs. received tolerance bands, duplicate manifests, and route mismatches (`verified`, `flagged`, `quarantined`).

## Tech Stack

- **Backend:** FastAPI, Pydantic, SQLAlchemy, Python (`uv`)
- **Database:** PostgreSQL (Supabase) via `DATABASE_URL` (local SQLite fallback if unset)
- **Simulation & ML:** `pandas`, `NumPy`, `scikit-learn` (Random Forest + Linear Regression), `heapq` A*
- **Frontend:** React, Vite, Tailwind CSS, HTML5 Canvas

## Repository Structure

```text
arrakis-vanguard/
├── CONTRACT.md          # Locked API routes, JSON payloads, X-Arrakis-Id header
├── ARCHITECTURE.md      # System flow, DB fallback, seeded presets
├── SCHEMA.md            # PostgreSQL/SQLite tables & constraints
├── TEAM_LANES.md        # 3-branch file ownership & merge rules
├── .env.example
├── backend/             # FastAPI, DB/Auth, Rule Engine, Simulator, ML & A*
└── frontend/            # React + Vite + Tailwind + Canvas UI
