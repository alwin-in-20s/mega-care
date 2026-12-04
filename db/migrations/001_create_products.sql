CREATE TABLE IF NOT EXISTS products (
  product_id    TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  brand         TEXT,
  category      TEXT,
  subcategory   TEXT,
  ingredients   TEXT,
  highlights    TEXT,
  price_usd     NUMERIC,
  rating        NUMERIC,
  loves_count   INT,
  reviews_count INT
);