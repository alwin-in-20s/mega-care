CREATE TABLE IF NOT EXISTS user_onboarding (
    user_id INTEGER PRIMARY KEY,
    status  TEXT NOT NULL CHECK (status IN ('skipped','done'))
);
-- existing users who already picked categories are done
INSERT INTO user_onboarding (user_id, status)
SELECT DISTINCT user_id, 'done' FROM user_categories
ON CONFLICT (user_id) DO NOTHING;