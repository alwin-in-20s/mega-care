import os
import pandas as pd
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

load_dotenv()

url = URL.create(
    "postgresql+psycopg2",
    username=os.getenv("DB_USER"),
    password=os.getenv("DB_PASSWORD"),
    host=os.getenv("DB_HOST"),
    port=int(os.getenv("DB_PORT")),
    database=os.getenv("DB_NAME"),
)
engine = create_engine(url)

df = pd.read_csv("data/processed/products_clean.csv")
print("CSV rows:", df.shape)

with engine.begin() as conn:
    conn.execute(text("TRUNCATE products CASCADE"))

df.to_sql("products", engine, if_exists="append", index=False,
          method="multi", chunksize=500)

with engine.connect() as conn:
    print("DB rows:", conn.execute(text("SELECT COUNT(*) FROM products")).scalar())