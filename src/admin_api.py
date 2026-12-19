"""Admin API (read-only). Never writes to interactions, so the model and stats stay clean.
Every route is behind admin_user, which checks the admin_users table on each request."""
import numpy as np
from pydantic import BaseModel, Field
from src.collaborative_model import CollaborativeModel, load_interactions
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
import pandas as pd
import json

from src import hybrid, interactions

class SimIn(BaseModel):
    product_ids: list[str] = Field(min_length=1, max_length=10)


class Live:
    """Always reads the current object, so admin pages see the catalog after refresh_catalog()."""
    def __init__(self, get):
        self._get = get
    def __getattr__(self, name):
        return getattr(self._get(), name)
    def __getitem__(self, k):
        return self._get()[k]
    def __len__(self):
        return len(self._get())
    def __iter__(self):
        return iter(self._get())
    def __contains__(self, k):
        return k in self._get()


def build_router(*, engine, df_idx, IN_STOCK, OUT_OF_STOCK, get_model, content_fn, current_user, inr_per_usd):
    def admin_user(user=Depends(current_user)):
        with engine.connect() as c:
            ok = c.execute(text("SELECT 1 FROM admin_users WHERE user_id=:u"), {"u": user["uid"]}).first()
        if ok is None:
            raise HTTPException(403, "Admin only")
        return user

    # router-level dependency: no admin route can be added without the guard
    router = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_user)])

    def rows(sql, **params):
        with engine.connect() as c:
            return [dict(r) for r in c.execute(text(sql), params).mappings().all()]

    def scalar(sql):
        with engine.connect() as c:
            return c.execute(text(sql)).scalar()

    @router.get("/me")
    def admin_me(user=Depends(admin_user)):
        return {"admin": True, "username": user["username"]}

    @router.get("/overview")
    def overview():
        total_users = int(scalar("SELECT COUNT(*) FROM users"))
        by_type = {r["type"]: int(r["n"]) for r in rows(
            "SELECT type, COUNT(*) AS n FROM interactions GROUP BY type")}
        onboarding = {r["status"]: int(r["n"]) for r in rows(
            "SELECT status, COUNT(*) AS n FROM user_onboarding GROUP BY status")}
        onboarding["pending"] = max(0, total_users - sum(onboarding.values()))
        daily = rows("""
            SELECT CAST(created_at AS date) AS day, type, COUNT(*) AS n
            FROM interactions WHERE created_at >= now() - interval '30 days'
            GROUP BY 1, 2 ORDER BY 1""")
        o = rows("SELECT COUNT(*) AS n, COALESCE(SUM(total_usd), 0) AS usd FROM orders")[0]
        cats = rows("SELECT category, COUNT(*) AS n FROM user_categories GROUP BY category ORDER BY n DESC")
        model = get_model()
        n_model_users = len(model.user_ids)
        return {
            "users": {
                "total": total_users,
                "with_activity": int(scalar("SELECT COUNT(DISTINCT user_id) FROM interactions")),
                "onboarding": onboarding,
            },
            "interactions": {"by_type": by_type, "daily": daily},
            "orders": {"count": int(o["n"]), "revenue_inr": round(float(o["usd"]) * inr_per_usd)},
            "categories_chosen": [{"category": r["category"], "users": int(r["n"])} for r in cats],
            "catalog": {
                "products": len(df_idx),
                "in_stock": len(IN_STOCK),
                "with_images": int(df_idx["image_url"].notna().sum()),
            },
            "model": {
                "users": n_model_users,
                "products": len(model.product_ids),
                "max_alpha_now": round(hybrid.ALPHA_MAX * min(1.0, n_model_users / hybrid.COMMUNITY_FULL), 3),
            },
        }

    def _s(v):
        return None if v is None or (not isinstance(v, str) and pd.isna(v)) else str(v)

    @router.get("/users")
    def users_list():
        return rows("""
            SELECT u.user_id, u.username, u.created_at,
                   COALESCE(o.status, 'pending') AS onboarding,
                   COALESCE(i.views, 0) AS views, COALESCE(i.likes, 0) AS likes,
                   COALESCE(i.ratings, 0) AS ratings, COALESCE(i.purchases, 0) AS purchases,
                   COALESCE(od.orders, 0) AS orders
            FROM users u
            LEFT JOIN user_onboarding o ON o.user_id = u.user_id
            LEFT JOIN (SELECT user_id,
                              COUNT(*) FILTER (WHERE type='view') AS views,
                              COUNT(*) FILTER (WHERE type='like') AS likes,
                              COUNT(*) FILTER (WHERE type='rating') AS ratings,
                              COUNT(*) FILTER (WHERE type='purchase') AS purchases
                       FROM interactions GROUP BY user_id) i ON i.user_id = u.user_id
            LEFT JOIN (SELECT user_id, COUNT(*) AS orders FROM orders GROUP BY user_id) od
                   ON od.user_id = u.user_id
            ORDER BY u.user_id""")

    @router.get("/users/{uid}")
    def user_detail(uid: int):
        u = rows("""SELECT u.user_id, u.username, u.created_at, COALESCE(o.status, 'pending') AS onboarding
                    FROM users u LEFT JOIN user_onboarding o ON o.user_id = u.user_id
                    WHERE u.user_id = :u""", u=uid)
        if not u:
            raise HTTPException(404, "User not found")
        cats = [r["category"] for r in rows("SELECT category FROM user_categories WHERE user_id=:u", u=uid)]
        acts = rows("""SELECT i.type, i.value, i.created_at, i.product_id, p.name, p.brand, p.subcategory
                       FROM interactions i JOIN products p ON p.product_id = i.product_id
                       WHERE i.user_id = :u ORDER BY i.created_at DESC LIMIT 300""", u=uid)

        # same call as the live /api/recommendations route (read-only)
        model = get_model()
        liked = interactions.liked_product_ids(uid)
        recs = hybrid.recommend(model, uid, liked, content_fn, n=12, exclude=OUT_OF_STOCK)
        only_community = bool(recs) and all(r["source"] == "community" for r in recs)
        live_mode = "personal" if (recs and not only_community) else ("onboarding" if cats else "discover")

        out = []
        for r in recs:
            pid = r["product_id"]
            if pid not in df_idx.index:
                continue
            b = r["because"]
            out.append({
                "product_id": pid, "name": _s(df_idx.at[pid, "name"]), "brand": _s(df_idx.at[pid, "brand"]),
                "subcategory": _s(df_idx.at[pid, "subcategory"]), "source": r["source"],
                "because": _s(df_idx.at[b, "name"]) if b in df_idx.index else None,
                "score": round(float(r["score"]), 5)})

        # taste check: share of recs in a subcategory the user already reacted to
        seeds = set(liked) | (model.seen(uid) - model.disliked.get(uid, set()))
        taste = {_s(df_idx.at[p, "subcategory"]) for p in seeds if p in df_idx.index}
        match = round(sum(r["subcategory"] in taste for r in out) / len(out), 2) if out and taste else None

        return {"user": u[0], "categories": cats, "activity": acts,
                "live_mode": live_mode, "alpha": round(hybrid.alpha(model, uid), 3),
                "signals": model.n_interactions(uid), "taste_match": match, "recs": out}

    def _taste_match(model, uid, liked, out):
        seeds = set(liked) | (model.seen(uid) - model.disliked.get(uid, set()))
        taste = {_s(df_idx.at[p, "subcategory"]) for p in seeds if p in df_idx.index}
        if not out or not taste:
            return None
        return round(sum(r["subcategory"] in taste for r in out) / len(out), 2)

    def _shape(recs):
        out = []
        for r in recs:
            pid = r["product_id"]
            if pid not in df_idx.index:
                continue
            b = r["because"]
            out.append({"product_id": pid, "name": _s(df_idx.at[pid, "name"]),
                        "subcategory": _s(df_idx.at[pid, "subcategory"]), "source": r["source"],
                        "because": _s(df_idx.at[b, "name"]) if b in df_idx.index else None})
        return out

    @router.get("/recsys")
    def recsys_health():
        model = get_model()
        uids = [int(u) for u in model.user_ids][:100]   # cap keeps the request light
        names = {r["user_id"]: r["username"] for r in rows("SELECT user_id, username FROM users")}
        total_users = int(scalar("SELECT COUNT(*) FROM users"))
        mix, freq, per_user, tastes = {}, {}, [], []
        for uid in uids:
            liked = interactions.liked_product_ids(uid)
            recs = hybrid.recommend(model, uid, liked, content_fn, n=12, exclude=OUT_OF_STOCK)
            out = _shape(recs)
            for r in out:
                mix[r["source"]] = mix.get(r["source"], 0) + 1
                freq[r["product_id"]] = freq.get(r["product_id"], 0) + 1
            t = _taste_match(model, uid, liked, out)
            if t is not None:
                tastes.append(t)
            per_user.append({"user_id": uid, "username": names.get(uid), "signals": model.n_interactions(uid),
                             "alpha": round(hybrid.alpha(model, uid), 3), "taste_match": t, "recs": len(out)})
        top = sorted(freq.items(), key=lambda kv: kv[1], reverse=True)[:10]
        buckets = {"0": max(0, total_users - len(model.user_ids)), "1-2": 0, "3-4": 0, "5+": 0}
        for u in model.user_ids:
            n = model.n_interactions(u)
            buckets["1-2" if n <= 2 else "3-4" if n <= 4 else "5+"] += 1
        return {
            "users_evaluated": len(uids),
            "source_mix": [{"source": k, "recs": v} for k, v in mix.items()],
            "signal_buckets": [{"signals": k, "users": v} for k, v in buckets.items()],
            "coverage": {"distinct": len(freq), "in_stock": len(IN_STOCK),
                         "share": round(len(freq) / max(1, len(IN_STOCK)), 3)},
            "avg_taste_match": round(sum(tastes) / len(tastes), 2) if tastes else None,
            "top_recommended": [{"product_id": p, "name": _s(df_idx.at[p, "name"]),
                                 "subcategory": _s(df_idx.at[p, "subcategory"]), "users": n}
                                for p, n in top if p in df_idx.index],
            "per_user": per_user,
        }

    @router.post("/simulate")
    def simulate(body: SimIn):
        pids = [p for p in dict.fromkeys(body.product_ids) if p in df_idx.index]
        if not pids:
            raise HTTPException(400, "No valid products")
        # a fake user (id -1) added to a COPY of the real data; nothing is written to the DB
        base = load_interactions(engine)
        fake = pd.DataFrame({"user_id": -1, "product_id": pids, "type": "like", "value": np.nan})
        sim_model = CollaborativeModel().fit(pd.concat([base, fake], ignore_index=True))
        recs = hybrid.recommend(sim_model, -1, pids, content_fn, n=12, exclude=OUT_OF_STOCK)
        out = _shape(recs)
        return {"picked": [{"product_id": p, "name": _s(df_idx.at[p, "name"]),
                            "subcategory": _s(df_idx.at[p, "subcategory"])} for p in pids],
                "alpha": round(hybrid.alpha(sim_model, -1), 3),
                "taste_match": _taste_match(sim_model, -1, pids, out), "recs": out}

    def _m(v):
        return json.loads(v) if isinstance(v, str) else v

    @router.post("/proof/run")
    def proof_run():
        """Hide each user's newest like/purchase, rebuild recs without it, check if it comes back.
        Reads interactions only; saves the result in eval_runs (its own table)."""
        data = pd.read_sql("SELECT user_id, product_id, type, value, created_at FROM interactions", engine)
        names = {r["user_id"]: r["username"] for r in rows("SELECT user_id, username FROM users")}
        pos = data[data["type"].isin(["like", "purchase"])].sort_values("created_at", ascending=False)
        results = []
        for uid, g in pos.groupby("user_id"):
            uid = int(uid)
            ids = list(dict.fromkeys(g["product_id"]))            # newest first
            if len(ids) < 2:
                continue                                           # need something left to learn from
            held = next((p for p in ids if p in df_idx.index and p not in OUT_OF_STOCK), None)
            if held is None:
                continue
            train = data[~((data["user_id"] == uid) & (data["product_id"] == held))]
            m = CollaborativeModel().fit(train)
            liked = list(train.loc[(train["user_id"] == uid) & (train["type"] == "like"), "product_id"].unique())
            recs = hybrid.recommend(m, uid, liked, content_fn, n=12, exclude=OUT_OF_STOCK)
            pids = [r["product_id"] for r in recs]
            seen = m.seen(uid) | set(liked)
            pop = [p for p, _ in m.top_products(12 + len(seen), "engagement", set(IN_STOCK)) if p not in seen][:12]
            hs = _s(df_idx.at[held, "subcategory"])
            results.append({
                "user_id": uid, "username": names.get(uid),
                "held_out": _s(df_idx.at[held, "name"]), "held_sub": hs,
                "hit": held in pids, "rank": pids.index(held) + 1 if held in pids else None,
                "pop_hit": held in pop,
                "same_cat": sum(_s(df_idx.at[p, "subcategory"]) == hs for p in pids if p in df_idx.index),
                "recs": len(pids)})
            if len(results) >= 40:
                break
        summary = {"tested": len(results),
                   "hybrid_hits": sum(r["hit"] for r in results),
                   "popularity_hits": sum(r["pop_hit"] for r in results),
                   "category_hits": sum(r["same_cat"] > 0 for r in results),
                   "random_expected": round(12 / max(1, len(IN_STOCK)), 4)}
        with engine.begin() as c:
            c.execute(text("INSERT INTO eval_runs (kind, params, metrics) "
                           "VALUES ('leave_one_out', CAST(:p AS jsonb), CAST(:m AS jsonb))"),
                      {"p": json.dumps({"k": 12}), "m": json.dumps({"summary": summary, "users": results})})
        return {"ok": True}

    @router.get("/proof/latest")
    def proof_latest():
        runs = rows("SELECT id, created_at, metrics FROM eval_runs WHERE kind='leave_one_out' ORDER BY id DESC LIMIT 10")
        for r in runs:
            r["metrics"] = _m(r["metrics"])
        latest = {"id": runs[0]["id"], "created_at": runs[0]["created_at"], **runs[0]["metrics"]} if runs else None
        history = [{"id": r["id"], "created_at": r["created_at"], "summary": r["metrics"]["summary"]} for r in runs]
        return {"latest": latest, "history": history}

    @router.get("/reports")
    def reports():
        """One report per user. Read-only."""
        data = pd.read_sql("SELECT user_id, product_id, type, value, created_at FROM interactions", engine)
        users = rows("""SELECT u.user_id, u.username, COALESCE(o.status, 'pending') AS onboarding
                        FROM users u LEFT JOIN user_onboarding o ON o.user_id = u.user_id""")
        cats = {}
        for r in rows("SELECT user_id, category FROM user_categories"):
            cats.setdefault(r["user_id"], []).append(r["category"])
        hold = {}   # latest hide-and-recover result per user (from the Proof page)
        last = rows("SELECT metrics FROM eval_runs WHERE kind='leave_one_out' ORDER BY id DESC LIMIT 1")
        if last:
            for h in _m(last[0]["metrics"]).get("users", []):
                hold[h["user_id"]] = {"held_out": h["held_out"], "hit": h["hit"], "rank": h["rank"]}

        model = get_model()
        by_user = {int(uid): g for uid, g in data.groupby("user_id")}
        out = []
        for u in users:
            uid = u["user_id"]
            g = by_user.get(uid)
            counts = {"view": 0, "like": 0, "rating": 0, "purchase": 0}
            did, did_subs, liked = [], set(), []
            if g is not None:
                for t, n in g["type"].value_counts().items():
                    counts[t] = int(n)
                liked = list(g.loc[g["type"] == "like", "product_id"].unique())
                strong = g[g["type"].isin(["like", "purchase"]) | ((g["type"] == "rating") & (g["value"] >= 3))]
                strong = strong.sort_values("created_at", ascending=False).drop_duplicates("product_id")
                for _, r in strong.iterrows():
                    pid = r["product_id"]
                    if pid not in df_idx.index:
                        continue
                    sub = _s(df_idx.at[pid, "subcategory"])
                    did_subs.add(sub)
                    if len(did) < 6:
                        if r["type"] == "like":
                            what = "liked"
                        elif r["type"] == "purchase":
                            what = "bought"
                        else:   # only ratings of 3+ reach here, so value is never NaN
                            what = f"rated {int(r['value'])}★"
                        did.append({"name": _s(df_idx.at[pid, "name"]), "sub": sub, "what": what})

            recs = hybrid.recommend(model, uid, liked, content_fn, n=12, exclude=OUT_OF_STOCK)
            only_comm = bool(recs) and all(r["source"] == "community" for r in recs)
            mine = cats.get(uid, [])
            live = "personal" if (recs and not only_comm) else ("onboarding" if mine else "discover")
            shaped = _shape(recs) if live == "personal" else []
            taste = _taste_match(model, uid, liked, shaped)
            signals = model.n_interactions(uid)

            if live != "personal":
                level = "nodata"
                text_ = "Nothing the recommender can use yet, so Home shows " + (
                    "random products from the categories they chose." if live == "onboarding" else "a general Discover mix.")
            elif signals < 3:
                level, text_ = "early", f"Only {signals} signal(s) so far. Too early to judge."
            elif taste is None:
                level, text_ = "early", "No recommendations to compare yet."
            else:
                share = f"{round(taste * 100)}% of the recommendations are in categories this user already likes."
                level = "good" if taste >= 0.6 else "mixed" if taste >= 0.3 else "weak"
                text_ = share

            out.append({"user_id": uid, "username": u["username"], "onboarding": u["onboarding"],
                        "chosen": mine, "counts": counts, "did": did, "did_subs": sorted(s for s in did_subs if s),
                        "recs": shaped[:6], "live_mode": live, "signals": signals, "taste_match": taste,
                        "level": level, "verdict": text_, "holdout": hold.get(uid)})

        order = {"good": 0, "mixed": 1, "weak": 2, "early": 3, "nodata": 4}
        out.sort(key=lambda r: (-r["signals"], order[r["level"]], r["user_id"]))
        summary = {k: sum(r["level"] == k for r in out) for k in order}
        return {"summary": summary, "users": out[:80]}

    @router.get("/new-arrivals")
    def new_arrival_stats():
        per_product = rows("""
            WITH imp AS (
              SELECT product_id, user_id, COUNT(*) AS n, MIN(created_at) AS first_seen
              FROM impressions GROUP BY product_id, user_id
            ), conv AS (
              SELECT imp.product_id, imp.user_id, imp.n,
                     EXISTS (SELECT 1 FROM interactions x
                             WHERE x.user_id = imp.user_id AND x.product_id = imp.product_id
                               AND x.type IN ('like','purchase')
                               AND x.created_at >= imp.first_seen) AS hit
              FROM imp
            )
            SELECT p.product_id, p.name, p.brand, p.product_type, p.arrived_at,
                   COALESCE(SUM(c.n), 0) AS impressions,
                   COUNT(c.user_id) AS users_exposed,
                   COUNT(*) FILTER (WHERE c.hit) AS converted
            FROM products p LEFT JOIN conv c ON c.product_id = p.product_id
            WHERE p.is_new_arrival
            GROUP BY p.product_id, p.name, p.brand, p.product_type, p.arrived_at
            ORDER BY impressions DESC, p.arrived_at DESC LIMIT 200""")
        for r in per_product:
            r["impressions"], r["users_exposed"], r["converted"] = int(r["impressions"]), int(r["users_exposed"]), int(r["converted"])
            r["like_rate"] = round(r["converted"] / r["users_exposed"], 3) if r["users_exposed"] else None
        by_source = rows("""
            SELECT source, COUNT(*) AS impressions, COUNT(DISTINCT product_id) AS products
            FROM impressions GROUP BY source ORDER BY impressions DESC""")
        return {"products": per_product, "by_source": by_source,
                "never_shown": sum(r["impressions"] == 0 for r in per_product)}

    return router