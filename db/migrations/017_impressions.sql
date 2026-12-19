CREATE TABLE IF NOT EXISTS impressions (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  product_id TEXT NOT NULL,
  source TEXT NOT NULL,          -- browse | for_you | routine | recommended
  view_id TEXT NOT NULL,         -- one page view, so a product counts once per view
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id, source, view_id)
);
CREATE INDEX IF NOT EXISTS idx_impr_product ON impressions(product_id);