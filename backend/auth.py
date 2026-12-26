import uuid
import hashlib
from datetime import datetime, timedelta
from typing import Optional
from fastapi import Header, HTTPException, Depends, status
from sqlalchemy.orm import Session
from jose import jwt, JWTError

from backend.config import settings
from backend.database import get_db
from backend.models_db import User, Session as UserSession

# Constants
ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 24

def normalize_arrakis_id(arrakis_id: str) -> str:
    """Normalize Arrakis ID to uppercase and stripped."""
    return arrakis_id.strip().upper() if arrakis_id else ""

def hash_pin(pin: str) -> str:
    """Simple sha256 + secret salt PIN hashing for high portability."""
    salted = f"{pin}:{settings.SECRET_KEY}"
    return hashlib.sha256(salted.encode('utf-8')).hexdigest()

def verify_pin(pin: str, hashed_pin: str) -> bool:
    """Verify if raw PIN matches stored hash."""
    return hash_pin(pin) == hashed_pin

def create_access_token(arrakis_id: str, expires_delta: Optional[timedelta] = None) -> str:
    """Create JWT token containing arrakis_id as subject."""
    norm_id = normalize_arrakis_id(arrakis_id)
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)

    to_encode = {
        "sub": norm_id,
        "exp": expire,
        "iat": datetime.utcnow()
    }
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[str]:
    """Decode JWT token and return arrakis_id subject if valid."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        arrakis_id: str = payload.get("sub")
        return arrakis_id
    except JWTError:
        return None

def register_user(db: Session, arrakis_id: str, display_name: Optional[str], pin: str) -> User:
    """Register a new user with normalized Arrakis ID."""
    norm_id = normalize_arrakis_id(arrakis_id)
    if not norm_id:
        raise HTTPException(status_code=400, detail="Arrakis ID cannot be empty.")

    # Check if exists
    existing = db.query(User).filter(User.arrakis_id == norm_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Arrakis ID already registered.")

    user_id = str(uuid.uuid4())
    hashed = hash_pin(pin)
    disp = display_name if display_name else norm_id

    user = User(
        id=user_id,
        arrakis_id=norm_id,
        display_name=disp,
        pin_hash=hashed
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

def authenticate_user(db: Session, arrakis_id: str, pin: str) -> User:
    """Authenticate user with Arrakis ID and PIN."""
    norm_id = normalize_arrakis_id(arrakis_id)
    user = db.query(User).filter(User.arrakis_id == norm_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid Arrakis ID or PIN.")
    if not verify_pin(pin, user.pin_hash):
        raise HTTPException(status_code=401, detail="Invalid Arrakis ID or PIN.")
    return user

def get_or_create_demo_user(db: Session, arrakis_id: str = "SIETCH-742") -> User:
    """Get or create default demo user for unauthenticated fallback/seed endpoints."""
    norm_id = normalize_arrakis_id(arrakis_id)
    user = db.query(User).filter(User.arrakis_id == norm_id).first()
    if not user:
        user_id = str(uuid.uuid4())
        user = User(
            id=user_id,
            arrakis_id=norm_id,
            display_name="Crew 1",
            pin_hash=hash_pin("1234")
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user

# FastAPI Dependency for Auth Header X-Arrakis-Id
def get_current_user(
    x_arrakis_id: Optional[str] = Header(None, alias="X-Arrakis-Id"),
    authorization: Optional[str] = Header(None, alias="Authorization"),
    db: Session = Depends(get_db)
) -> User:
    """
    Extract user based on X-Arrakis-Id header or Authorization token header.
    Fall back to demo user SIETCH-742 if unprovided for convenience during demo.
    """
    target_id = None
    if x_arrakis_id:
        target_id = normalize_arrakis_id(x_arrakis_id)
    elif authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        decoded = decode_access_token(token)
        if decoded:
            target_id = decoded

    if not target_id:
        # Fallback to default demo user SIETCH-742
        return get_or_create_demo_user(db, settings.ARAKIS_ID_DEFAULT)

    user = db.query(User).filter(User.arrakis_id == target_id).first()
    if not user:
        # Auto-create user if X-Arrakis-Id was supplied but doesn't exist yet for smooth UI demo
        user = register_user(db, target_id, f"Crew {target_id}", "1234")

    return user

def verify_user_ownership(resource_user_id: str, current_user: User) -> bool:
    """Check user-scoped resource ownership."""
    if resource_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You do not own this resource."
        )
    return True
