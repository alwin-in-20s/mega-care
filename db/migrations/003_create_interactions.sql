CREATE TABLE IF NOT EXISTS interactions (
  id         SERIAL PRIMARY KEY,
  user_id    INT REFERENCES users(user_id),
  product_id TEXT REFERENCES products(product_id),
  type       TEXT CHECK (type IN ('like','purchase','view')),
  created_at TIMESTAMP DEFAULT now(),
  UNIQUE (user_id, product_id, type)
);