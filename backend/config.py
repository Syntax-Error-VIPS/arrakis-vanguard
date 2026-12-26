import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class Settings:
    # Database configuration
    DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./arrakis.db")

    # Application settings
    ARAKIS_ID_DEFAULT = os.getenv("ARAKIS_ID_DEFAULT", "SIETCH-742")
    SECRET_KEY = os.getenv("SECRET_KEY", "change-this-to-a-secure-random-value")
    DEBUG = os.getenv("DEBUG", "True").lower() == "true"

    # Optional Supabase settings
    VITE_SUPABASE_URL = os.getenv("VITE_SUPABASE_URL", "")
    VITE_SUPABASE_ANON_KEY = os.getenv("VITE_SUPABASE_ANON_KEY", "")

# Export settings for easy access
settings = Settings()