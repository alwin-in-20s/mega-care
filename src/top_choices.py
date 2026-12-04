"""Top choices: what Sephora customers love most / rate highest."""
import pandas as pd

SORT_OPTIONS = {
    "Most loved": "loves_count",
    "Top rated": "weighted_rating",
}


def add_weighted_rating(df: pd.DataFrame, min_votes_quantile: float = 0.5) -> pd.DataFrame:
    """
    Bayesian weighted rating: (v/(v+m))*R + (m/(v+m))*C
      R = product rating, v = its review count,
      C = mean rating over the catalog, m = review count at the given quantile.
    Stops a 5.0 from 3 reviews beating a 4.6 from thousands.
    """
    out = df.copy()
    v = out["reviews_count"].fillna(0).astype(float)
    R = out["rating"].astype(float)
    rated = out["rating"].notna()
    C = R[rated].mean()
    m = max(v[rated].quantile(min_votes_quantile), 1.0)
    out["weighted_rating"] = (v / (v + m)) * R + (m / (v + m)) * C
    out.loc[~rated, "weighted_rating"] = float("nan")
    return out


def top_choices(df: pd.DataFrame, sort_by: str = "Most loved", category: str = None, n: int = 12) -> pd.DataFrame:
    col = SORT_OPTIONS[sort_by]
    d = add_weighted_rating(df)
    if "is_out_of_stock" in d.columns:
        d = d[~d["is_out_of_stock"].fillna(False).astype(bool)]
    if category and category != "All":
        d = d[d["category"] == category]
    d = d.dropna(subset=[col])
    # tie-break by the other signal so ordering is stable
    tie = "loves_count" if col != "loves_count" else "weighted_rating"
    return d.sort_values([col, tie], ascending=False).head(n)