"""Routine completion. Steps come from the product_type_steps table (editable, no code change).
Products are ranked by real-user signals (co-liked), content similarity and popularity."""
import hashlib
import random
from datetime import date

import pandas as pd
from sqlalchemy import text

K = 60
W_CF, W_CONTENT, W_POP = 1.0, 1.0, 0.3
BRAND_CAPS = (2, 3, None)            # relaxed step by step if the row would come out short

LABEL = {"cleanse": "a cleanser", "moisturize": "a moisturizer", "protect": "sun protection",
         "treat": "a treatment", "tone": "a toner", "eye": "eye care", "exfoliate": "an exfoliant",
         "mask": "a mask", "body_moisturize": "body care", "body_protect": "body sun protection"}

# ingredient conflict rules (domain knowledge; only checked for these steps)
FLAGS = {"retinoid": ("retinol", "retinal", "retinaldehyde", "adapalene", "tretinoin"),
         "acid": ("glycolic acid", "salicylic acid", "lactic acid", "mandelic acid"),
         "bpo": ("benzoyl peroxide",),
         "vitc": ("ascorbic acid", "ascorbyl")}
CLASH = {("retinoid", "acid"), ("retinoid", "bpo"), ("bpo", "vitc")}
CHECKED = {"treat", "exfoliate", "mask", "tone"}


def load_steps(engine):
    with engine.connect() as c:
        rows = c.execute(text(
            "SELECT product_type, step, track, priority, core FROM product_type_steps")).all()
    return {r[0]: {"step": r[1], "track": r[2], "priority": r[3], "core": r[4]} for r in rows}


def _flags(ing):
    if not isinstance(ing, str):
        return set()
    s = ing.lower()
    return {f for f, words in FLAGS.items() if any(w in s for w in words)}


def _clash(a, b):
    return any((x in a and y in b) or (y in a and x in b) for x, y in CLASH)


def routine_for(df_idx, anchors, content_fn, model, in_stock, steps,
                uid=None, shuffle=0, n=12, new_slots=2, pool=30):
    """Products that complete a routine around `anchors`. Returns (product_ids, {product_id: reason})."""
    types = df_idx["product_type"]
    anchors = [a for a in dict.fromkeys(anchors) if a in df_idx.index]

    def info(p):
        return steps.get(types.get(p))

    a_info = [info(a) for a in anchors]
    tracks = {i["track"] for i in a_info if i}
    if not tracks:
        return [], {}

    groups = {(i["track"], i["step"]): i for i in steps.values()}
    have = {(i["track"], i["step"]) for i in a_info if i}
    missing = [k for k in groups if k[0] in tracks and k not in have]
    level_up = not missing
    if level_up:                                   # routine complete: suggest extras
        missing = [k for k in groups if k[0] in tracks and not groups[k]["core"]]
    missing.sort(key=lambda k: (groups[k]["priority"], k[0]))
    if not missing:
        return [], {}

    # candidates: in stock, not an anchor, not disliked by this user
    skip = set(anchors) | (model.disliked.get(uid, set()) if uid else set())
    by_key = {}
    for p in in_stock:
        if p in skip or p not in df_idx.index:
            continue
        i = info(p)
        if i:
            by_key.setdefault((i["track"], i["step"]), []).append(p)

    # signals
    ranked = content_fn(anchors, min(len(df_idx), 1500))
    content_rank = {p: r for r, p in enumerate(ranked, 1)}
    cf_rank, cf_from = {}, {}
    for a in anchors:
        for r, (p, _) in enumerate(model.similar_products(a, 80), 1):
            if r < cf_rank.get(p, 10**9):
                cf_rank[p], cf_from[p] = r, a

    a_flags = set().union(*(_flags(df_idx.at[a, "ingredients"]) for a in anchors))
    med = df_idx.loc[anchors, "price_usd"].median()
    newset = (set(df_idx.index[df_idx["is_new_arrival"]])
              if "is_new_arrival" in df_idx.columns else set())

    def fit(p):                                    # avoid a very cheap product next to a very pricey one
        pr = df_idx.at[p, "price_usd"]
        if pd.isna(pr) or pd.isna(med) or med <= 0:
            return 1.0
        return 1.0 if 0.25 <= pr / med <= 4 else 0.8

    def popularity(p):
        s = model.stats(p)
        return s["likes"] + 2 * s["purchases"]

    seed = f"{uid or 0}|{date.today()}|{','.join(sorted(anchors))}|{shuffle}"
    rng = random.Random(int(hashlib.md5(seed.encode()).hexdigest(), 16))

    lists, new_found = {}, []
    for k in missing:
        cands = by_key.get(k, [])
        if k[1] in CHECKED and a_flags:
            cands = [p for p in cands if not _clash(a_flags, _flags(df_idx.at[p, "ingredients"]))]
        if not cands:
            lists[k] = []
            continue
        pv = {p: popularity(p) for p in cands}
        pop_rank = {p: r for r, p in enumerate(
            sorted((p for p in cands if pv[p] > 0), key=pv.get, reverse=True), 1)}
        sc = {}
        for p in cands:
            s = 1.0 / (K + content_rank.get(p, 5000))
            if p in cf_rank:
                s += W_CF / (K + cf_rank[p])
            if p in pop_rank:
                s += W_POP / (K + pop_rank[p])
            sc[p] = s * fit(p)
        order = sorted(cands, key=sc.get, reverse=True)
        new_found += [(sc[p], p, k) for p in [p for p in order if p in newset][:new_slots]]
        regular = [p for p in order if p not in newset][:pool]
        mx = max(sc.values()) or 1.0
        # weighted shuffle: good products usually first, but the row changes day to day
        lists[k] = sorted(regular, key=lambda p: rng.random() ** (1 / (0.2 + 0.8 * sc[p] / mx)),
                          reverse=True)

    # guaranteed new-arrival slots (exploration), different steps first
    new_found.sort(reverse=True)
    picks, used = [], set()
    for _, p, k in new_found:
        if k not in used and len(picks) < new_slots:
            picks.append((p, k))
            used.add(k)
    for _, p, k in new_found:
        if len(picks) < new_slots and p not in {q for q, _ in picks}:
            picks.append((p, k))

    target = n - len(picks)

    def assemble(cap):                             # round-robin over steps, with a brand cap
        out, brands, idx = [], {}, {k: 0 for k in missing}
        progressed = True
        while len(out) < target and progressed:
            progressed = False
            for k in missing:
                lst = lists[k]
                while idx[k] < len(lst):
                    p = lst[idx[k]]
                    idx[k] += 1
                    b = df_idx.at[p, "brand"]
                    if cap and brands.get(b, 0) >= cap:
                        continue
                    out.append((p, k))
                    brands[b] = brands.get(b, 0) + 1
                    progressed = True
                    break
                if len(out) >= target:
                    break
        return out

    for cap in BRAND_CAPS:
        out = assemble(cap)
        if len(out) >= target:
            break
    for i, item in enumerate(picks):
        out.insert(min(2 + 5 * i, len(out)), item)

    reasons = {}
    for p, k in out:
        lab = LABEL.get(k[1], k[1])
        if p in newset:
            reasons[p] = f"New · {lab}"
        elif level_up:
            reasons[p] = f"Level up · {lab}"
        elif p in cf_from:
            reasons[p] = f"Liked by people who like {str(df_idx.at[cf_from[p], 'name'])[:40]}"
        else:
            reasons[p] = f"Adds {lab} to your routine"
    return [p for p, _ in out], reasons