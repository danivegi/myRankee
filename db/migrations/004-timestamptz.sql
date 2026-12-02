-- Block 5, step 8: the 30 `timestamp without time zone` columns → `timestamptz`. The stored values are UTC
-- wall-clock times (database timezone UTC, confirmed 2026-12-02), so each is converted with AT TIME ZONE 'UTC':
-- the instant doesn't change. Legacy _deprecated_ tables/columns (step 7) are left alone.
-- Run the parts separately in the Supabase SQL editor, in order. Parts 1, 4a and 4b are read-only.
-- The web and the app work unchanged before, during (some tables converted, others not) and after.

-- ═══ 1. PRE-CHECK (read-only) ════════════════════════════════════════════════════════════════════

SHOW timezone;   -- must be UTC

-- 1a. The columns that will be converted (expected: exactly these 30, plus the _deprecated_ ones, which stay).
SELECT c.table_name, c.column_name, c.column_default,
       (xpath('/row/n/text()',
              query_to_xml(format('SELECT count(*) AS n FROM %I.%I', c.table_schema, c.table_name), false, true, '')
       ))[1]::text::bigint AS table_rows
FROM information_schema.columns c
WHERE c.table_schema = 'public' AND c.data_type = 'timestamp without time zone'
ORDER BY c.table_name LIKE '\_deprecated\_%', c.column_name LIKE '\_deprecated\_%', c.table_name, c.column_name;

-- 1b. Views depending on them (expected: none; a view would make ALTER … TYPE fail — cleanly).
SELECT DISTINCT v.oid::regclass AS dependent_view, d.refobjid::regclass AS on_table, a.attname AS on_column
FROM pg_depend d
JOIN pg_rewrite r ON r.oid = d.objid
JOIN pg_class v ON v.oid = r.ev_class
JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
JOIN information_schema.columns c
  ON c.table_schema = 'public' AND c.table_name = d.refobjid::regclass::text AND c.column_name = a.attname
WHERE d.classid = 'pg_rewrite'::regclass AND v.oid <> d.refobjid
  AND c.data_type = 'timestamp without time zone';

-- 1c. Spot check — run it now and again after part 2; every `epoch` must be identical.
--     (For a `timestamp` column, extract(epoch …) reads the value as UTC; for `timestamptz` it's the real
--     instant. Same numbers = nothing shifted.)
SELECT 'my user created_at' AS what, created_at::text AS value, extract(epoch FROM created_at)::numeric AS epoch
FROM public.users WHERE lower(username) = 'danivegi'
UNION ALL
SELECT 'my latest rating updated_at', r.updated_at::text, extract(epoch FROM r.updated_at)::numeric
FROM public.ratings r JOIN public.users u ON u.id = r.user_id
WHERE lower(u.username) = 'danivegi'
  AND r.updated_at = (SELECT max(r2.updated_at) FROM public.ratings r2 WHERE r2.user_id = u.id)
UNION ALL
SELECT 'latest review created_at', created_at::text, extract(epoch FROM created_at)::numeric
FROM (SELECT created_at FROM public.reviews ORDER BY created_at DESC LIMIT 1) x
UNION ALL
SELECT 'latest activity created_at', created_at::text, extract(epoch FROM created_at)::numeric
FROM (SELECT created_at FROM public.activity ORDER BY created_at DESC LIMIT 1) x
UNION ALL
SELECT 'latest notification created_at', created_at::text, extract(epoch FROM created_at)::numeric
FROM (SELECT created_at FROM public.notifications ORDER BY created_at DESC LIMIT 1) x;

-- ═══ 2. MIGRATION (four short transactions; run them one after the other) ═══════════════════════
-- Each ALTER … TYPE rewrites its table and rebuilds ALL of that table's indexes, under an ACCESS EXCLUSIVE
-- lock (milliseconds for these sizes; the largest table is game_translations, ~350 rows). lock_timeout aborts
-- the transaction instead of making requests wait. Rebuilt indexes include, among the ones the code needs:
-- idx_ratings_game, idx_ratings_updated, idx_reviews_game_created, idx_review_comments_review_created,
-- notifications_toggle_unique (if created), idx_backlog_game, idx_lists_user, idx_list_games_game,
-- idx_list_followers_list_created, idx_login_attempts_email/_ip, idx_reg_attempts_ip, idx_security_logs_user/_event,
-- idx_reports_status, reports_pending_unique, plus each table's primary/unique keys.
-- Defaults (CURRENT_TIMESTAMP / NOW()) need no change: they already produce a timestamptz.

-- T1 — Feed, ratings and reviews (7 columns)
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.ratings  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                            ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE public.reviews  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                            ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE public.review_comments ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE public.activity        ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE public.notifications   ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
COMMIT;

-- T2 — Library and lists (8 columns)
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.backlog  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                            ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE public.favorite_games     ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE public.favorite_games_top ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE public.lists      ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                              ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE public.list_games     ALTER COLUMN added_at   TYPE timestamptz USING added_at   AT TIME ZONE 'UTC';
ALTER TABLE public.list_followers ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
COMMIT;

-- T3 — Users, auth tokens, login/registration attempts, security log (9 columns)
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.users ALTER COLUMN created_at        TYPE timestamptz USING created_at        AT TIME ZONE 'UTC',
                         ALTER COLUMN terms_accepted_at TYPE timestamptz USING terms_accepted_at AT TIME ZONE 'UTC';
ALTER TABLE public.email_verifications ALTER COLUMN expires_at TYPE timestamptz USING expires_at AT TIME ZONE 'UTC',
                                       ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE public.password_resets     ALTER COLUMN expires_at TYPE timestamptz USING expires_at AT TIME ZONE 'UTC',
                                       ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE public.login_attempts        ALTER COLUMN attempted_at TYPE timestamptz USING attempted_at AT TIME ZONE 'UTC';
ALTER TABLE public.registration_attempts ALTER COLUMN created_at   TYPE timestamptz USING created_at   AT TIME ZONE 'UTC';
ALTER TABLE public.security_logs         ALTER COLUMN created_at   TYPE timestamptz USING created_at   AT TIME ZONE 'UTC';
COMMIT;

-- T4 — Moderation, profile extras, catalogue/caches (6 columns)
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.reports ALTER COLUMN created_at  TYPE timestamptz USING created_at  AT TIME ZONE 'UTC',
                           ALTER COLUMN reviewed_at TYPE timestamptz USING reviewed_at AT TIME ZONE 'UTC';
ALTER TABLE public.user_achievements ALTER COLUMN unlocked_at   TYPE timestamptz USING unlocked_at   AT TIME ZONE 'UTC';
ALTER TABLE public.user_social_links ALTER COLUMN created_at    TYPE timestamptz USING created_at    AT TIME ZONE 'UTC';
ALTER TABLE public.achievements      ALTER COLUMN created_at    TYPE timestamptz USING created_at    AT TIME ZONE 'UTC';
ALTER TABLE public.game_translations ALTER COLUMN translated_at TYPE timestamptz USING translated_at AT TIME ZONE 'UTC';
COMMIT;

-- ═══ 3. ROLLBACK (only if needed; same groups, back to timestamp in UTC) ══════════════════════════
-- BEGIN;
-- SET LOCAL lock_timeout = '5s';
-- ALTER TABLE public.ratings  ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC',
--                             ALTER COLUMN updated_at TYPE timestamp USING updated_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.reviews  ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC',
--                             ALTER COLUMN updated_at TYPE timestamp USING updated_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.review_comments ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.activity        ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.notifications   ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- COMMIT;
-- BEGIN;
-- SET LOCAL lock_timeout = '5s';
-- ALTER TABLE public.backlog  ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC',
--                             ALTER COLUMN updated_at TYPE timestamp USING updated_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.favorite_games     ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.favorite_games_top ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.lists      ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC',
--                               ALTER COLUMN updated_at TYPE timestamp USING updated_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.list_games     ALTER COLUMN added_at   TYPE timestamp USING added_at   AT TIME ZONE 'UTC';
-- ALTER TABLE public.list_followers ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- COMMIT;
-- BEGIN;
-- SET LOCAL lock_timeout = '5s';
-- ALTER TABLE public.users ALTER COLUMN created_at        TYPE timestamp USING created_at        AT TIME ZONE 'UTC',
--                          ALTER COLUMN terms_accepted_at TYPE timestamp USING terms_accepted_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.email_verifications ALTER COLUMN expires_at TYPE timestamp USING expires_at AT TIME ZONE 'UTC',
--                                        ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.password_resets     ALTER COLUMN expires_at TYPE timestamp USING expires_at AT TIME ZONE 'UTC',
--                                        ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.login_attempts        ALTER COLUMN attempted_at TYPE timestamp USING attempted_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.registration_attempts ALTER COLUMN created_at   TYPE timestamp USING created_at   AT TIME ZONE 'UTC';
-- ALTER TABLE public.security_logs         ALTER COLUMN created_at   TYPE timestamp USING created_at   AT TIME ZONE 'UTC';
-- COMMIT;
-- BEGIN;
-- SET LOCAL lock_timeout = '5s';
-- ALTER TABLE public.reports ALTER COLUMN created_at  TYPE timestamp USING created_at  AT TIME ZONE 'UTC',
--                            ALTER COLUMN reviewed_at TYPE timestamp USING reviewed_at AT TIME ZONE 'UTC';
-- ALTER TABLE public.user_achievements ALTER COLUMN unlocked_at   TYPE timestamp USING unlocked_at   AT TIME ZONE 'UTC';
-- ALTER TABLE public.user_social_links ALTER COLUMN created_at    TYPE timestamp USING created_at    AT TIME ZONE 'UTC';
-- ALTER TABLE public.achievements      ALTER COLUMN created_at    TYPE timestamp USING created_at    AT TIME ZONE 'UTC';
-- ALTER TABLE public.game_translations ALTER COLUMN translated_at TYPE timestamp USING translated_at AT TIME ZONE 'UTC';
-- COMMIT;

-- ═══ 4. VERIFICATION (read-only) ═════════════════════════════════════════════════════════════════

-- 4a. No `timestamp without time zone` left, except the _deprecated_ tables/columns (expected: only
--     _deprecated_followers.created_at, _deprecated_notification_preferences.updated_at,
--     users._deprecated_updated_at, review_comments._deprecated_updated_at — if step 7 ran; otherwise their old names).
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND data_type = 'timestamp without time zone'
ORDER BY 1, 2;

-- 4b. Run the spot check 1c again: same rows, same `epoch` values (the `value` text now ends in +00).
-- Then run db/check-schema.sql: it must return no rows.
