-- Push notifications for the Android app (src/lib/push.js, src/app/api/push-tokens/route.js). Run in the Supabase
-- SQL editor BEFORE deploying the code that uses it. Idempotent; it only creates two new, empty tables (no lock on
-- anything else).
--
-- push_tokens: one row per device (Expo push token "ExponentPushToken[…]"). The app registers it after sign-in
-- (POST /api/push-tokens, upsert by token: a device that signs in with another account moves to that user) and
-- removes it on logout (DELETE). The server deletes the user's tokens when the token version is bumped (password
-- change/reset, "cerrar sesión en todos"), when Expo answers DeviceNotRegistered and when unseen for 60 days.
-- Account deletion removes them too (ON DELETE CASCADE + an explicit DELETE in the route).
--
-- push_tickets: the ticket ids Expo returns for each sent message, kept until their receipt is checked
-- (≥ 15 minutes later; Expo keeps receipts for 24 hours) to detect devices that no longer accept notifications.
-- Rows older than 24 hours are deleted.
--
-- Row level security is enabled on both, with no policies, like the other tables: the server connects with its own
-- role (which bypasses RLS) and Supabase's Data API is disabled, so nothing else can read them.

CREATE TABLE IF NOT EXISTS push_tokens (
  id           SERIAL      PRIMARY KEY,
  user_id      INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token        TEXT        NOT NULL UNIQUE,
  platform     VARCHAR(10) NOT NULL CHECK (platform IN ('android', 'ios')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens (user_id);

CREATE TABLE IF NOT EXISTS push_tickets (
  ticket_id  TEXT        PRIMARY KEY,
  token      TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_tickets_created ON push_tickets (created_at);

ALTER TABLE push_tokens  ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tickets ENABLE ROW LEVEL SECURITY;

-- Check (read-only): two rows, both with rls_enabled = true.
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('push_tokens', 'push_tickets')
ORDER BY 1;
