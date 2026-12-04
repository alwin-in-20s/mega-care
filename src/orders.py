"""Simulated cart and checkout. Checkout records a 'purchase' interaction per product."""
from sqlalchemy import text
from src.database import engine


def cart_get(uid):
    with engine.connect() as c:
        rows = c.execute(text("""
            SELECT c.product_id, c.quantity, p.price_usd
            FROM cart_items c JOIN products p ON p.product_id = c.product_id
            WHERE c.user_id = :u ORDER BY c.added_at
        """), {"u": uid}).mappings().all()
    return [{"product_id": r["product_id"], "quantity": int(r["quantity"]),
             "price_usd": float(r["price_usd"]) if r["price_usd"] is not None else None} for r in rows]


def _check_buyable(c, pid):
    row = c.execute(text("SELECT price_usd, is_out_of_stock FROM products WHERE product_id=:p"),
                    {"p": pid}).first()
    if row is None:
        raise ValueError("Unknown product")
    if row[1]:
        raise ValueError("This product is out of stock")
    if row[0] is None:
        raise ValueError("This product has no price")


def cart_add(uid, pid, qty=1):
    """Adds to the quantity already in the cart (max 20)."""
    with engine.begin() as c:
        _check_buyable(c, pid)
        c.execute(text("""
            INSERT INTO cart_items (user_id, product_id, quantity) VALUES (:u, :p, :q)
            ON CONFLICT (user_id, product_id)
            DO UPDATE SET quantity = LEAST(20, cart_items.quantity + :q)
        """), {"u": uid, "p": pid, "q": qty})


def cart_set(uid, pid, qty):
    """Set exact quantity; 0 removes the item."""
    with engine.begin() as c:
        if qty <= 0:
            c.execute(text("DELETE FROM cart_items WHERE user_id=:u AND product_id=:p"), {"u": uid, "p": pid})
            return
        _check_buyable(c, pid)
        c.execute(text("""
            INSERT INTO cart_items (user_id, product_id, quantity) VALUES (:u, :p, :q)
            ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = :q
        """), {"u": uid, "p": pid, "q": min(qty, 20)})


def cart_remove(uid, pid):
    cart_set(uid, pid, 0)


def checkout(uid):
    """One transaction: create order, record purchases, empty the cart."""
    with engine.begin() as c:
        items = c.execute(text("""
            SELECT ci.product_id, ci.quantity, p.price_usd, p.is_out_of_stock
            FROM cart_items ci JOIN products p ON p.product_id = ci.product_id
            WHERE ci.user_id = :u
        """), {"u": uid}).mappings().all()
        if not items:
            raise ValueError("Your cart is empty")
        bad = [i["product_id"] for i in items if i["is_out_of_stock"] or i["price_usd"] is None]
        if bad:
            raise ValueError(f"Some items can't be bought right now: {', '.join(bad)}. Remove them and try again.")

        total = round(sum(float(i["price_usd"]) * i["quantity"] for i in items), 2)
        order_id = c.execute(text(
            "INSERT INTO orders (user_id, total_usd) VALUES (:u, :t) RETURNING order_id"),
            {"u": uid, "t": total}).scalar()
        c.execute(text("""
            INSERT INTO order_items (order_id, product_id, quantity, price_usd)
            VALUES (:o, :p, :q, :pr)
        """), [{"o": order_id, "p": i["product_id"], "q": i["quantity"], "pr": float(i["price_usd"])} for i in items])

        pids = [{"u": uid, "p": i["product_id"]} for i in items]
        c.execute(text("DELETE FROM interactions WHERE user_id=:u AND product_id=:p AND type='purchase'"), pids)
        c.execute(text("INSERT INTO interactions (user_id, product_id, type) VALUES (:u, :p, 'purchase')"), pids)
        c.execute(text("DELETE FROM cart_items WHERE user_id=:u"), {"u": uid})
    return {"order_id": order_id, "total_usd": total, "item_count": sum(i["quantity"] for i in items)}


def orders_list(uid):
    with engine.connect() as c:
        orders = c.execute(text(
            "SELECT order_id, total_usd, created_at FROM orders WHERE user_id=:u ORDER BY created_at DESC"),
            {"u": uid}).mappings().all()
        out = []
        for o in orders:
            items = c.execute(text("""
                SELECT oi.product_id, oi.quantity, oi.price_usd, p.name, p.brand
                FROM order_items oi JOIN products p ON p.product_id = oi.product_id
                WHERE oi.order_id = :o
            """), {"o": o["order_id"]}).mappings().all()
            out.append({"order_id": o["order_id"], "total_usd": float(o["total_usd"]),
                        "created_at": o["created_at"].isoformat(),
                        "items": [{"product_id": i["product_id"], "name": i["name"], "brand": i["brand"],
                                   "quantity": int(i["quantity"]), "price_usd": float(i["price_usd"])} for i in items]})
    return out