import re
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel
from src import config
from src.database import engine
from src.embeddings import DEFAULT_MODEL, load_embeddings

def _clean(s):
    return re.sub(r"[\[\]'\"]", "", str(s)) if pd.notna(s) else ""

def build(df: pd.DataFrame | None = None):
    if df is None:
        df = pd.read_sql("SELECT * FROM products", engine)
    df = df.reset_index(drop=True)
    text = (
        df["name"].fillna("") + " " + df["brand"].fillna("") + " " +
        df["category"].fillna("") + " " + df["subcategory"].fillna("") + " " +
        df["highlights"].map(_clean) + " " + df["ingredients"].map(_clean)
    )
    vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2),
                          min_df=2, max_df=0.5, max_features=20000)
    matrix = vec.fit_transform(text)
    config.MODELS_DIR.mkdir(exist_ok=True)
    joblib.dump(vec, config.MODELS_DIR / "tfidf_vectorizer.pkl")
    return df, matrix

_EMB = {"df": None, "E": None}

def _embeddings(df):
    if _EMB["df"] is not df or _EMB["E"] is None:   # reload only when the catalog changes
        _EMB["E"] = load_embeddings(df, DEFAULT_MODEL)
        _EMB["df"] = df
    return _EMB["E"]

def similar_products(product_id, df, matrix, n=10, max_per_brand=3):
    idx = np.flatnonzero(df["product_id"].to_numpy() == product_id)[0]
    E = _embeddings(df)
    if E is not None and np.linalg.norm(E[idx]) > 0:
        sims = E @ E[idx]
    else:                                            # fallback: TF-IDF
        sims = linear_kernel(matrix[idx], matrix).ravel()

    score = np.array(sims, dtype=float)
    if "product_type" in df.columns and pd.notna(df["product_type"].iloc[idx]):
        score += 2.0 * (df["product_type"] == df["product_type"].iloc[idx]).to_numpy()   # same type first

    names = df["name"].fillna("").str.lower().to_numpy()
    brands = df["brand"].fillna("").str.lower().to_numpy()
    seen, per_brand, top = {(brands[idx], names[idx])}, {}, []
    for i in np.argsort(-score):
        key = (brands[i], names[i])
        if i == idx or key in seen or per_brand.get(brands[i], 0) >= max_per_brand:
            continue
        seen.add(key)
        per_brand[brands[i]] = per_brand.get(brands[i], 0) + 1
        top.append(i)
        if len(top) == n:
            break

    out = df.iloc[top][["product_id", "name", "brand", "category", "subcategory"]].copy()
    out["similarity"] = sims[top]
    return out

def recommend_from_likes(liked_ids, df, matrix, n=10):
    idxs = df.index[df["product_id"].isin(liked_ids)]
    profile = np.asarray(matrix[idxs].mean(axis=0))  # average of liked products
    sims = linear_kernel(profile, matrix).ravel()
    sims[idxs] = -1                                  # drop already-liked
    top = sims.argsort()[::-1][:n]
    out = df.iloc[top][["product_id", "name", "brand", "category", "subcategory"]].copy()
    out["similarity"] = sims[top]
    return out