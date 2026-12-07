import os
from pathlib import Path
from urllib.parse import urlparse, unquote, parse_qs

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")

if DATABASE_URL:
    # Render may give "postgres://", normalise to "postgresql://"
    if DATABASE_URL.startswith("postgres://"):
        DATABASE_URL = "postgresql://" + DATABASE_URL[len("postgres://"):]
    _u = urlparse(DATABASE_URL)
    DB_USER = unquote(_u.username or "")
    DB_PASSWORD = unquote(_u.password or "")
    DB_HOST = _u.hostname or "localhost"
    DB_PORT = _u.port or 5432
    DB_NAME = (_u.path or "").lstrip("/")
    DB_SSLMODE = parse_qs(_u.query).get("sslmode", [os.getenv("DB_SSLMODE", "")])[0]
else:
    # Fallback: old separate variables (local dev)
    DB_USER = os.getenv("DB_USER")
    DB_PASSWORD = os.getenv("DB_PASSWORD")
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", 5432))
    DB_NAME = os.getenv("DB_NAME")
    DB_SSLMODE = os.getenv("DB_SSLMODE", "")

    DATABASE_URL = (
        f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
        if DB_USER and DB_NAME else None
    )

# Render's external host needs SSL; the internal host and localhost don't.
if not DB_SSLMODE and DB_HOST.endswith(".render.com"):
    DB_SSLMODE = "require"

CLEAN_CSV = ROOT / "data" / "processed" / "products_clean.csv"
MODELS_DIR = ROOT / "models"