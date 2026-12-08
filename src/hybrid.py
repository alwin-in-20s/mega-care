"""
Hybrid recommender: blends the collaborative and content-based models.
No Streamlit code in here, so the FastAPI backend can reuse it later.

content_fn(seed_product_ids, k) -> list of product_ids, best first.
"""
RRF_K = 60            # rank-fusion constant (standard value)
ALPHA_MAX = 0.7       # collaborative weight cap; content always keeps at least 30%
USER_FULL = 5         # user interactions needed for full collaborative trust (was 10)
COMMUNITY_FULL = 10   # users with activity needed for full collaborative trust (was 20)


def alpha(model, user_id) -> float:
    user_factor = min(1.0, model.n_interactions(user_id) / USER_FULL)
    community_factor = min(1.0, len(model.user_ids) / COMMUNITY_FULL)
    return ALPHA_MAX * user_factor * community_factor


def recommend(model, user_id, liked_list, content_fn, n=12, exclude=None):
    """
    Returns a list of dicts, best first:
      {product_id, score, source, because, alpha}
      source: 'collaborative' | 'content' | 'both' | 'community'
    """
    a = alpha(model, user_id)
    skip = set(exclude or []) | set(liked_list) | model.seen(user_id)

    # Products the user reacted to positively (likes, purchases, ratings 3-5, views)
    seeds = set(liked_list) | (model.seen(user_id) - model.disliked.get(user_id, set()))

    cf = [(p, b) for p, _s, b in model.recommend(user_id, n * 3, exclude=skip, explain=True)]
    content = [p for p in content_fn(list(seeds), n * 3) if p not in skip] if seeds else []

    scores, sources, because = {}, {}, {}
    for rank, (pid, b) in enumerate(cf, 1):
        scores[pid] = scores.get(pid, 0.0) + a / (RRF_K + rank)
        sources.setdefault(pid, set()).add("collaborative")
        because[pid] = b
    for rank, pid in enumerate(content, 1):
        scores[pid] = scores.get(pid, 0.0) + (1 - a) / (RRF_K + rank)
        sources.setdefault(pid, set()).add("content")

    if scores:
        ranked = sorted(scores, key=scores.get, reverse=True)[:n]
        return [{"product_id": p, "score": scores[p],
                 "source": "both" if len(sources[p]) == 2 else next(iter(sources[p])),
                 "because": because.get(p), "alpha": a} for p in ranked]

    # No signal from this user yet: community top choices (from real users only)
    top = [p for p, _ in model.top_products(n * 2, "engagement") if p not in skip][:n]
    return [{"product_id": p, "score": 0.0, "source": "community", "because": None, "alpha": a}
            for p in top]