-- Shared rate limiter (src/lib/rate-limit.js → checkSharedRateLimit). Run in the Supabase SQL editor BEFORE
-- deploying the code that uses it. Idempotent; creating an empty table takes no lock on anything else.
--
-- One row per limiter key (e.g. "auth:login:<ip>", "write:user:<id>") and fixed window start; the code
-- increments it atomically (INSERT … ON CONFLICT DO UPDATE … RETURNING) and estimates a sliding window from
-- this row and the previous window's. Rows older than 3 hours are deleted by ~1% of the limiter calls.

CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER     NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);

-- For the cleanup (DELETE … WHERE window_start < NOW() - INTERVAL '3 hours').
CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start ON rate_limits (window_start);

-- Check (read-only): both should return one row.
SELECT to_regclass('public.rate_limits') AS rate_limits_table,
       to_regclass('public.idx_rate_limits_window_start') AS cleanup_index;
