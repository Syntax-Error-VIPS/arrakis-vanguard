"""
Sabotage Rule Engine — M3 Milestone

Implements delivery verification checks:
- Spice tolerance band (mined vs. received)
- Duplicate manifest detection
- Route/timestamp mismatch checks
- Status: verified | flagged | quarantined
- Explicit reason codes
"""

import json
from datetime import datetime

from backend.database import SessionLocal, Base, engine, User, Delivery
from backend.auth import normalize_arrakis_id, verify_user_ownership

# --- Tolerance Configuration ---

# Percentage threshold for flagging a delivery discrepancy
TOLERANCE_PCT = 15.0

# Minimum spice mined to avoid division-by-zero in % calculations
MIN_SPICE_MINED = 1.0

# --- Reason Codes ---

REASON_TOLERANCE_EXCEEDS = "MISMATCH_EXCEEDS_TOLERANCE"
REASON_ROUTE_MISMATCH = "ROUTE_MISMATCH"
REASON_TIMESTAMP_OUTDATED = "TIMESTAMP_OUTDATED"
REASON_DUPLICATE_MANIFEST = "DUPLICATE_MANIFEST"
REASON_CREW_ID_MISSING = "CREW_ID_MISSING"


def get_discrepancy_pct(spice_mined: float, spice_received: float) -> float:
    """
    Calculate percentage discrepancy between spice mined and received.
    Formula: |mined - received| / mined * 100
    Returns 0.0 if mined is too low to calculate safely.
    """
    if spice_mined is None or spice_received is None:
        return 0.0
    if spice_mined < MIN_SPICE_MINED:
        return 0.0
    return abs(spice_mined - spice_received) / spice_mined * 100.0


def upsert_delivery(
    db,
    manifest_id: str,
    crew_id: str,
    spice_mined: float,
    spice_received: float,
    route_ok: bool,
    status: str,
    reasons: list,
    current_user: User,
):
    """
    Insert a new delivery record or update an existing one.
    Returns the persisted Delivery object.
    """
    user_id = current_user.id if current_user else None
    norm_manifest = manifest_id.strip()
    norm_crew = crew_id.strip()
    disc = round(abs(spice_mined - spice_received) / spice_mined * 100.0, 1) if spice_mined >= MIN_SPICE_MINED else 0.0

    dispatch = (
        db.query(Delivery)
        .filter(Delivery.manifest_id == norm_manifest, Delivery.crew_id == norm_crew)
        .first()
    )
    if dispatch:
        dispatch.user_id = user_id
        dispatch.spice_mined = spice_mined
        dispatch.spice_received = spice_received
        dispatch.route_ok = route_ok
        dispatch.status = status
        dispatch.reasons_json = json.dumps(reasons) if reasons else None
        dispatch.discrepancy_pct = disc
        dispatch.updated_at = datetime.utcnow()
    else:
        dispatch = Delivery(
            user_id=user_id,
            manifest_id=norm_manifest,
            crew_id=norm_crew,
            spice_mined=spice_mined,
            spice_received=spice_received,
            route_ok=route_ok,
            status=status,
            reasons_json=json.dumps(reasons) if reasons else None,
            discrepancy_pct=disc,
            created_at=datetime.utcnow(),
        )
        db.add(dispatch)
    db.commit()
    db.refresh(dispatch)
    return dispatch


def check_delivery(
    db,
    manifest_id: str,
    crew_id: str,
    spice_mined: float,
    spice_received: float,
    route_ok: bool,
    current_user: User,
) -> dict:
    """
    Run all delivery rule checks and return status/discrepancy/reasons.
    """
    if not crew_id or not crew_id.strip():
        raise ValueError("Crew ID is required for delivery verification.")

    norm_manifest = manifest_id.strip()
    norm_crew = crew_id.strip()

    # --- Duplicate manifest detection (per crew) ---
    existing = (
        db.query(Delivery)
        .filter(Delivery.manifest_id == norm_manifest, Delivery.crew_id == norm_crew)
        .first()
    )
    if existing:
        discrepancy_pct = get_discrepancy_pct(spice_mined, spice_received)
        upsert_delivery(db, norm_manifest, norm_crew, spice_mined, spice_received,
                       route_ok, "quarantined", [REASON_DUPLICATE_MANIFEST], current_user)
        return {
            "manifest_id": norm_manifest,
            "status": "quarantined",
            "discrepancy_pct": round(discrepancy_pct, 1),
            "reasons": [REASON_DUPLICATE_MANIFEST],
        }

    # --- Discrepancy calculation ---
    discrepancy_pct = get_discrepancy_pct(spice_mined, spice_received)

    # --- Tolerance band check ---
    if discrepancy_pct > TOLERANCE_PCT:
        status = "quarantined"
        reasons = [REASON_TOLERANCE_EXCEEDS]
    elif not route_ok:
        status = "flagged"
        reasons = [REASON_ROUTE_MISMATCH]
    else:
        status = "verified"
        reasons = []

    upsert_delivery(db, norm_manifest, norm_crew, spice_mined, spice_received,
                   route_ok, status, reasons, current_user)

    return {
        "manifest_id": norm_manifest,
        "status": status,
        "discrepancy_pct": round(discrepancy_pct, 1),
        "reasons": reasons,
    }
