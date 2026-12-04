import re
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel
from src import config
from src.database import engine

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

def similar_products(product_id, df, matrix, n=10):
    idx = df.index[df["product_id"] == product_id][0]
    sims = linear_kernel(matrix[idx], matrix).ravel()
    sims[idx] = -1                                   # exclude itself
    top = sims.argsort()[::-1][:n]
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