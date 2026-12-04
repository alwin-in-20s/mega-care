ALTER TABLE interactions ADD COLUMN IF NOT EXISTS value SMALLINT;  -- rating 1-5, NULL for like/purchase/view
ALTER TABLE interactions DROP CONSTRAINT IF EXISTS interactions_type_check;
ALTER TABLE interactions ADD CONSTRAINT interactions_type_check
    CHECK (type IN ('like', 'purchase', 'view', 'rating'));