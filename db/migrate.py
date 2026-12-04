import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text
from src.database import engine

MIGRATIONS = Path(__file__).parent / "migrations"

def run():
    with engine.begin() as conn:
        conn.execute(text(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            "filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())"))
        done = {r[0] for r in conn.execute(text("SELECT filename FROM schema_migrations"))}
        for f in sorted(MIGRATIONS.glob("*.sql")):
            if f.name in done:
                continue
            conn.execute(text(f.read_text(encoding="utf-8")))
            conn.execute(text("INSERT INTO schema_migrations(filename) VALUES (:f)"), {"f": f.name})
            print("applied", f.name)

if __name__ == "__main__":
    run()