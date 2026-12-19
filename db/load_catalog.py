import sys
from pathlib import Path

import pandas as pd
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src import config

engine = create_engine(URL.create(
    "postgresql+psycopg2",
    username=config.DB_USER,
    password=config.DB_PASSWORD,
    host=config.DB_HOST,
    port=config.DB_PORT,
    database=config.DB_NAME,
))

df = pd.read_csv(config.CLEAN_CSV)
print("CSV rows:", df.shape)

with engine.begin() as conn:
    conn.execute(text("TRUNCATE products CASCADE"))

df.to_sql("products", engine, if_exists="append", index=False,
          method="multi", chunksize=500)

with engine.connect() as conn:
    print("DB rows:", conn.execute(text("SELECT COUNT(*) FROM products")).scalar())