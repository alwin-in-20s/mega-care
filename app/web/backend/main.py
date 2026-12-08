import os
import random
import re
import sys
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))  # project root, so `from src...` works

import jwt  # PyJWT
import pandas as pd
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import text

from src import auth, config, hybrid, interactions, orders   # config.py should load .env
from src.collaborative_model import CollaborativeModel, load_interactions
from src.content_model import build, recommend_from_likes
from src.database import engine
from src.embeddings import embed_query, load_embeddings
from src.popularity import load_products
from src.search import hybrid_search, search

JWT_SECRET = os.getenv("JWT_SECRET", "")
JWT_HOURS = int(os.getenv("JWT_HOURS", "24"))
INR_PER_USD = float(os.getenv("INR_PER_USD", "88"))   # set the current rate in .env
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
if not JWT_SECRET:
    raise RuntimeError("Set JWT_SECRET in .env (a long random string)")

EXTRA_COLS = ["size", "is_new", "is_limited_edition", "is_out_of_stock",
              "is_sephora_exclusive", "is_online_only"]

# ---------------- catalog (loaded once at startup) ----------------
df, matrix = build(load_products())
_missing = [c for c in EXTRA_COLS if c not in df.columns]
if _missing:
    _extras = pd.read_sql(f"SELECT product_id, {', '.join(_missing)} FROM products", engine)
    df = df.merge(_extras, on="product_id", how="left")
for _c in EXTRA_COLS[1:]:
    df[_c] = df[_c].fillna(False).astype(bool)

# product images (display only; run migration 009 and db/load_images.py first)
if "image_url" not in df.columns:
    _img = pd.read_sql("SELECT product_id, image_url FROM products", engine)
    df = df.merge(_img, on="product_id", how="left")

df_idx = df.set_index("product_id")
NAMES = df_idx["name"]
OUT_OF_STOCK = set(df.loc[df["is_out_of_stock"], "product_id"])
IN_STOCK = set(df["product_id"]) - OUT_OF_STOCK
BY_CATEGORY = {c: set(g["product_id"]) for c, g in df.groupby("subcategory")}

# ---------------- semantic search embeddings (None until built) ----------------
EMB = load_embeddings(df)
if EMB is not None:
    embed_query("warm up")   # loads the model now instead of on the first search

# ---------------- model cache (refit only when interactions change) ----------------
_lock = threading.Lock()
_model, _sig = None, None


def get_model() -> CollaborativeModel:
    global _model, _sig
    with engine.connect() as c:
        sig = tuple(c.execute(text("SELECT COUNT(*), COALESCE(MAX(id), 0) FROM interactions")).one())
    with _lock:
        if _model is None or sig != _sig:
            _model = CollaborativeModel().fit(load_interactions(engine))
            _sig = sig
        return _model


# ---------------- app + auth ----------------
app = FastAPI(title="Skincare Recommender API")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
bearer = HTTPBearer(auto_error=False)


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse("/docs")


def make_token(uid, username):
    exp = datetime.now(timezone.utc) + timedelta(hours=JWT_HOURS)
    return jwt.encode({"sub": str(uid), "username": username, "exp": exp}, JWT_SECRET, algorithm="HS256")


def optional_user(cred: HTTPAuthorizationCredentials = Depends(bearer)):
    if cred is None:
        return None
    try:
        p = jwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])
        return {"uid": int(p["sub"]), "username": p["username"]}
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(401, "Invalid or expired token")


def current_user(user=Depends(optional_user)):
    if user is None:
        raise HTTPException(401, "Login required")
    return user


# ---------------- request models (input constraints) ----------------
EMAIL_RE = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=20, pattern=r"^[A-Za-z0-9_.]+$")
    email: str = Field(min_length=5, max_length=100, pattern=EMAIL_RE)
    password: str = Field(min_length=8, max_length=64)

    @field_validator("password")
    @classmethod
    def password_rules(cls, v):
        if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
            raise ValueError("needs at least one letter and one number")
        return v


class LoginIn(BaseModel):
    identifier: str = Field(min_length=3, max_length=100)   # username or email
    password: str = Field(min_length=1, max_length=64)


class RatingIn(BaseModel):
    value: int = Field(ge=1, le=5)


class CartIn(BaseModel):
    product_id: str = Field(min_length=1, max_length=20)
    quantity: int = Field(1, ge=1, le=20)


class CartQty(BaseModel):
    quantity: int = Field(ge=0, le=20)


class CategoriesIn(BaseModel):
    categories: list[str] = Field(max_length=30)


# ---------------- serialization ----------------
def _py(v):
    if v is None:
        return None
    try:
        if pd.isna(v):
            return None
    except (TypeError, ValueError):
        pass
    return v.item() if hasattr(v, "item") else v


def _exists(pid):
    if pid not in df_idx.index:
        raise HTTPException(404, "Product not found")


def serialize(pids, uid=None, reasons=None, detail=False):
    model = get_model()
    liked = set(interactions.liked_product_ids(uid)) if uid else set()
    out = []
    for pid in pids:
        if pid not in df_idx.index:
            continue
        r = df_idx.loc[pid]
        s = model.stats(pid)
        item = {
            "product_id": pid, "name": _py(r["name"]), "brand": _py(r["brand"]),
            "category": _py(r["category"]), "subcategory": _py(r["subcategory"]),
            "price_usd": _py(r["price_usd"]),
            "price_inr": round(float(r["price_usd"]) * INR_PER_USD) if pd.notna(r["price_usd"]) else None,
            "size": _py(r["size"]),
            "image_url": _py(r["image_url"]),
            "is_new": bool(r["is_new"]), "is_limited_edition": bool(r["is_limited_edition"]),
            "is_sephora_exclusive": bool(r["is_sephora_exclusive"]), "is_online_only": bool(r["is_online_only"]),
            "in_stock": pid not in OUT_OF_STOCK,
            "likes": s["likes"], "purchases": s["purchases"],
            "rating_avg": s["avg"], "rating_count": s["ratings"],
            "liked": pid in liked, "reason": (reasons or {}).get(pid),
        }
        if detail:
            item["highlights"] = _py(r["highlights"])
            item["ingredients"] = _py(r["ingredients"])
        out.append(item)
    return out


def _content_fn(seeds, k):
    return list(recommend_from_likes(seeds, df, matrix, n=k)["product_id"])


def _seeds(uid):
    """Products the user reacted to positively (likes, purchases, ratings 3-5, views)."""
    m = get_model()
    return list(set(interactions.liked_product_ids(uid)) | (m.seen(uid) - m.disliked.get(uid, set())))


def _chosen_categories(uid):
    with engine.connect() as c:
        rows = c.execute(text("SELECT category FROM user_categories WHERE user_id=:u"), {"u": uid}).all()
    return [r[0] for r in rows]


# ---------------- routes: auth ----------------
@app.get("/api/health")
def health():
    return {"ok": True, "products": len(df), "semantic_search": EMB is not None}


@app.post("/api/auth/register")
def register(body: RegisterIn):
    try:
        uid = auth.register(body.username, body.email, body.password)
    except ValueError as e:
        raise HTTPException(400, str(e))
    name = body.username.strip().lower()
    return {"token": make_token(uid, name), "user": {"user_id": uid, "username": name}}


@app.post("/api/auth/login")
def login(body: LoginIn):
    res = auth.login(body.identifier, body.password)
    if res is None:
        raise HTTPException(401, "Invalid username/email or password")
    uid, name = res
    return {"token": make_token(uid, name), "user": {"user_id": uid, "username": name}}


@app.get("/api/me")
def me(user=Depends(current_user)):
    return {"user_id": user["uid"], "username": user["username"]}


# ---------------- routes: categories (onboarding) ----------------
@app.get("/api/categories")
def categories():
    subs = sorted(df.loc[~df["is_out_of_stock"], "subcategory"].dropna().unique())
    return [{"category": s, "subcategories": []} for s in subs]


@app.get("/api/me/categories")
def my_categories(user=Depends(current_user)):
    return _chosen_categories(user["uid"])


@app.put("/api/me/categories")
def set_my_categories(body: CategoriesIn, user=Depends(current_user)):
    cats = [c for c in dict.fromkeys(body.categories) if c in BY_CATEGORY]
    with engine.begin() as c:
        c.execute(text("DELETE FROM user_categories WHERE user_id=:u"), {"u": user["uid"]})
        for cat in cats:
            c.execute(text("INSERT INTO user_categories (user_id, category) VALUES (:u, :c)"),
                      {"u": user["uid"], "c": cat})
    return {"categories": cats}


# ---------------- routes: browsing ----------------
@app.get("/api/recommendations")
def recommendations(limit: int = 12, user=Depends(optional_user)):
    limit = max(1, min(limit, 30))
    model = get_model()

    def random_pick(pool):
        pool = sorted(pool) or sorted(IN_STOCK)
        return random.sample(pool, min(limit, len(pool)))

    if user is None:
        top = [p for p, _ in model.top_products(limit, "engagement", IN_STOCK)]
        if top:
            return {"mode": "community", "items": serialize(top, None, {p: "Popular with our users" for p in top})}
        pick = random_pick(IN_STOCK)
        return {"mode": "browse", "items": serialize(pick)}

    uid = user["uid"]
    liked_list = interactions.liked_product_ids(uid)
    recs = hybrid.recommend(model, uid, liked_list, _content_fn, n=limit, exclude=OUT_OF_STOCK)
    reasons = {}
    for r in recs:
        if r["source"] in ("collaborative", "both"):
            b = NAMES.get(r["because"], "a product you liked")
            reasons[r["product_id"]] = f"Users with similar taste liked this · because of: {b}"
        elif r["source"] == "content":
            reasons[r["product_id"]] = "Similar to products you liked"
        else:
            reasons[r["product_id"]] = "Popular with our users"
    mode = "community" if recs and all(r["source"] == "community" for r in recs) else "personal"

    # no personal signal yet: random products from the categories chosen at onboarding
    if mode == "community" or not recs:
        cats = _chosen_categories(uid)
        pool = IN_STOCK & set().union(*(BY_CATEGORY.get(c, set()) for c in cats)) if cats else set()
        pick = random_pick(pool)
        return {"mode": "onboarding", "items": serialize(pick, uid, {p: "From your chosen categories" for p in pick})}

    return {"mode": mode, "alpha": recs[0]["alpha"] if recs else 0.0,
            "items": serialize([r["product_id"] for r in recs], uid, reasons)}


@app.get("/api/products/top")
def top(sort: str = "engagement", category: str = "All", limit: int = 12, user=Depends(optional_user)):
    if sort not in ("engagement", "rated"):
        raise HTTPException(400, "sort must be 'engagement' or 'rated'")
    allowed = IN_STOCK if category == "All" else IN_STOCK & BY_CATEGORY.get(category, set())
    n = max(1, min(limit, 30))
    m = get_model()
    # prefer products backed by 2+ distinct users, so one heavy user can't fill the list
    ranked = m.top_products(n, sort, allowed, min_users=2) or m.top_products(n, sort, allowed)
    pids = [p for p, _ in ranked]
    return serialize(pids, user["uid"] if user else None)


@app.get("/api/products/search")
def product_search(q: str = "", category: str = "All", limit: int = 60, user=Depends(optional_user)):
    q = q.strip()[:100]
    category = category.strip()[:60]
    limit = max(1, min(limit, 100))
    uid = user["uid"] if user else None
    allowed = IN_STOCK if category == "All" else IN_STOCK & BY_CATEGORY.get(category, set())

    if not q:  # category browsing, no text query
        ids = sorted(allowed, key=lambda p: str(NAMES.get(p, "")))[:limit]
        return {"items": serialize(ids, uid), "applied": {}}

    if EMB is not None:
        exclude = set(df_idx.index) - allowed   # everything outside the chosen category / out of stock
        ids, applied = hybrid_search(df, EMB, q, n=limit, exclude_ids=exclude,
                                     seeds=_seeds(uid) if uid else None)
    else:  # embeddings not built: keyword search only
        found = search(df, q, limit * 3)
        ids = [p for p in found["product_id"] if p in allowed][:limit]
        applied = {}
    return {"items": serialize(ids, uid), "applied": applied}


@app.get("/api/products/{pid}")
def product_detail(pid: str, user=Depends(optional_user)):
    _exists(pid)
    uid = user["uid"] if user else None
    model = get_model()
    item = serialize([pid], uid, detail=True)[0]
    sim = [p for p in _content_fn([pid], 8) if p != pid and p not in OUT_OF_STOCK][:5]
    also = [p for p, _ in model.similar_products(pid, 12) if p in df_idx.index and p not in OUT_OF_STOCK][:5]
    item["similar"] = serialize(sim, uid)
    item["also_liked"] = serialize(also, uid)
    if uid:
        item["user_rating"] = interactions.user_rating(uid, pid)
        item["purchased"] = pid in set(interactions.purchased_ids(uid))
    return item


# ---------------- routes: views, likes and ratings ----------------
@app.post("/api/views/{pid}")
def log_view(pid: str, user=Depends(current_user)):
    _exists(pid)
    interactions.add(user["uid"], pid, "view")   # UNIQUE(user, product, type): one row per product
    return {"ok": True}


@app.get("/api/me/likes")
def my_likes(user=Depends(current_user)):
    return serialize(interactions.liked_product_ids(user["uid"]), user["uid"])


@app.post("/api/likes/{pid}")
def like(pid: str, user=Depends(current_user)):
    _exists(pid)
    if pid not in set(interactions.liked_product_ids(user["uid"])):
        interactions.add(user["uid"], pid)
    return {"liked": True}


@app.delete("/api/likes/{pid}")
def unlike(pid: str, user=Depends(current_user)):
    _exists(pid)
    interactions.unlike(user["uid"], pid)
    return {"liked": False}


@app.put("/api/ratings/{pid}")
def rate(pid: str, body: RatingIn, user=Depends(current_user)):
    _exists(pid)
    interactions.rate(user["uid"], pid, body.value)
    return {"user_rating": body.value}


@app.delete("/api/ratings/{pid}")
def unrate(pid: str, user=Depends(current_user)):
    _exists(pid)
    interactions.unrate(user["uid"], pid)
    return {"user_rating": None}


# ---------------- routes: cart and orders ----------------
def _cart_payload(uid):
    cart = orders.cart_get(uid)
    qty = {c["product_id"]: c["quantity"] for c in cart}
    items = serialize([c["product_id"] for c in cart], uid)
    for it in items:
        it["quantity"] = qty[it["product_id"]]
    return {"items": items,
            "total_inr": sum((it["price_inr"] or 0) * it["quantity"] for it in items),
            "item_count": sum(qty.values())}


def _cart_call(fn, *args):
    try:
        fn(*args)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/cart")
def get_cart(user=Depends(current_user)):
    return _cart_payload(user["uid"])


@app.post("/api/cart")
def add_to_cart(body: CartIn, user=Depends(current_user)):
    _exists(body.product_id)
    _cart_call(orders.cart_add, user["uid"], body.product_id, body.quantity)
    interactions.add(user["uid"], body.product_id, "view")   # adding to bag counts as interest
    return _cart_payload(user["uid"])


@app.put("/api/cart/{pid}")
def set_cart_qty(pid: str, body: CartQty, user=Depends(current_user)):
    _exists(pid)
    _cart_call(orders.cart_set, user["uid"], pid, body.quantity)
    return _cart_payload(user["uid"])


@app.delete("/api/cart/{pid}")
def remove_from_cart(pid: str, user=Depends(current_user)):
    _cart_call(orders.cart_remove, user["uid"], pid)
    return _cart_payload(user["uid"])


@app.post("/api/checkout")
def do_checkout(user=Depends(current_user)):
    try:
        return orders.checkout(user["uid"])
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/orders")
def my_orders(user=Depends(current_user)):
    return orders.orders_list(user["uid"])