CREATE TABLE IF NOT EXISTS user_categories (
  user_id  INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  category TEXT    NOT NULL,
  PRIMARY KEY (user_id, category)
);