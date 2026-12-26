from pydantic import BaseModel, Field
from typing import List, Optional, Any
from datetime import datetime

# --- Auth Schemas ---

class RegisterRequest(BaseModel):
    arrakis_id: str = Field(..., description="Unique case-insensitive Arrakis ID, e.g. SIETCH-742")
    display_name: Optional[str] = Field(None, description="Display name for the user/crew")
    pin: str = Field(..., description="PIN or passcode")

class LoginRequest(BaseModel):
    arrakis_id: str = Field(..., description="Arrakis ID")
    pin: str = Field(..., description="PIN or passcode")

class AuthResponse(BaseModel):
    arrakis_id: str
    display_name: str
    token: str

# --- Grid Risk Service Schemas ---

class CellRisk(BaseModel):
    x: int
    y: int
    worm_risk: float
    spice_density: float

class GridRiskResponse(BaseModel):
    grid_size: int = 20
    preset: str = "normal"
    cells: List[CellRisk]

# --- Route Planning Service Schemas ---

class RoutePlanRequest(BaseModel):
    plan: str = Field("balanced", description="greedy | balanced | safe")
    start: List[int] = Field([0, 0], description="[x, y]")
    goal: List[int] = Field([19, 19], description="[x, y]")
    harvest_intensity: float = Field(0.6, ge=0.0, le=1.0)

class RoutePlanResponse(BaseModel):
    plan: str
    path: List[List[int]]
    distance: float
    risk_score: float
    water_cost: float

# --- Water Forecast Service Schemas ---

class WaterForecastResponse(BaseModel):
    cistern_liters: float
    burn_rate: float
    days_left: float
    status: str  # ok | warning | critical

# --- Simulation Service Schemas ---

class HarvestSimulateRequest(BaseModel):
    arrakis_id: Optional[str] = None
    harvest_intensity: float = Field(0.6, ge=0.0, le=1.0)
    plan: str = Field("greedy", description="greedy | balanced | safe")
    preset: str = Field("worm_surge", description="normal | worm_surge | sabotage")
    override: bool = False

class HarvestSimulateResponse(BaseModel):
    run_id: int
    expected_spice: float
    worm_risk_peak: float
    water_delta: float

# --- Delivery Verification Service Schemas ---

class DeliveryVerifyRequest(BaseModel):
    manifest_id: str
    crew_id: str
    spice_mined: float
    spice_received: float
    route_ok: bool

class DeliveryVerifyResponse(BaseModel):
    manifest_id: str
    status: str  # verified | flagged | quarantined
    discrepancy_pct: float
    reasons: List[str]

class DeliveryResponse(DeliveryVerifyResponse):
    id: int
    crew_id: str
    spice_mined: float
    spice_received: float
    route_ok: bool
    created_at: datetime
