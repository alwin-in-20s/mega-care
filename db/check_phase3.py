import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text
from src import auth, interactions
from src.database import engine
from src.popularity import load_products

with engine.begin() as conn:
    conn.execute(text("DELETE FROM users WHERE username='testuser'"))

uid = auth.register("testuser", "secret123")
assert auth.login("testuser", "secret123") == uid
assert auth.login("testuser", "wrong") is None

df = load_products()
pid = df.iloc[0]["product_id"]
interactions.add(uid, pid)
interactions.add(uid, pid)                 # duplicate, silently ignored
assert interactions.liked_ids(uid) == [pid]
interactions.remove(uid, pid)
assert interactions.liked_ids(uid) == []

with engine.begin() as conn:               # clean up test user
    conn.execute(text("DELETE FROM users WHERE username='testuser'"))
print("Phase 3 OK")