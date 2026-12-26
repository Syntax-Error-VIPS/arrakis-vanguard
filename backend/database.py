from sqlalchemy import create_engine, Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship, sessionmaker
from datetime import datetime

# Import settings
from .config import settings

# Create database engine
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {},
    future=True
)

# Session factory
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)

# Base model
Base = declarative_base()

def get_db():
    """FastAPI dependency yielding a DB session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Users table
class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)  # UUID/String PK
    arrakis_id = Column(String, unique=True, index=True, nullable=False)  # Unique Arrakis ID
    display_name = Column(String, nullable=True)
    pin_hash = Column(String, nullable=False)  # Hashed PIN/passcode
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

# Sessions table (optional)
class Session(Base):
    __tablename__ = "sessions"

    id = Column(String, primary_key=True, index=True)  # UUID/String PK
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)  # FK -> users.id
    token_hash = Column(String, nullable=False, index=True)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

# Simulations table
class Simulation(Base):
    __tablename__ = "simulations"

    id = Column(Integer, primary_key=True)  # Integer/UUID PK
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)  # FK -> users.id
    preset = Column(String, nullable=False)  # normal | worm_surge | sabotage
    plan = Column(String, nullable=False)  # greedy | balanced | safe
    harvest_intensity = Column(Float, nullable=False)  # 0.0 to 1.0
    override_used = Column(Boolean, default=False, nullable=False)
    expected_spice = Column(Float, nullable=True)
    worm_risk_peak = Column(Float, nullable=True)
    water_delta = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

# Routes table
class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True)  # Integer/UUID PK
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)  # FK -> users.id
    simulation_id = Column(Integer, ForeignKey("simulations.id", ondelete="SET NULL"), nullable=True)  # FK -> simulations.id
    plan = Column(String, nullable=False)  # greedy | balanced | safe
    start_json = Column(Text, nullable=False)  # [x, y]
    goal_json = Column(Text, nullable=False)  # [x, y]
    path_json = Column(Text, nullable=False)  # [[x, y], ...]
    distance = Column(Float, nullable=False)
    risk_score = Column(Float, nullable=True)
    water_cost = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

# Deliveries table
class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True)  # Integer/UUID PK
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)  # FK -> users.id
    manifest_id = Column(String, nullable=False, index=True)  # indexed
    crew_id = Column(String, nullable=False)
    spice_mined = Column(Float, nullable=False)
    spice_received = Column(Float, nullable=False)
    discrepancy_pct = Column(Float, nullable=False)
    route_ok = Column(Boolean, nullable=False)
    status = Column(String, nullable=False)  # verified | flagged | quarantined
    reasons_json = Column(Text, nullable=True)  # JSONB/Text: list of rule codes
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

# Create tables
Base.metadata.create_all(bind=engine)
