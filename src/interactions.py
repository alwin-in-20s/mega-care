from sqlalchemy import text
from src.database import engine

def add(user_id: int, product_id: str, type_: str = "like") -> None:
    with engine.begin() as conn:
        conn.execute(text(
            "INSERT INTO interactions (user_id, product_id, type) "
            "VALUES (:u, :p, :t) ON CONFLICT DO NOTHING"),
            {"u": user_id, "p": product_id, "t": type_})

def remove(user_id: int, product_id: str, type_: str = "like") -> None:
    with engine.begin() as conn:
        conn.execute(text(
            "DELETE FROM interactions WHERE user_id=:u AND product_id=:p AND type=:t"),
            {"u": user_id, "p": product_id, "t": type_})

def liked_ids(user_id: int) -> list[str]:
    """Positive signals only: likes and purchases (views are excluded)."""
    with engine.connect() as conn:
        rows = conn.execute(text(
            "SELECT DISTINCT product_id FROM interactions "
            "WHERE user_id=:u AND type IN ('like','purchase')"), {"u": user_id})
        return [r[0] for r in rows]

def _set(uid, pid, typ, value=None):
    """Replace any existing row of this type, so a user has at most one."""
    with engine.begin() as c:
        c.execute(text("DELETE FROM interactions WHERE user_id=:u AND product_id=:p AND type=:t"),
                  {"u": uid, "p": pid, "t": typ})
        c.execute(text("INSERT INTO interactions (user_id, product_id, type, value) VALUES (:u,:p,:t,:v)"),
                  {"u": uid, "p": pid, "t": typ, "v": value})


def _clear(uid, pid, typ):
    with engine.begin() as c:
        c.execute(text("DELETE FROM interactions WHERE user_id=:u AND product_id=:p AND type=:t"),
                  {"u": uid, "p": pid, "t": typ})


def _ids(uid, typ):
    with engine.connect() as c:
        rows = c.execute(text("SELECT product_id FROM interactions WHERE user_id=:u AND type=:t"),
                         {"u": uid, "t": typ})
        return [r[0] for r in rows]


# likes: explicit type filter, so purchases and ratings are never mistaken for likes
def liked_product_ids(uid): return _ids(uid, "like")
def unlike(uid, pid): _clear(uid, pid, "like")

# purchases
def purchase(uid, pid): _set(uid, pid, "purchase")
def unpurchase(uid, pid): _clear(uid, pid, "purchase")
def purchased_ids(uid): return _ids(uid, "purchase")

# ratings (1-5)
def rate(uid, pid, value):
    value = int(value)
    if value < 1 or value > 5:
        raise ValueError("Rating must be between 1 and 5")
    _set(uid, pid, "rating", value)

def unrate(uid, pid): _clear(uid, pid, "rating")

def user_rating(uid, pid):
    with engine.connect() as c:
        row = c.execute(text("SELECT value FROM interactions WHERE user_id=:u AND product_id=:p AND type='rating'"),
                        {"u": uid, "p": pid}).first()
    return int(row[0]) if row and row[0] is not None else None