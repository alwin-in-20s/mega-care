import bcrypt
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from src.database import engine

def register(username: str, password: str) -> int:
    username = username.strip().lower()
    if len(username) < 3 or len(password) < 6:
        raise ValueError("Username min 3 chars, password min 6 chars")
    pw_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    try:
        with engine.begin() as conn:
            return conn.execute(
                text("INSERT INTO users (username, password_hash) VALUES (:u, :h) RETURNING user_id"),
                {"u": username, "h": pw_hash}).scalar()
    except IntegrityError:
        raise ValueError("Username already taken")

def login(username: str, password: str) -> int | None:
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT user_id, password_hash FROM users WHERE username = :u"),
            {"u": username.strip().lower()}).first()
    if row and bcrypt.checkpw(password.encode(), row.password_hash.encode()):
        return row.user_id
    return None