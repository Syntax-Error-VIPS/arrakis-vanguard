# Arrakis Vanguard — Database Schema

Primary DB: PostgreSQL (Supabase) via SQLAlchemy (`DATABASE_URL`).
Local fallback: SQLite (`sqlite:///./arrakis.db`) only if `DATABASE_URL` is unset.

## Tables

### 1. `users`
Stores unique Arrakis IDs for multi-user demo isolation.
- `id` (UUID / String PK)
- `arrakis_id` (String, UNIQUE, indexed, e.g., `SIETCH-742`)
- `display_name` (String, nullable)
- `pin_hash` (String, hashed PIN/passcode)
- `created_at` (Timestamp, default UTC now)

### 2. `sessions` (optional if using stateless/signed tokens)
- `id` (UUID / String PK)
- `user_id` (FK -> `users.id`, ON DELETE CASCADE)
- `token_hash` (String, indexed)
- `expires_at` (Timestamp)
- `created_at` (Timestamp)

### 3. `simulations`
Stores harvest & trade-off runs linked to an Arrakis ID.
- `id` (Integer/UUID PK)
- `user_id` (FK -> `users.id`, ON DELETE CASCADE, indexed)
- `preset` (String: `normal` | `worm_surge` | `sabotage`)
- `plan` (String: `greedy` | `balanced` | `safe`)
- `harvest_intensity` (Float, 0.0 to 1.0)
- `override_used` (Boolean, default false)
- `expected_spice` (Float)
- `worm_risk_peak` (Float)
- `water_delta` (Float)
- `created_at` (Timestamp)

### 4. `routes`
Stores computed A* paths for history and replay.
- `id` (Integer/UUID PK)
- `user_id` (FK -> `users.id`, ON DELETE CASCADE, indexed)
- `simulation_id` (FK -> `simulations.id`, nullable, ON DELETE SET NULL)
- `plan` (String: `greedy` | `balanced` | `safe`)
- `start_json` (JSONB/Text: `[x, y]`)
- `goal_json` (JSONB/Text: `[x, y]`)
- `path_json` (JSONB/Text: `[[x, y], ...]`)
- `distance` (Float)
- `risk_score` (Float)
- `water_cost` (Float)
- `created_at` (Timestamp)

### 5. `deliveries`
Stores spice manifests and sabotage/rule-check audit results.
- `id` (Integer/UUID PK)
- `user_id` (FK -> `users.id`, ON DELETE CASCADE, indexed)
- `manifest_id` (String, indexed)
- `crew_id` (String)
- `spice_mined` (Float)
- `spice_received` (Float)
- `discrepancy_pct` (Float)
- `route_ok` (Boolean)
- `status` (String: `verified` | `flagged` | `quarantined`)
- `reasons_json` (JSONB/Text: list of rule codes)
- `created_at` (Timestamp)

## Constraints & Notes
- Enforce uniqueness on `users.arrakis_id` (case-normalized, e.g., uppercase trimmed).
- Enforce composite uniqueness on `(user_id, manifest_id)` if duplicate manifest detection is per-crew/user, or keep `manifest_id` indexed for cross-check flags.
- Use `JSON` / `Text` helpers in SQLAlchemy if you want the exact same models to run on both PostgreSQL and SQLite during local smoke tests.
