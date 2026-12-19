"""Admin recommendation lab. Read-only: everything is computed in memory."""
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from src import hybrid
from src.collaborative_model import CollaborativeModel, load_interactions
from src.complements import routine_for
from src.content_model import similar_products


class Pick(BaseModel):
    product_id: str
    type: Literal["like", "purchase", "view"] = "like"


class LabIn(BaseModel):
    user_id: int | None = None
    picks: list[Pick] = Field(default_factory=list, max_length=20)
    part: Literal["recommended", "similar", "also", "top", "routine", "new"] = "recommended"
    category: str = "All"
    alpha: float | None = Field(None, ge=0, le=1)
    purchase: float = Field(3, ge=0.1, le=10)
    like: float = Field(2, ge=0.1, le=10)
    view: float = Field(0.5, ge=0.1, le=10)
    shrink: float = Field(2, ge=0, le=20)
    content: Literal["live", "tfidf", "embeddings"] = "live"
    new_slots: int = Field(2, ge=0, le=6)
    boost: float = Field(1.3, ge=1, le=2)


def build_router(*, engine, current_user, is_admin, content_tfidf, state):
    def guard(user=Depends(current_user)):
        if not is_admin(user["uid"]):
            raise HTTPException(403, "Admin only")

    router = APIRouter(prefix="/api/admin", dependencies=[Depends(guard)])

    @router.post("/lab")
    def lab(b: LabIn):
        s = state()
        df, idx, E = s["df"], s["df_idx"], s["emb"]
        data = load_interactions(engine)
        picks = [p for p in b.picks if p.product_id in idx.index]
        uid = b.user_id
        if uid is None:                       # made-up user, never saved
            uid = -1
            if picks:
                fake = pd.DataFrame([{"user_id": -1, "product_id": p.product_id,
                                      "type": p.type, "value": np.nan} for p in picks])
                data = pd.concat([data, fake], ignore_index=True)

        model = CollaborativeModel(b.shrink, {"purchase": b.purchase, "like": b.like,
                                              "view": b.view}).fit(data)
        mine = data[data["user_id"] == uid]
        liked = list(mine.loc[mine["type"] == "like", "product_id"].unique())
        disliked = model.disliked.get(uid, set())
        seeds = list(set(liked) | (model.seen(uid) - disliked))
        anchors = [p.product_id for p in picks] or list(mine["product_id"].tail(1))
        anchor = anchors[0] if anchors else None

        allowed = set(s["in_stock"])
        if b.category != "All":
            allowed &= set(idx.index[idx["subcategory"] == b.category])

        def emb_fn(ids, k):
            pos = {p: i for i, p in enumerate(df["product_id"])}
            rows = [pos[p] for p in ids if p in pos]
            if not rows:
                return []
            sims = E @ E[rows].mean(axis=0)
            sims[rows] = -np.inf
            return [df["product_id"].iat[i] for i in np.argsort(-sims)[:k]]

        content = emb_fn if b.content == "embeddings" and E is not None else content_tfidf

        def txt(pid, col):
            v = idx.at[pid, col]
            return None if pd.isna(v) else str(v)

        def item(pid, parts, note=None):
            return {"product_id": pid, "name": txt(pid, "name"), "brand": txt(pid, "brand"),
                    "sub": txt(pid, "subcategory"), "note": note,
                    "parts": {k: round(float(v), 5) for k, v in parts.items()}}

        items, message, a = [], None, None
        if b.part == "recommended":
            a = hybrid.alpha(model, uid) if b.alpha is None else b.alpha
            recs = hybrid.recommend(model, uid, liked, content, n=12,
                                    exclude=set(idx.index) - allowed, alpha_override=b.alpha)
            for r in recs:
                if r["source"] == "community":
                    parts = {"popularity": 1}
                else:
                    cf, ct = r.get("cf_rank"), r.get("content_rank")
                    parts = {"collaborative": a / (60 + cf) if cf else 0,
                             "content": (1 - a) / (60 + ct) if ct else 0}
                why = txt(r["because"], "name") if r["because"] in idx.index else None
                items.append(item(r["product_id"], parts, f"Because of {why}" if why else None))
            if not recs or all(r["source"] == "community" for r in recs):
                message = "No personal signal: the live Home page shows random picks here."
        elif b.part == "top":
            top = (model.top_products(12, "engagement", allowed, min_users=2)
                   or model.top_products(12, "engagement", allowed))
            items = [item(p, {"popularity": v}) for p, v in top]
        elif anchor is None:
            message = "Pick a product, or choose a user with some activity."
        elif b.part == "similar":
            if b.content == "tfidf":
                ids = [p for p in content_tfidf([anchor], 60) if p in allowed and p != anchor][:12]
                items = [item(p, {"content": 1 / (60 + i)}) for i, p in enumerate(ids, 1)]
            else:
                out = similar_products(anchor, df, s["matrix"], n=30)
                items = [item(p, {"content": v}) for p, v in zip(out["product_id"], out["similarity"])
                         if p in allowed][:12]
        elif b.part == "also":
            items = [item(p, {"collaborative": v}) for p, v in model.similar_products(anchor, 30)
                     if p in allowed][:12]
        elif b.part == "routine":
            ids, why = routine_for(idx, anchors, content, model, allowed, s["steps"],
                                   uid=uid, n=14, new_slots=b.new_slots)
            items = [item(p, {"position": len(ids) - i}, why.get(p)) for i, p in enumerate(ids)]
        else:                                 # new arrivals "New for you"
            new = set(s["new_ids"]) & allowed
            if seeds:
                seen = model.seen(uid) | set(liked) | disliked
                cats = set()
                if b.user_id is not None:
                    q = pd.read_sql(f"SELECT category FROM user_categories WHERE user_id={int(uid)}", engine)
                    cats = set(q["category"])
                ranked = [p for p in content(seeds, min(len(df), 1500)) if p in new and p not in seen]
                scored = []
                for i, p in enumerate(ranked, 1):
                    base = 1 / (60 + i)
                    extra = base * (b.boost - 1) if idx.at[p, "subcategory"] in cats else 0
                    scored.append((base + extra, p, base, extra))
                scored.sort(reverse=True)
                if len(scored) >= 5:
                    items = [item(p, {"content": base, "boost": extra}) for _, p, base, extra in scored[:8]]
            if not items:
                message = "Fewer than 5 matches or no history: the 'New for you' row is hidden."

        return {"items": items, "message": message,
                "alpha": None if a is None else round(float(a), 3),
                "history": [txt(p, "name") for p in seeds if p in idx.index][:8],
                "anchor": txt(anchor, "name") if anchor in idx.index else None,
                "counts": {"signals": len(seeds), "users": len(model.user_ids),
                           "allowed": len(allowed), "final": len(items)}}

    return router