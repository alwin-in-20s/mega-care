ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_products_new_arrival
  ON products(is_new_arrival) WHERE is_new_arrival;