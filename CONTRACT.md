# Arrakis Vanguard — API & Data Contract

Base URL: `/api`
Auth Header: `X-Arrakis-Id: SIETCH-742` (required on user-scoped endpoints after registration/login)

## Auth
- `POST /api/auth/register`
  - Body: `{"arrakis_id": "SIETCH-742", "display_name": "Crew 1", "pin": "1234"}`
  - Returns: `{"arrakis_id": "SIETCH-742", "display_name": "Crew 1", "token": "..."}`
- `POST /api/auth/login`
  - Body: `{"arrakis_id": "SIETCH-742", "pin": "1234"}`
  - Returns: `{"arrakis_id": "SIETCH-742", "display_name": "Crew 1", "token": "..."}`

## Services
1. `GET /api/grid/risk?harvest_intensity=0.6&preset=normal`
   - Returns: `{"grid_size": 20, "preset": "normal", "cells": [{"x": 0, "y": 0, "worm_risk": 0.2, "spice_density": 0.7}]}`
2. `POST /api/route/plan`
   - Body: `{"plan": "balanced", "start": [0, 0], "goal": [19, 19], "harvest_intensity": 0.6}`
   - Returns: `{"plan": "balanced", "path": [[0,0], ...], "distance": 28.4, "risk_score": 0.34, "water_cost": 14.2}`
3. `GET /api/water/forecast?cistern_liters=1200&burn_rate=180`
   - Returns: `{"cistern_liters": 1200, "burn_rate": 180, "days_left": 6.4, "status": "warning"}`
4. `POST /api/simulate/harvest`
   - Body: `{"arrakis_id": "SIETCH-742", "harvest_intensity": 0.8, "plan": "greedy", "preset": "worm_surge", "override": false}`
   - Returns: `{"run_id": 1, "expected_spice": 420, "worm_risk_peak": 0.81, "water_delta": -95}`
5. `POST /api/deliveries/verify` & `GET /api/deliveries`
   - Body: `{"manifest_id": "M-101", "crew_id": "C-1", "spice_mined": 500, "spice_received": 410, "route_ok": true}`
   - Returns: `{"manifest_id": "M-101", "status": "quarantined", "discrepancy_pct": 18.0, "reasons": ["MISMATCH_EXCEEDS_TOLERANCE"]}`
