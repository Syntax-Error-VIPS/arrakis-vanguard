# Arrakis Vanguard — Architecture

- Track: Dunesday — Track 2: Arrakis Pulse (Desert Survival & Resource Intelligence)
- Storage: PostgreSQL (Supabase) via SQLAlchemy; SQLite fallback only if `DATABASE_URL` is unset.
- Flow: React + Canvas UI -> FastAPI -> ML/Routing/Rule modules -> Supabase PostgreSQL.
- Determinism: Seeded presets (`normal`, `worm_surge`, `sabotage`) so live demos never stall.
- Honesty rule: Label simulated scores clearly; never claim synthetic telemetry is real-world proof.
