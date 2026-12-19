import numpy as np
import pandas as pd

# (query, kind, fields to check, any-of terms that make a product relevant)
SEARCH_QUERIES = [
    ("the ordinary niacinamide", "brand/name", ["brand"], ["ordinary"]),
    ("cerave moisturizer", "brand/name", ["brand"], ["cerave"]),
    ("drunk elephant", "brand/name", ["brand"], ["drunk elephant"]),
    ("retinol", "ingredient", ["ingredients"], ["retinol", "retinal"]),
    ("hyaluronic acid serum", "ingredient", ["ingredients"], ["hyaluron"]),
    ("vitamin c", "ingredient", ["ingredients"], ["ascorb"]),
    ("salicylic acid cleanser", "ingredient", ["ingredients"], ["salicylic"]),
    ("ceramide cream", "ingredient", ["ingredients"], ["ceramide"]),
    ("niacinamide", "ingredient", ["ingredients"], ["niacinamide"]),
    ("squalane", "ingredient", ["ingredients"], ["squalane"]),
    ("something for dry flaky skin", "concern", ["highlights", "name", "subcategory"], ["hydrat", "moistur", "dryness", "dehydrat", "nourish"]),
    ("help with acne breakouts", "concern", ["highlights", "name", "subcategory"], ["acne", "blemish", "clarif", "pore"]),
    ("dark spots and uneven tone", "concern", ["highlights", "name", "subcategory"], ["brighten", "dark spot", "hyperpigment", "tone", "radiance"]),
    ("anti aging wrinkles", "concern", ["highlights", "name", "subcategory"], ["anti-aging", "firm", "wrinkle", "fine line"]),
    ("soothe red irritated skin", "concern", ["highlights", "name", "subcategory"], ["sooth", "sensitive", "calm", "redness"]),
    ("protect from sun", "concern", ["name", "subcategory"], ["sunscreen", "spf", "sun"]),
    ("remove makeup", "concern", ["name", "subcategory"], ["makeup remover", "micellar", "cleansing oil", "cleansing balm", "cleanser"]),
    ("shrink pores", "concern", ["highlights", "name", "subcategory"], ["pore", "mattif", "clay"]),
    ("face wash", "vague", ["name", "subcategory"], ["cleanser", "face wash", "cleansing"]),
    ("night cream", "vague", ["name", "subcategory"], ["night", "moisturizer"]),
    ("eye puffiness", "vague", ["name", "subcategory", "highlights"], ["eye"]),
    ("gentle for sensitive skin", "vague", ["highlights", "name"], ["sensitive", "gentle"]),
]
NONSENSE = ["asdfgh", "pizza recipe", "car insurance", "football scores"]
PARSE_SAMPLES = ["serum under ₹2500", "the ordinary niacinamide", "moisturizer between ₹1500 and ₹3500",
                 "30 ml cleanser", "fresh glowing skin", "retinol serum by paula's choice"]


def _text(row, fields):
    return " ".join("" if pd.isna(row[f]) else str(row[f]) for f in fields).lower()


def run_search_eval(model_names=None):
    from sqlalchemy import text as sql
    from src.database import engine
    from src.embeddings import DEFAULT_MODEL, load_embeddings
    from src.search import search, field_search, semantic_search, hybrid_search, parse_query

    model_names = model_names or [DEFAULT_MODEL, "sentence-transformers/all-MiniLM-L6-v2"]
    df = pd.read_sql(sql("SELECT * FROM products"), engine)

    print("\n== Query parsing ==")
    for s in PARSE_SAMPLES:
        print(f"{s!r:45} -> {parse_query(df, s)}")

    relevant = {}
    for q, kind, fields, terms in SEARCH_QUERIES:
        rel = {r["product_id"] for _, r in df.iterrows() if any(t in _text(r, fields) for t in terms)}
        if rel:
            relevant[q] = rel
        else:
            print(f"WARNING: no product in the catalog is relevant to {q!r}; edit its judge terms. Skipped.")
    queries = [x for x in SEARCH_QUERIES if x[0] in relevant]

    def score(ids, rel, k=10):
        hits = sum(i in rel for i in ids[:k])
        return hits / k, float(hits > 0)

    for model_name in model_names:
        E = load_embeddings(df, model_name)
        if E is None:
            continue
        rankers = {
            "keyword (current)": lambda q: list(search(df, q, 10)["product_id"]),
            "fields only": lambda q: field_search(df, q, 10),
            "semantic only": lambda q: [p for p, _ in semantic_search(df, E, q, 10, model_name)],
            "HYBRID": lambda q: hybrid_search(df, E, q, 10, model_name=model_name)[0],
        }
        rows = []
        for q, kind, _, _ in queries:
            for name, fn in rankers.items():
                p10, hit = score(fn(q), relevant[q])
                rows.append({"kind": kind, "ranker": name, "P@10": p10, "Hit@10": hit})
        res = pd.DataFrame(rows)
        print(f"\n== {model_name} ==")
        print(res.pivot_table(index="kind", columns="ranker", values="P@10").round(2).to_string())
        print("\nOverall:")
        print(res.groupby("ranker")[["P@10", "Hit@10"]].mean().round(2).to_string())

        print("\nTop semantic similarity (no floor). Choose SEM_MIN above the nonsense values and below the real ones:")
        for q in [x[0] for x in queries] + NONSENSE:
            top = semantic_search(df, E, q, 1, model_name, min_sim=-1)
            print(f"  {q!r:35} {top[0][1]:.3f}" if top else f"  {q!r:35} -")

        print("\nSample top-3 (hybrid):")
        names = df.set_index("product_id")["name"]
        for q in ["something for dry flaky skin", "dark spots and uneven tone", "eye puffiness", "serum under $30"]:
            ids, applied = hybrid_search(df, E, q, 3, model_name=model_name)
            print(f"  {q!r}: {[names[i] for i in ids]}  {applied}")

NEW_QUERIES = [
    ("toner for oily skin", "new-type", ["product_type"], ["toner"]),
    ("face sunscreen", "new-type", ["product_type"], ["face sunscreen"]),
    ("body sunscreen", "new-type", ["product_type"], ["body sunscreen"]),
    ("acne spot treatment", "new-type", ["product_type"], ["blemish"]),
    ("under eye mask", "new-type", ["product_type"], ["eye mask"]),
    ("hydrating face mist", "new-type", ["product_type"], ["mist"]),
    ("sunscreen under ₹3000", "new-type", ["product_type"], ["sunscreen"]),
]


def tune_search(model_names=None):
    from itertools import product
    from sqlalchemy import text as sql
    from src.database import engine
    from src.embeddings import DEFAULT_MODEL, load_embeddings
    from src.search import (search, field_search, semantic_search, parse_query,
                            SEM_MIN, W_NAME, W_FIELD, RRF_K, PRICE_COL, INR_PER_USD)

    MINI = "sentence-transformers/all-MiniLM-L6-v2"
    df = pd.read_sql(sql("SELECT * FROM products"), engine)
    new_ids = set(df.loc[df["is_new_arrival"].fillna(False).astype(bool), "product_id"])
    price = df[PRICE_COL] * INR_PER_USD

    judged = []
    for q, kind, fields, terms in SEARCH_QUERIES + NEW_QUERIES:
        rel = {r["product_id"] for _, r in df.iterrows() if any(t in _text(r, fields) for t in terms)}
        p = parse_query(df, q)
        mask = np.ones(len(df), dtype=bool)
        if p["brand"]:
            mask &= (df["brand"] == p["brand"]).to_numpy()
        if p["min_price"] is not None:
            mask &= (price >= p["min_price"]).to_numpy()
        if p["max_price"] is not None:
            mask &= (price <= p["max_price"]).to_numpy()
        rel &= set(df.loc[mask, "product_id"])
        if rel:
            judged.append((q, kind, rel, mask, p["text"]))
        else:
            print(f"Skipped (nothing relevant in catalog): {q!r}")
    for q in NONSENSE:
        judged.append((q, "nonsense", set(), np.ones(len(df), dtype=bool), q))

    for model in model_names or [DEFAULT_MODEL, MINI]:
        E = load_embeddings(df, model)
        if E is None:
            print(f"{model} skipped: build its embeddings first")
            continue

        cache = []
        for q, kind, rel, mask, t in judged:
            sub, E_sub = df[mask], E[mask]
            cache.append((q, kind, rel,
                          list(search(sub, t, 50)["product_id"]),
                          field_search(sub, t, 50),
                          semantic_search(sub, E_sub, t, 50, model, min_sim=-1)))

        def run(floor, wn, wf):
            rows = []
            for q, kind, rel, names, fld, sem in cache:
                s = {}
                for ids, w in ((names, wn), (fld, wf), ([i for i, v in sem if v >= floor], 1.0)):
                    for rank, pid in enumerate(ids, 1):
                        s[pid] = s.get(pid, 0.0) + w / (RRF_K + rank)
                top = sorted(s, key=s.get, reverse=True)[:10]
                if kind == "nonsense":
                    rows.append({"q": q, "kind": kind, "bad": float(bool(top))})
                    continue
                first = next((r for r, i in enumerate(top, 1) if i in rel), 0)
                rows.append({"q": q, "kind": kind,
                             "P": sum(i in rel for i in top) / min(10, len(rel)),
                             "MRR": 1 / first if first else 0.0,
                             "New": float(any(i in rel and i in new_ids for i in top))
                                    if rel & new_ids else np.nan})
            return pd.DataFrame(rows)

        def summary(cfg):
            r = run(*cfg)
            return (int(r["bad"].sum()), r["P"].mean(), r["MRR"].mean(), r["New"].mean(), r)

        floors = [0.58, 0.60, 0.61, 0.63, 0.65, 0.67] if "bge" in model else [0.20, 0.25, 0.30, 0.35, 0.40]
        results = {c: summary(c) for c in product(floors, [0.5, 1.0, 1.5, 2.0], [0.3, 0.6, 1.0])}
        best = max(results, key=lambda c: (-results[c][0], results[c][1], results[c][2], results[c][3]))
        current = (SEM_MIN.get(model, 0.3), W_NAME, W_FIELD)

        print(f"\n== {model} ==")
        for label, cfg in (("current", current), ("best", best)):
            bad, p, mrr, new, r = results.get(cfg) or summary(cfg)
            print(f"{label:8} SEM_MIN={cfg[0]} W_NAME={cfg[1]} W_FIELD={cfg[2]} | "
                  f"P@10={p:.3f} MRR={mrr:.3f} New@10={new:.3f} nonsense_with_results={bad}")
        r = results[best][4]
        r = r[r["kind"] != "nonsense"]
        print(r.groupby("kind")[["P", "MRR", "New"]].mean().round(3).to_string())
        print("Weakest queries:")
        print(r.nsmallest(6, "P")[["q", "P", "MRR"]].to_string(index=False))


def compare_similar(k=12):
    import re
    from sqlalchemy import text as sql
    from sklearn.metrics.pairwise import linear_kernel
    from src.database import engine
    from src.embeddings import DEFAULT_MODEL, load_embeddings
    from src.content_model import build

    df = pd.read_sql(sql("SELECT * FROM products"), engine)
    df, matrix = build(df)
    E = load_embeddings(df, DEFAULT_MODEL)
    tf, emb = linear_kernel(matrix), E @ E.T
    methods = {"TF-IDF": tf, "Embeddings": emb, "Blend 50/50": (tf + emb) / 2}

    ings = [{x.strip() for x in re.sub(r"[\[\]'\"]", "", str(s)).lower().split(",") if x.strip()}
            if pd.notna(s) else set() for s in df["ingredients"]]
    types, brands = df["product_type"].to_numpy(), df["brand"].to_numpy()
    has_vec = np.linalg.norm(E, axis=1) > 0
    rows = np.where(df["product_type"].notna().to_numpy() & has_vec)[0]
    print(f"Products tested: {len(rows)} | without embeddings: {int((~has_vec).sum())}")

    def top(S, i, n):
        s = S[i].copy()
        s[i] = -np.inf
        return np.argsort(-s)[:n]

    out = {}
    for name, S in methods.items():
        same_type, overlap, same_brand = [], [], []
        for i in rows:
            nb = top(S, i, k)
            same_type.append(np.mean(types[nb] == types[i]))
            same_brand.append(np.mean(brands[nb] == brands[i]))
            if ings[i]:
                overlap.append(np.mean([len(ings[i] & ings[j]) / len(ings[i] | ings[j]) for j in nb]))
        out[name] = {"same type": np.mean(same_type), "ingredient overlap": np.mean(overlap),
                     "same brand": np.mean(same_brand)}
    print(pd.DataFrame(out).T.round(3).to_string())

    for t in ["Face Sunscreen", "Toners", "Face Serums"]:
        i = np.where(types == t)[0][0]
        print(f"\n{df['name'].iloc[i]} [{t}]")
        for name in ("TF-IDF", "Embeddings"):
            print(f"  {name}: {[df['name'].iloc[j] for j in top(methods[name], i, 5)]}")