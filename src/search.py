import os
import re
import numpy as np
import pandas as pd
from src.embeddings import DEFAULT_MODEL, embed_query

PRICE_COL = "price_usd"                      # DB column; query prices are in rupees and converted below
INR_PER_USD = float(os.getenv("INR_PER_USD", "88"))

SYNONYMS = {"moisturiser": "moisturizer", "moisturising": "moisturizing",
            "hydrating": "hydrat", "sunblock": "sunscreen", "spf": "sun"}

# brands that are also everyday words: they count as a brand filter only with a by/from/brand cue
# (or when the query is just the brand). Add more from sorted(df["brand"].unique()).
AMBIGUOUS_BRANDS = {"origins", "wishful", "verb", "merit", "prima", "habit",
                    "topicals", "hourglass", "lawless", "fresh"}

_GENERIC_TAIL = re.compile(r"\s+(?:since \d{4}|skincare|skin care|beauty|cosmetics|collection)$")


def _normalize(word: str) -> str:
    w = word.lower().strip()
    for k, v in SYNONYMS.items():
        w = w.replace(k, v)
    if len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
        w = w[:-1]                           # crude plural stripping
    return w


# ---------- ranker 1: name / brand / category keyword search ----------
def search(df: pd.DataFrame, query: str, n: int = 20) -> pd.DataFrame:
    name = (df["name"].fillna("") + " " + df["brand"].fillna("")).str.lower()
    text = name + " " + df["category"].fillna("").str.lower() + " " + df["subcategory"].fillna("").str.lower()
    mask = pd.Series(True, index=df.index)
    in_name = pd.Series(True, index=df.index)
    for t in query.split():                  # every word must match
        t = _normalize(t)
        mask &= text.str.contains(t, regex=False)
        in_name &= name.str.contains(t, regex=False)
    res = df[mask].assign(_in_name=in_name[mask],
                          _tie=pd.util.hash_pandas_object(df.loc[mask, "product_id"], index=False))
    keys, asc = ["_in_name"], [False]        # name/brand matches first
    if "popularity" in res.columns:          # optional tie-break
        keys.append("popularity")
        asc.append(False)
    keys.append("_tie")                      # table order no longer decides ties
    asc.append(True)
    return res.sort_values(keys, ascending=asc, kind="stable").head(n).drop(columns=["_in_name", "_tie"])


# ---------- tuning knobs (set from src/evaluation.py results) ----------
RRF_K = 60
W_NAME, W_FIELD, W_SEM = 1.0, 0.6, 1.0      # weights: name/brand search, highlights+ingredients, semantic
SEM_MIN = {"BAAI/bge-small-en-v1.5": 0.60,   # nonsense queries max 0.587, real queries min 0.680 (eval, 2026-12-08)
           "sentence-transformers/all-MiniLM-L6-v2": 0.35}  # not built / not evaluated
PERSONAL_BOOST = 0.06                        # max +6% on a result's score; reorders near-ties only

# ---------- query understanding: price and brand ----------
# numbers in queries are rupees: "serum under 2000", "under ₹2000", "below rs 2000"
_N = r"(?:\$|₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)"
_UNIT = r"(?:\s*(?:ml|oz|mg|fl|g|spf)\b|\s*%)"
_END = rf"(?!\d|\.\d|{_UNIT})(?:\s*(?:rupees|rs|inr|dollars|usd|bucks))?"
_BETWEEN = re.compile(rf"\b(?:between|from)\s*{_N}\s*(?:and|to|-)\s*{_N}{_END}", re.I)
_MAX = re.compile(rf"(?:\b(?:under|below|less than|cheaper than|up to|max(?:imum)?|within)\b|<)\s*{_N}{_END}", re.I)
_MIN = re.compile(rf"(?:\b(?:over|above|more than|at least|min(?:imum)?)\b|>)\s*{_N}{_END}", re.I)


def parse_price(q):
    """-> (query without the price phrase, min_price, max_price) in rupees. '30 ml' is never read as a price."""
    lo = hi = None
    m = _BETWEEN.search(q)
    if m:
        a, b = float(m.group(1)), float(m.group(2))
        lo, hi = min(a, b), max(a, b)
        q = q[:m.start()] + " " + q[m.end():]
    else:
        m = _MAX.search(q)
        if m:
            hi = float(m.group(1))
            q = q[:m.start()] + " " + q[m.end():]
        m = _MIN.search(q)
        if m:
            lo = float(m.group(1))
            q = q[:m.start()] + " " + q[m.end():]
    return re.sub(r"\s+", " ", q).strip(), lo, hi


def _norm(s):
    return re.sub(r"[^a-z0-9]+", " ", str(s).lower()).strip()


def _brand_aliases(b):
    """Full normalized name plus shorter forms: "Kiehl's Since 1851" -> kiehl s since 1851, kiehls since 1851, kiehl s, kiehls."""
    nb = _norm(b)
    out = {nb, nb.replace(" s ", "s ")}
    for a in list(out):
        short = _GENERIC_TAIL.sub("", a)
        if short:
            out.add(short)
    return out


def parse_brand(q, brands):
    """
    A catalog brand (or a shortened alias) counts as a filter only if the query STARTS with it or has
    'by/from/brand' before it. Brands in AMBIGUOUS_BRANDS (e.g. 'Fresh') need the cue, or the query must
    be just the brand, so 'fresh glowing skin' is not read as brand Fresh.
    -> (query without the brand, brand or None)
    """
    nq = " " + _norm(q) + " "
    pairs = sorted(((a, b) for b in brands for a in _brand_aliases(b) if a),
                   key=lambda p: -len(p[0]))          # longest alias first
    for nb, b in pairs:
        starts = nq.startswith(f" {nb} ")
        cue = any(f" {c} {nb} " in nq for c in ("by", "from", "brand"))
        if not (starts or cue):
            continue
        rest = nq.replace(f" {nb} ", " ", 1).strip()
        rest = re.sub(r"^(?:by|from|brand)\s+|\s+(?:by|from|brand)$", "", rest)
        if starts and not cue and nb in AMBIGUOUS_BRANDS and rest:
            continue
        return (rest or nb), b
    return q, None


def parse_query(df, query):
    text, lo, hi = parse_price(query)
    text, brand = parse_brand(text, df["brand"].dropna().unique())
    return {"text": text, "min_price": lo, "max_price": hi, "brand": brand}


# ---------- ranker 2: highlights + ingredients keyword match ----------
_STOP = {"for", "the", "and", "with", "that", "best", "good", "something", "product", "products",
         "need", "want", "looking", "help", "from", "this", "are", "can", "get"}


def _tokens(text):
    out = []
    for t in re.findall(r"[a-z0-9]+", text.lower()):
        if t in _STOP or len(t) < 3:
            continue
        out.append(t[:-1] if len(t) > 3 and t.endswith("s") else t)
    return list(dict.fromkeys(out))


def field_search(df, text, k=50):
    """Products matching most query words; name and highlight matches rank higher."""
    toks = _tokens(text)
    if not toks:
        return []
    name = df["name"].fillna("").str.lower()
    high = df["highlights"].fillna("").str.lower()
    blob = name + " " + high + " " + df["ingredients"].fillna("").str.lower()
    hits = np.zeros(len(df))
    score = np.zeros(len(df))
    for t in toks:
        pat = r"\b" + re.escape(t)
        h = blob.str.contains(pat, regex=True).to_numpy()
        hits += h
        score += (h + 0.5 * name.str.contains(pat, regex=True).to_numpy()
                    + 0.25 * high.str.contains(pat, regex=True).to_numpy())
    idx = np.where(hits >= max(1, int(np.ceil(len(toks) * 0.6))))[0]
    if idx.size == 0:
        return []
    # ties are broken by a hash of the id, so table order no longer favours old products
    tie = pd.util.hash_pandas_object(df["product_id"], index=False).to_numpy()
    order = idx[np.lexsort((tie[idx], -score[idx]))][:k]
    return list(df["product_id"].iloc[order])


# ---------- ranker 3: semantic ----------
def semantic_search(df, E, text, k=50, model_name=DEFAULT_MODEL, min_sim=None):
    """[(product_id, cosine)] best first. Rows of E must line up with rows of df."""
    if E is None or not text.strip():
        return []
    sims = E @ embed_query(text, model_name)
    floor = SEM_MIN.get(model_name, 0.3) if min_sim is None else min_sim
    ids = df["product_id"].to_numpy()
    return [(ids[i], float(sims[i])) for i in np.argsort(-sims)[:k] if sims[i] >= floor]


def taste_vector(E, df, seeds):
    """Average embedding of the products a user liked / bought / rated well."""
    pos = {p: i for i, p in enumerate(df["product_id"])}
    rows = [pos[p] for p in seeds if p in pos]
    if not rows:
        return None
    v = E[rows].mean(axis=0)
    n = np.linalg.norm(v)
    return v / n if n else None


# ---------- the full pipeline ----------
def hybrid_search(df, E, query, n=20, exclude_ids=None, seeds=None, model_name=DEFAULT_MODEL):
    """
    Returns (product_ids best first, applied_filters dict). Applied prices are rupees.
    E: embeddings aligned with df rows, or None (then only the two keyword rankers run).
    exclude_ids: e.g. out-of-stock ids. seeds: the user's positively-rated product ids (light personal boost).
    """
    p = parse_query(df, query)
    applied = {k: p[k] for k in ("brand", "min_price", "max_price")}

    mask = np.ones(len(df), dtype=bool)
    if exclude_ids:
        mask &= ~df["product_id"].isin(exclude_ids).to_numpy()
    if p["brand"]:
        mask &= (df["brand"] == p["brand"]).to_numpy()
    price_inr = df[PRICE_COL] * INR_PER_USD
    if p["min_price"] is not None:
        mask &= (price_inr >= p["min_price"]).to_numpy()
    if p["max_price"] is not None:
        mask &= (price_inr <= p["max_price"]).to_numpy()
    idx = np.where(mask)[0]
    if idx.size == 0:
        return [], applied
    sub = df.iloc[idx]
    E_sub = E[idx] if E is not None else None
    text = p["text"]

    scores = {}

    def add(ids, w):
        for rank, pid in enumerate(ids, 1):
            scores[pid] = scores.get(pid, 0.0) + w / (RRF_K + rank)

    if text.strip():
        add(list(search(sub, text, 50)["product_id"]), W_NAME)
        add(field_search(sub, text, 50), W_FIELD)
        add([pid for pid, _ in semantic_search(sub, E_sub, text, 50, model_name)], W_SEM)

    if not scores:
        # Nothing matched. Only a filter-only query ("under ₹2000") with a known user can still be answered.
        if text.strip() or not seeds or E_sub is None:
            return [], applied
        scores = {pid: 1.0 for pid in sub["product_id"]}   # ordered purely by the personal boost below

    if seeds and E is not None:
        tv = taste_vector(E, df, seeds)
        if tv is not None:
            pos = {pid: i for i, pid in enumerate(df["product_id"])}
            cand = list(scores)
            rows = np.array([pos[pid] for pid in cand])
            has_vec = np.linalg.norm(E[rows], axis=1) > 0
            aff = E[rows] @ tv
            if has_vec.any():
                aff[~has_vec] = aff[has_vec].mean()     # unembedded products get a neutral boost
            span = aff.max() - aff.min()
            if span > 1e-9:
                aff = (aff - aff.min()) / span
                for pid, a in zip(cand, aff):
                    scores[pid] *= 1.0 + PERSONAL_BOOST * a

    return sorted(scores, key=scores.get, reverse=True)[:n], applied
