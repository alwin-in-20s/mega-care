import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
from sqlalchemy import text
from src.database import engine

raw = pd.read_csv("data/raw/product_info.csv", usecols=["product_id", "tertiary_category"])
raw = raw.dropna(subset=["tertiary_category"])
rows = [{"p": r.product_id, "t": str(r.tertiary_category).strip()} for r in raw.itertuples()]
with engine.begin() as c:
    c.execute(text("UPDATE products SET product_type = :t WHERE product_id = :p"), rows)
    n = c.execute(text("SELECT COUNT(*) FROM products WHERE product_type IS NOT NULL")).scalar()
print(f"product_type filled for {n} products")