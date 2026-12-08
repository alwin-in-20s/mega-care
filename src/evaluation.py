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