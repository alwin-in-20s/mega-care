import pandas as pd
from src.database import engine

def add_popularity(df: pd.DataFrame, m_quantile: float = 0.60) -> pd.DataFrame:
    df = df.copy()
    C = df["rating"].mean()
    R = df["rating"].fillna(C)
    v = df["reviews_count"].fillna(0)
    m = v.quantile(m_quantile)
    df["popularity"] = (v / (v + m)) * R + (m / (v + m)) * C
    return df

def load_products() -> pd.DataFrame:
    df = pd.read_sql("SELECT * FROM products", engine)
    return add_popularity(df).reset_index(drop=True)

def top_popular(df: pd.DataFrame, n: int = 20, category: str | None = None) -> pd.DataFrame:
    if category:
        df = df[df["category"] == category]
    return df.sort_values("popularity", ascending=False).head(n)