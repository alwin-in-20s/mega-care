import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pandas as pd
from src.database import engine

q = lambda s: pd.read_sql(s, engine)

print(q("SELECT COUNT(*) AS n FROM products"))                      # expect 2002
print(q("SELECT COUNT(DISTINCT product_id) AS uniq FROM products")) # must equal n
print(q("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='products'"))
df = q("SELECT * FROM products")
print(df.isna().sum()[lambda s: s > 0])                             # nulls per column
print(df[["rating", "reviews_count", "loves_count", "price_usd"]].describe())
print(df["category"].value_counts().head(10))