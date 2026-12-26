"""
FastAPI Application — M4 Milestone
Arrakis Vanguard Backend

Wires every CONTRACT.md endpoint to the real engine modules:
- simulator (M1): deterministic seeded desert grids
- ml_models  (M2): RandomForest worm-risk model + LinearRegression water runway
- routing    (M3): A* route planning with bounded risk weights
- checks     (M3 API lane): delivery sabotage-rule verification

Plus auth (register/login), CORS, and persistence of simulations, routes,
and deliveries (SQLite fallback when DATABASE_URL is unset; Supabase
PostgreSQL when it is set — see config.py).
"""

import os
import sys
import json
from datetime import datetime
from typing import List

# Ensure both the repo root (for the `backend.` package) and the backend/
# directory are importable. The engine lane (simulator/ml_models/routing)
# imports its siblings as top-level modules (`from simulator import ...`),
# so backend/ itself must be on sys.path — the same convention the test
# suite in backend/tests/test_engine.py uses.
_REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
for _p in (_REPO_ROOT, _BACKEND_DIR):
    if _p not in sys.path:
        sys.path.append(_p)

from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from backend.config import settings
from backend.database import Base, engine, get_db
from backend.models_db import User, Simulation, Route, Delivery
from backend.schemas import (
    RegisterRequest, LoginRequest, AuthResponse,
    CellRisk, GridRiskResponse,
    RoutePlanRequest, RoutePlanResponse,
    WaterForecastResponse,
    HarvestSimulateRequest, HarvestSimulateResponse,
    DeliveryVerifyRequest, DeliveryVerifyResponse,
    DeliveryResponse,
)
from backend.auth import (
    register_user, authenticate_user, create_access_token,
    get_current_user,
)
from backend.checks import check_delivery

# Engine modules (feat/ml-routing lane)
from simulator import generate_grid
from ml_models import train_worm_risk_model, forecast_water_runway
from routing import plan_route, RouteNotPossibleError


# ─── App Setup ────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Arrakis Vanguard API",
    description="Desert Survival & Resource Intelligence — Dunesday Track 2",
    version="1.0.0",
)

# CORS: comma-separated CORS_ORIGINS env var, default "*" for local dev.
# allow_credentials is disabled so the "*" origin stays browser-legal.
_CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables on startup (safe for SQLite fallback and Postgres)
Base.metadata.create_all(bind=engine)


# ─── Engine access ────────────────────────────────────────────────────────────

#: Process-wide worm-risk model, trained lazily once (deterministic, seeded).
_WORM_MODEL = None
_WORM_MODEL_FAILED = False


def _get_worm_model():
    """Return the trained M2 worm-risk model, or None if training failed.

    A None model simply means routes are scored on the grid's own
    ``worm_risk`` field instead of the RF prediction — the route engine
    handles both (see routing.plan_route).
    """
    global _WORM_MODEL, _WORM_MODEL_FAILED
    if _WORM_MODEL is not None or _WORM_MODEL_FAILED:
        return _WORM_MODEL
    try:
        _WORM_MODEL = train_worm_risk_model(n_estimators=200)[0]
    except Exception:
        _WORM_MODEL_FAILED = True
        _WORM_MODEL = None
    return _WORM_MODEL


# ─── Auth Endpoints ───────────────────────────────────────────────────────────

@app.post("/api/auth/register", response_model=AuthResponse)
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    user = register_user(db, req.arrakis_id, req.display_name, req.pin)
    token = create_access_token(user.arrakis_id)
    return AuthResponse(arrakis_id=user.arrakis_id, display_name=user.display_name, token=token)


@app.post("/api/auth/login", response_model=AuthResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = authenticate_user(db, req.arrakis_id, req.pin)
    token = create_access_token(user.arrakis_id)
    return AuthResponse(arrakis_id=user.arrakis_id, display_name=user.display_name, token=token)


# ─── Grid Risk (M1 simulator) ────────────────────────────────────────────────

@app.get("/api/grid/risk", response_model=GridRiskResponse)
def grid_risk(
    harvest_intensity: float = Query(0.6, ge=0.0, le=1.0),
    preset: str = Query("normal"),
):
    try:
        grid = generate_grid(preset, seed=742, grid_size=20,
                             harvest_intensity=harvest_intensity)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    cells = [CellRisk(**c) for c in grid.cells()]
    return GridRiskResponse(grid_size=grid.grid_size, preset=grid.preset, cells=cells)


# ─── Route Planning (M3 routing on M1 grid, M2 risk model) ──────────────────

@app.post("/api/route/plan", response_model=RoutePlanResponse)
def route_plan(req: RoutePlanRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        grid = generate_grid("normal", seed=742, grid_size=20,
                             harvest_intensity=req.harvest_intensity)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    try:
        data = plan_route(
            grid,
            req.plan,
            req.start,
            req.goal,
            harvest_intensity=req.harvest_intensity,
            risk_model=_get_worm_model(),
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RouteNotPossibleError as e:
        raise HTTPException(status_code=409, detail=str(e))

    # Persist route
    route = Route(
        user_id=current_user.id,
        simulation_id=None,
        plan=req.plan,
        start_json=json.dumps(req.start),
        goal_json=json.dumps(req.goal),
        path_json=json.dumps(data["path"]),
        distance=data["distance"],
        risk_score=data["risk_score"],
        water_cost=data["water_cost"],
        created_at=datetime.utcnow(),
    )
    db.add(route)
    db.commit()
    db.refresh(route)

    return RoutePlanResponse(
        plan=data["plan"],
        path=data["path"],
        distance=data["distance"],
        risk_score=data["risk_score"],
        water_cost=data["water_cost"],
    )


# ─── Water Forecast (M2 water-runway model) ──────────────────────────────────

@app.get("/api/water/forecast", response_model=WaterForecastResponse)
def water_forecast(
    cistern_liters: float = Query(1200.0, ge=0.0),
    burn_rate: float = Query(180.0, ge=0.0),
):
    try:
        data = forecast_water_runway(cistern_liters, burn_rate)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return WaterForecastResponse(**data)


# ─── Harvest Simulation (M1 grid -> simulated trade-off metrics) ────────────

@app.post("/api/simulate/harvest", response_model=HarvestSimulateResponse)
def simulate_harvest(req: HarvestSimulateRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        grid = generate_grid(req.preset, seed=742, grid_size=20,
                             harvest_intensity=req.harvest_intensity)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Simulated metrics assembled from engine output (synthetic data —
    # ARCHITECTURE.md honesty rule; labelled as such in UI/docs).
    spice_gain = float(grid.spice_density.mean()) * 1000.0
    intensity_factor = 0.5 + 0.5 * req.harvest_intensity
    override_bonus = 1.15 if req.override else 1.0
    expected_spice = round(spice_gain * intensity_factor * override_bonus, 1)
    worm_risk_peak = round(float(grid.worm_risk.max()), 3)
    water_delta = round(-float(grid.burn_rate()), 1)  # cistern drawdown, L/day

    # Persist simulation
    sim = Simulation(
        user_id=current_user.id,
        preset=req.preset,
        plan=req.plan,
        harvest_intensity=req.harvest_intensity,
        override_used=req.override,
        expected_spice=expected_spice,
        worm_risk_peak=worm_risk_peak,
        water_delta=water_delta,
        created_at=datetime.utcnow(),
    )
    db.add(sim)
    db.commit()
    db.refresh(sim)

    return HarvestSimulateResponse(
        run_id=sim.id,
        expected_spice=expected_spice,
        worm_risk_peak=worm_risk_peak,
        water_delta=water_delta,
    )


# ─── Delivery Verification (M3 checks) ───────────────────────────────────────

@app.post("/api/deliveries/verify", response_model=DeliveryVerifyResponse)
def verify_delivery(req: DeliveryVerifyRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        result = check_delivery(
            db=db,
            manifest_id=req.manifest_id,
            crew_id=req.crew_id,
            spice_mined=req.spice_mined,
            spice_received=req.spice_received,
            route_ok=req.route_ok,
            current_user=current_user,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return DeliveryVerifyResponse(**result)


@app.get("/api/deliveries", response_model=List[DeliveryResponse])
def list_deliveries(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    deliveries = db.query(Delivery).filter(Delivery.user_id == current_user.id).all()
    result = []
    for d in deliveries:
        reasons = json.loads(d.reasons_json) if d.reasons_json else []
        result.append(DeliveryResponse(
            manifest_id=d.manifest_id,
            status=d.status,
            discrepancy_pct=d.discrepancy_pct,
            reasons=reasons,
            id=d.id,
            crew_id=d.crew_id,
            spice_mined=d.spice_mined,
            spice_received=d.spice_received,
            route_ok=d.route_ok,
            created_at=d.created_at,
        ))
    return result


# ─── Health Check ─────────────────────────────────────────────────────────────

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "arrakis-vanguard", "timestamp": datetime.utcnow().isoformat()}


# ─── Startup ──────────────────────────────────────────────────────────────────

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    print("Arrakis Vanguard API started. Tables ensured.")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
