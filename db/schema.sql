-- myRankee database schema (PostgreSQL / Supabase).
--
-- The app never changes the schema at request time: every CREATE/ALTER lives here (and in later
-- migration files under db/migrations/), and is run by hand in the Supabase SQL editor BEFORE the code
-- that needs it is deployed. Everything is idempotent (IF NOT EXISTS), so the whole file can be re-run.
--
-- Origin of each part:
--   * Tables marked "created by the old ensure* helpers" are the exact SQL the code used to run on first
--     use (removed from the request path in the performance block). Production already has them.
--   * The core tables (users, ratings, reviews, lists…) were created by hand before this file existed.
--     Their columns were first reconstructed from the code and then corrected to production's (see
--     below); db/check-schema.sql verifies that what the code needs exists.
--   * Indexes and columns added later by hand-run migrations are at the end of each section.
--
-- Reconciled with production on 2026-12-02 (full information_schema dump; database timezone UTC): every
-- table's columns, types, nullability and defaults below are production's, and so are the VARCHAR lengths
-- and NUMERIC precision of the tables from `ratings` onwards (the earlier ones are shown as plain VARCHAR).
-- Not verified: CHECK constraints, unique/primary-key constraints (db/check-schema.sql verifies the ones the
-- code needs) and foreign-key ON DELETE rules.
-- Legacy objects unused by the code are NOT part of the tables below: see "Deprecated" at the end of the file.
-- Every timestamp is TIMESTAMPTZ (db/migrations/004-timestamptz.sql, block 5 step 8; until it runs, 30 of them are
-- still `timestamp without time zone` in production — UTC wall-clock values, converted with AT TIME ZONE 'UTC').

-- ─── Users & auth ────────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id                SERIAL PRIMARY KEY,
  nombre            VARCHAR(100) NOT NULL,
  apellido          VARCHAR(100) NOT NULL,
  username          VARCHAR(50)  NOT NULL UNIQUE,  -- the app/web validate 3–30 [A-Za-z0-9_]
  email             VARCHAR(255) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NOT NULL,
  avatar_url        TEXT,
  bio               TEXT,
  created_at        TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  email_verified    BOOLEAN DEFAULT false,
  terms_accepted_at TIMESTAMPTZ,
  age_confirmed     BOOLEAN DEFAULT false,
  is_suspended      BOOLEAN DEFAULT false,
  suspended_reason  TEXT,
  is_admin          BOOLEAN DEFAULT false,
  banner_url        TEXT,
  banner_position   INTEGER DEFAULT 50,            -- 0–100 = CSS object-position Y (0 top, 100 bottom)
  token_version     INTEGER NOT NULL DEFAULT 0
);

-- Created by the old ensureAuthTables (src/lib/init-auth.js).
CREATE TABLE IF NOT EXISTS email_verifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Pending email changes: users.email only changes when the link sent to the new address is opened.
-- Only a SHA-256 hash of the token is stored.
CREATE TABLE IF NOT EXISTS email_changes (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  new_email  VARCHAR(255) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_changes_user ON email_changes (user_id, created_at);

CREATE TABLE IF NOT EXISTS login_attempts (
  id           SERIAL PRIMARY KEY,
  email        VARCHAR(255) NOT NULL,
  ip_address   VARCHAR(45),
  successful   BOOLEAN DEFAULT false,
  attempted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON login_attempts (email, attempted_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip    ON login_attempts (ip_address, attempted_at);

CREATE TABLE IF NOT EXISTS security_logs (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  event_type VARCHAR(50) NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  metadata   JSONB,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_security_logs_user  ON security_logs (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_security_logs_event ON security_logs (event_type, created_at);

-- Created by the old ensureReportsTables (src/lib/init-reports.js).
CREATE TABLE IF NOT EXISTS registration_attempts (
  id         SERIAL PRIMARY KEY,
  ip_address VARCHAR(45) NOT NULL,
  email      VARCHAR(255),
  successful BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_reg_attempts_ip ON registration_attempts (ip_address, created_at);

-- ─── Games: ratings, reviews, comments, library ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS ratings (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  igdb_game_id INTEGER NOT NULL,
  score        NUMERIC(3,1) NOT NULL,              -- 0–5 in 0.5 steps
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, igdb_game_id)                   -- POST /api/ratings upserts on it
);
CREATE INDEX IF NOT EXISTS idx_ratings_game    ON ratings (igdb_game_id);
CREATE INDEX IF NOT EXISTS idx_ratings_updated ON ratings (updated_at);

CREATE TABLE IF NOT EXISTS reviews (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER REFERENCES users(id) ON DELETE CASCADE,
  igdb_game_id   INTEGER NOT NULL,
  content        TEXT NOT NULL,
  created_at     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  comments_count INTEGER DEFAULT 0,                -- kept in sync by the comment routes
  shares_count   INTEGER NOT NULL DEFAULT 0,       -- POST /api/reviews/:id/share
  UNIQUE (user_id, igdb_game_id)                   -- one review per user and game (server upsert)
);
CREATE INDEX IF NOT EXISTS idx_reviews_game_created ON reviews (igdb_game_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS review_likes (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, review_id)                 -- the like toggle relies on it (no id/created_at in production)
);
CREATE INDEX IF NOT EXISTS idx_review_likes_review ON review_likes (review_id);

-- Created by the old ensureCommentsTables (src/lib/comments.js).
CREATE TABLE IF NOT EXISTS review_comments (
  id         SERIAL PRIMARY KEY,
  review_id  INTEGER REFERENCES reviews(id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_review_comments_review_created ON review_comments (review_id, created_at, id);

CREATE TABLE IF NOT EXISTS backlog (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  igdb_game_id INTEGER NOT NULL,
  status       VARCHAR,                            -- jugado | jugando | pendiente
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, igdb_game_id)
);
CREATE INDEX IF NOT EXISTS idx_backlog_game ON backlog (igdb_game_id);

CREATE TABLE IF NOT EXISTS favorite_games (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  igdb_game_id INTEGER NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, igdb_game_id)
);

-- Profile Top 5: upsert by position.
CREATE TABLE IF NOT EXISTS favorite_games_top (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  igdb_game_id INTEGER NOT NULL,
  position     SMALLINT NOT NULL,                  -- 1–5 (a CHECK, if any, isn't verified)
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, position)
);

-- Feed activity (rating / review / backlog events, merged per user + game).
CREATE TABLE IF NOT EXISTS activity (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type         VARCHAR NOT NULL,
  igdb_game_id INTEGER NOT NULL,
  metadata     JSONB,
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Created by the old ensureTable (src/lib/game-translations.js): Spanish synopsis cache.
CREATE TABLE IF NOT EXISTS game_translations (
  igdb_game_id     INTEGER PRIMARY KEY,
  summary_es       TEXT,
  summary_original TEXT,
  translated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ─── Social: follows, blocks, social links ──────────────────────────────────────────────────────

-- Created by the old ensureFollowsTable (src/lib/init-follows.js).
CREATE TABLE IF NOT EXISTS follows (
  id          SERIAL PRIMARY KEY,
  follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followed_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (follower_id, followed_id)
);

-- Created by the old ensureBlocksTable (src/lib/blocks.js).
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT user_blocks_no_self CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON user_blocks (blocked_id, blocker_id);

CREATE TABLE IF NOT EXISTS user_social_links (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  platform   VARCHAR(50) NOT NULL,
  url        TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,  -- set on insert; not read by the code
  UNIQUE (user_id, platform)
);

-- ─── Lists ──────────────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS lists (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title           VARCHAR NOT NULL,
  description     TEXT,
  is_public       BOOLEAN DEFAULT true,
  followers_count INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_lists_user ON lists (user_id);

CREATE TABLE IF NOT EXISTS list_games (
  id           SERIAL PRIMARY KEY,
  list_id      INTEGER REFERENCES lists(id) ON DELETE CASCADE,
  igdb_game_id INTEGER NOT NULL,
  added_at     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (list_id, igdb_game_id)                   -- 409 "El juego ya está en la lista"
);
CREATE INDEX IF NOT EXISTS idx_list_games_game ON list_games (igdb_game_id);

CREATE TABLE IF NOT EXISTS list_followers (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_id    INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, list_id)                   -- no id column in production; key constraint not verified
);
-- (list_id, created_at) also serves every list_id-only lookup; the old idx_list_followers_list (list_id) was
-- dropped in production as redundant.
CREATE INDEX IF NOT EXISTS idx_list_followers_list_created ON list_followers (list_id, created_at);

-- ─── Notifications ──────────────────────────────────────────────────────────────────────────────

-- Created by the old ensureNotificationsTable (src/lib/init-notifications.js).
CREATE TABLE IF NOT EXISTS notifications (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  from_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type         VARCHAR NOT NULL,
  entity_id    INTEGER,
  entity_name  VARCHAR,
  read         BOOLEAN DEFAULT false,
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
-- One like/follow/list_follow notification per recipient + sender + target (toggling doesn't spam).
-- createNotification() already avoids duplicates with INSERT … WHERE NOT EXISTS; this index closes the race
-- between two concurrent requests (the code treats its 23505 as "already there"). No ON CONFLICT depends on it.
-- COALESCE: follow notifications have entity_id NULL, and NULLs never collide in a unique index.
-- Remove existing duplicates first (see db/migrations/001-notifications-toggle-unique.sql). In production,
-- create it with CREATE UNIQUE INDEX CONCURRENTLY, on its own (not inside a transaction).
CREATE UNIQUE INDEX IF NOT EXISTS notifications_toggle_unique
  ON notifications (user_id, from_user_id, type, COALESCE(entity_id, 0))
  WHERE type IN ('like', 'follow', 'list_follow');

-- Created by the old ensureNotificationPreferencesTable / the preferences route's ensureTable.
CREATE TABLE IF NOT EXISTS user_notification_preferences (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}',
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Achievements ───────────────────────────────────────────────────────────────────────────────

-- Created by the old ensureAchievementsTable (src/lib/achievements.js). The catalogue rows are data:
-- seedAchievements() inserts missing codes (ON CONFLICT (code) DO NOTHING).
CREATE TABLE IF NOT EXISTS achievements (
  id                SERIAL PRIMARY KEY,
  code              VARCHAR NOT NULL UNIQUE,
  title             VARCHAR NOT NULL,
  description       TEXT NOT NULL,
  tier              VARCHAR NOT NULL,
  requirement_type  VARCHAR NOT NULL,
  requirement_value INTEGER NOT NULL,
  is_secret         BOOLEAN DEFAULT false,
  created_at        TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id INTEGER NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  unlocked_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, achievement_id)            -- no id column in production
);

-- ─── Moderation ─────────────────────────────────────────────────────────────────────────────────

-- Created by the old ensureReportsTables (src/lib/init-reports.js).
CREATE TABLE IF NOT EXISTS reports (
  id           SERIAL PRIMARY KEY,
  reporter_id  INTEGER REFERENCES users(id) ON DELETE CASCADE,
  target_type  VARCHAR(20) NOT NULL,               -- review | comment | list | user
  target_id    INTEGER NOT NULL,
  reason       VARCHAR(50) NOT NULL,
  description  TEXT,
  status       VARCHAR(20) DEFAULT 'pending',
  reviewed_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  action_taken VARCHAR(50)
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status, created_at DESC);
-- One PENDING report per reporter and target: once reviewed, the same user can report it again.
CREATE UNIQUE INDEX IF NOT EXISTS reports_pending_unique
  ON reports (reporter_id, target_type, target_id)
  WHERE status = 'pending';

-- ─── Rate limiting ──────────────────────────────────────────────────────────────────────────────

-- Shared limiter (src/lib/rate-limit.js → checkSharedRateLimit; db/migrations/002-rate-limits.sql): one row per
-- limiter key and fixed window, incremented atomically. Rows older than 3 hours are deleted by ~1% of the calls.
CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER     NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start ON rate_limits (window_start);

-- ─── Push notifications (Android app) ───────────────────────────────────────────────────────────

-- db/migrations/006-push-tokens.sql. One row per device (Expo push token), upserted by token on sign-in
-- (POST /api/push-tokens), removed on logout, token-version bump, DeviceNotRegistered or 60 days unseen.
CREATE TABLE IF NOT EXISTS push_tokens (
  id           SERIAL      PRIMARY KEY,
  user_id      INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token        TEXT        NOT NULL UNIQUE,
  platform     VARCHAR(10) NOT NULL CHECK (platform IN ('android', 'ios')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens (user_id);

-- Expo push tickets awaiting their receipt (checked ≥ 15 min after sending; deleted after 24 h).
CREATE TABLE IF NOT EXISTS push_tickets (
  ticket_id  TEXT        PRIMARY KEY,
  token      TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_tickets_created ON push_tickets (created_at);

-- RLS on, no policies: the server's role bypasses it and the Data API is disabled.
ALTER TABLE push_tokens  ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tickets ENABLE ROW LEVEL SECURITY;

-- ─── Deprecated (block 5, step 7 — db/migrations/003-deprecate-legacy.sql) ──────────────────────
-- Unused by the web and the app. Renamed in production with the _deprecated_ prefix (instant, reversible), to
-- be exported and dropped after 2026-12-30 (docs/block5-plan.md, step 7). Not created by this file.
--   table  _deprecated_followers                (was followers: follower_id, following_id, created_at; 0 rows)
--   table  _deprecated_notification_preferences (was notification_preferences: likes/comments/followers_enabled,
--                                                updated_at; 6 rows — replaced by user_notification_preferences)
--   column achievements._deprecated_icon        (was icon, VARCHAR NOT NULL → made nullable: badge images come
--                                                from achievement-images.js, and the NOT NULL would make a new
--                                                achievement's insert fail)
--   column reviews._deprecated_likes_count      (was likes_count: never updated; the API counts review_likes)
--   column users._deprecated_updated_at         (was updated_at: never written after signup)
--   column review_comments._deprecated_updated_at (was updated_at: comments can't be edited)
