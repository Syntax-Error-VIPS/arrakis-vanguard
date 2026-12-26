from datetime import datetime
from typing import List, Optional, Any

# Re-export database models and session for convenience
from backend.database import (
    Base,
    SessionLocal,
    engine,
    get_db,
    User,
    Session,
    Simulation,
    Route,
    Delivery,
)

# Table registry for external use
TABLES = {
    "users": User,
    "sessions": Session,
    "simulations": Simulation,
    "routes": Route,
    "deliveries": Delivery,
}

def get_user_by_arrakis_id(db, arrakis_id: str) -> Optional[User]:
    """Get a user by their Arrakis ID."""
    return db.query(User).filter(User.arrakis_id == arrakis_id).first()

def get_user_by_id(db, user_id: str) -> Optional[User]:
    """Get a user by their internal ID."""
    return db.query(User).filter(User.id == user_id).first()

__all__ = [
    "Base",
    "SessionLocal",
    "engine",
    "User",
    "Session",
    "Simulation",
    "Route",
    "Delivery",
    "TABLES",
    "get_db",
    "get_user_by_arrakis_id",
    "get_user_by_id",
]