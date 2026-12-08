ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
-- two existing users registered with an email as their username
UPDATE users SET email = LOWER(username) WHERE email IS NULL AND username LIKE '%@%.%';
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (LOWER(email));