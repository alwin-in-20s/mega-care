import re
import bcrypt
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from src.database import engine

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
USERNAME_RE = re.compile(r"^[A-Za-z0-9_.]{3,20}$")


def register(username: str, email: str, password: str) -> int:
    username, email = username.strip().lower(), email.strip().lower()
    if not USERNAME_RE.match(username):
        raise ValueError("Username: 3-20 letters, numbers, _ or .")
    if len(email) > 100 or not EMAIL_RE.match(email):
        raise ValueError("Enter a valid email address")
    if not (8 <= len(password) <= 64) or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise ValueError("Password: 8-64 characters with at least one letter and one number")
    with engine.connect() as conn:
        if conn.execute(text("SELECT 1 FROM users WHERE username=:u"), {"u": username}).first():
            raise ValueError("Username already taken")
        if conn.execute(text("SELECT 1 FROM users WHERE LOWER(email)=:e"), {"e": email}).first():
            raise ValueError("Email already registered")
    pw_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    try:
        with engine.begin() as conn:
            return conn.execute(
                text("INSERT INTO users (username, email, password_hash) VALUES (:u, :e, :h) RETURNING user_id"),
                {"u": username, "e": email, "h": pw_hash}).scalar()
    except IntegrityError:
        raise ValueError("Username or email already in use")


def login(identifier: str, password: str):
    """identifier = username or email. Returns (user_id, username) or None."""
    ident = identifier.strip().lower()
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT user_id, username, password_hash FROM users WHERE username = :i OR LOWER(email) = :i"),
            {"i": ident}).first()
    if row and bcrypt.checkpw(password.encode(), row.password_hash.encode()):
        return row.user_id, row.username
    return None