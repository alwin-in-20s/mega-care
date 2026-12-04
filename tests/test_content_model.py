from src.popularity import load_products
from src.content_model import build, similar_products, recommend_from_likes

def test_similar_products():
    df, matrix = build(load_products())
    pid = df.iloc[0]["product_id"]
    out = similar_products(pid, df, matrix, n=5)
    assert len(out) == 5
    assert pid not in out["product_id"].values
    assert (out["category"] == df.iloc[0]["category"]).mean() >= 0.6

def test_recommend_from_likes_excludes_liked():
    df, matrix = build(load_products())
    liked = df["product_id"].iloc[:3].tolist()
    out = recommend_from_likes(liked, df, matrix, n=5)
    assert not set(liked) & set(out["product_id"])