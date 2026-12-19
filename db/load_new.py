import os, pathlib
import pandas as pd
from dotenv import load_dotenv

try:
    import psycopg2 as pg
except ImportError:
    import psycopg as pg

load_dotenv()
ROOT = pathlib.Path(__file__).resolve().parents[1]
df = pd.read_csv(ROOT / "data" / "processed" / "new_products_clean.csv")

conn = pg.connect(os.getenv("DATABASE_URL"))
cur = conn.cursor()
cur.execute("SELECT product_id FROM products")
existing = {r[0] for r in cur.fetchall()}
df = df[~df["product_id"].isin(existing)]
print("new products to insert:", len(df))


def clean(v):
    return None if pd.isna(v) else v


rows = []
for r in df.itertuples(index=False):
    rows.append((
        r.product_id, r.product_name, clean(r.brand_name),
        "Skincare", clean(r.secondary_category),
        clean(r.ingredients), clean(r.highlights),
        clean(r.price_usd), clean(r.rating),
        int(r.reviews) if pd.notna(r.reviews) else None,
        clean(r.image_url), clean(r.tertiary_category),
    ))

cur.executemany("""
    INSERT INTO products
      (product_id, name, brand, category, subcategory, ingredients, highlights,
       price_usd, rating, reviews_count, image_url, product_type,
       is_new, is_limited_edition, is_out_of_stock, is_sephora_exclusive,
       is_online_only, is_new_arrival, arrived_at)
    VALUES
      (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,
       FALSE, FALSE, FALSE, FALSE, FALSE, TRUE, now())
""", rows)
conn.commit()

cur.execute("SELECT COUNT(*) FROM products")
print("inserted:", len(rows), "| total in DB now:", cur.fetchone()[0])
cur.execute("""SELECT product_type, COUNT(*) FROM products
               WHERE is_new_arrival GROUP BY 1 ORDER BY 2 DESC""")
for t, n in cur.fetchall():
    print(" ", t, n)
conn.close()

import pandas as pd
from sqlalchemy import text as sql
from src.database import engine
from src.embeddings import sync_embeddings
from src import content_model

d = pd.read_sql(sql("SELECT * FROM products"), engine)
n = sync_embeddings(d)
content_model.build()   # refits TF-IDF
print(f"Embeddings synced ({n} new/changed), TF-IDF rebuilt")