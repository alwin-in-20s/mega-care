CREATE TABLE IF NOT EXISTS eval_runs (
    id         SERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    kind       TEXT  NOT NULL,
    params     JSONB NOT NULL DEFAULT '{}',
    metrics    JSONB NOT NULL
);