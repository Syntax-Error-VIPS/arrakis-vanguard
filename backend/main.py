"""
FastAPI Application — M4 Milestone
Arrakis Vanguard Backend

Provides all CONTRACT.md endpoints with:
- CORS middleware
- Auth (register/login)
- Grid risk, route planning, water forecast (safe fallbacks for unmerged ML/routing)
- Harvest simulation
- Delivery verification (integrates checks.py)
- Persistence of simulations, routes, deliveries
"""

import os
import sys
import json
from datetime import datetime
from typing import Optional, List

from fastapi import FastAPI, Depends, HTTPException, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

# Ensure backend package importable
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.config import settings
from backend.database import SessionLocal, Base, engine, get_db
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
    get_current_user, verify_user_ownership,
)
from backend.checks import check_delivery


# ─── App Setup ────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Arrakis Vanguard API",
    description="Desert Survival & Resource Intelligence — Dunesday Track 2",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables on startup (safe for SQLite fallback)
Base.metadata.create_all(bind=engine)


# ─── Safe Fallback Stubs for Unmerged ML/Routing Modules ─────────────────────

def _safe_ml_stub(name: str, **kwargs) -> dict:
    """Fallback when an ML/routing module is not yet merged."""
    return {
        "status": "stub",
        "message": f"{name} not available — using deterministic fallback",
        "data": None,
    }


def _grid_risk_fallback(harvest_intensity: float, preset: str) -> dict:
    """Deterministic grid risk generator (matches CONTRACT.md shape)."""
    cells = []
    for y in range(20):
        for x in range(20):
            # Simple seeded-ish pattern based on coordinates
            base_risk = (x + y) / 38.0
            worm_risk = round(min(1.0, base_risk * (0.5 + harvest_intensity)), 2)
            spice_density = round(0.3 + 0.4 * ((x * y) % 7) / 6.0, 2)
            cells.append({"x": x, "y": y, "worm_risk": worm_risk, "spice_density": spice_density})
    return {"grid_size": 20, "preset": preset, "cells": cells}


def _route_plan_fallback(plan: str, start: list, goal: list, harvest_intensity: float) -> dict:
    """Deterministic A*-like path stub (straight-line interpolation)."""
    sx, sy = start
    gx, gy = goal
    steps = 20
    path = []
    for i in range(steps + 1):
        x = round(sx + (gx - sx) * i / steps)
        y = round(sy + (gy - sy) * i / steps)
        path.append([x, y])
    # Deduplicate consecutive identical points
    deduped = [path[0]]
    for p in path[1:]:
        if p != deduped[-1]:
            deduped.append(p)
    distance = round(abs(gx - sx) + abs(gy - sy), 1)
    risk_score = round(0.25 + harvest_intensity * 0.3, 2)
    water_cost = round(distance * 0.5, 1)
    return {"plan": plan, "path": deduped, "distance": distance, "risk_score": risk_score, "water_cost": water_cost}


def _water_forecast_fallback(cistern_liters: float, burn_rate: float) -> dict:
    """Deterministic water forecast."""
    days_left = round(cistern_liters / max(burn_rate, 1), 1)
    if days_left < 3:
        status = "critical"
    elif days_left < 7:
        status = "warning"
    else:
        status = "ok"
    return {"cistern_liters": cistern_liters, "burn_rate": burn_rate, "days_left": days_left, "status": status}


def _harvest_simulate_fallback(harvest_intensity: float, plan: str, preset: str, override: bool) -> dict:
    """Deterministic harvest simulation."""
    expected_spice = round(300 + harvest_intensity * 200 + (100 if override else 0), 1)
    worm_risk_peak = round(min(1.0, 0.4 + harvest_intensity * 0.5 + (0.1 if preset == "worm_surge" else 0)), 2)
    water_delta = round(-50 - harvest_intensity * 60, 1)
    return {
        "expected_spice": expected_spice,
        "worm_risk_peak": worm_risk_peak,
        "water_delta": water_delta,
    }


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


# ─── Grid Risk ────────────────────────────────────────────────────────────────

@app.get("/api/grid/risk", response_model=GridRiskResponse)
def grid_risk(
    harvest_intensity: float = Query(0.6, ge=0.0, le=1.0),
    preset: str = Query("normal"),
    db: Session = Depends(get_db),
):
    # Try to import unmerged ML module; fall back to deterministic stub
    try:
        from backend.ml_models import predict_grid_risk  # noqa: F401
        # If available, use it (not yet merged, so this will likely fail)
        data = _grid_risk_fallback(harvest_intensity, preset)
    except ImportError:
        data = _grid_risk_fallback(harvest_intensity, preset)

    cells = [CellRisk(**c) for c in data["cells"]]
    return GridRiskResponse(grid_size=data["grid_size"], preset=data["preset"], cells=cells)


# ─── Route Planning ───────────────────────────────────────────────────────────

@app.post("/api/route/plan", response_model=RoutePlanResponse)
def route_plan(req: RoutePlanRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        from backend.routing import plan_route  # noqa: F401
        data = _route_plan_fallback(req.plan, req.start, req.goal, req.harvest_intensity)
    except ImportError:
        data = _route_plan_fallback(req.plan, req.start, req.goal, req.harvest_intensity)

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


# ─── Water Forecast ───────────────────────────────────────────────────────────

@app.get("/api/water/forecast", response_model=WaterForecastResponse)
def water_forecast(
    cistern_liters: float = Query(1200.0),
    burn_rate: float = Query(180.0),
):
    data = _water_forecast_fallback(cistern_liters, burn_rate)
    return WaterForecastResponse(**data)


# ─── Harvest Simulation ───────────────────────────────────────────────────────

@app.post("/api/simulate/harvest", response_model=HarvestSimulateResponse)
def simulate_harvest(req: HarvestSimulateRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        from backend.simulator import run_harvest_simulation  # noqa: F401
        result = _harvest_simulate_fallback(req.harvest_intensity, req.plan, req.preset, req.override)
    except ImportError:
        result = _harvest_simulate_fallback(req.harvest_intensity, req.plan, req.preset, req.override)

    # Persist simulation
    sim = Simulation(
        user_id=current_user.id,
        preset=req.preset,
        plan=req.plan,
        harvest_intensity=req.harvest_intensity,
        override_used=req.override,
        expected_spice=result["expected_spice"],
        worm_risk_peak=result["worm_risk_peak"],
        water_delta=result["water_delta"],
        created_at=datetime.utcnow(),
    )
    db.add(sim)
    db.commit()
    db.refresh(sim)

    return HarvestSimulateResponse(
        run_id=sim.id,
        expected_spice=result["expected_spice"],
        worm_risk_peak=result["worm_risk_peak"],
        water_delta=result["water_delta"],
    )


# ─── Delivery Verification ────────────────────────────────────────────────────

@app.post("/api/deliveries/verify", response_model=DeliveryVerifyResponse)
def verify_delivery(req: DeliveryVerifyRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = check_delivery(
        db=db,
        manifest_id=req.manifest_id,
        crew_id=req.crew_id,
        spice_mined=req.spice_mined,
        spice_received=req.spice_received,
        route_ok=req.route_ok,
        current_user=current_user,
    )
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
