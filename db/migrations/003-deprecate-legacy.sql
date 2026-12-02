-- Block 5, step 7: legacy tables and columns that no code reads or writes (web or app).
--   tables:  followers, notification_preferences
--   columns: achievements.icon, reviews.likes_count, users.updated_at, review_comments.updated_at
-- Step A (this file): rename to _deprecated_* — instant and reversible. Step B (after 2026-12-30, see
-- docs/block5-plan.md): export, then drop.
-- Run the parts separately in the Supabase SQL editor, in order. Parts 1 and 4 are read-only.

-- ═══ 1. PRE-CHECKS (read-only) ═══════════════════════════════════════════════════════════════════

-- 1a. Rows / values that would go away later (expected: followers 0, notification_preferences 6,
--     icon values 23, likes_count non-zero = whatever is stale, the two updated_at = how often they differ).
SELECT 'followers: rows' AS what, count(*) AS n FROM public.followers
UNION ALL SELECT 'notification_preferences: rows', count(*) FROM public.notification_preferences
UNION ALL SELECT 'achievements.icon: non-null', count(icon) FROM public.achievements
UNION ALL SELECT 'reviews.likes_count: non-zero', count(*) FILTER (WHERE likes_count IS DISTINCT FROM 0) FROM public.reviews
UNION ALL SELECT 'users.updated_at: differs from created_at', count(*) FILTER (WHERE updated_at IS DISTINCT FROM created_at) FROM public.users
UNION ALL SELECT 'review_comments.updated_at: differs from created_at', count(*) FILTER (WHERE updated_at IS DISTINCT FROM created_at) FROM public.review_comments;

-- 1b. Foreign keys from or to the two tables (a FK TO them would block nothing on rename, but must be
--     dropped before step B).
SELECT conname, conrelid::regclass AS on_table, confrelid::regclass AS references_table,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f'
  AND (conrelid  IN ('public.followers'::regclass, 'public.notification_preferences'::regclass)
    OR confrelid IN ('public.followers'::regclass, 'public.notification_preferences'::regclass));

-- 1c. Constraints and indexes that use the four columns (expected: none).
SELECT 'constraint' AS kind, c.conrelid::regclass AS on_table, a.attname AS on_column, c.conname AS name,
       pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
WHERE (c.conrelid = 'public.achievements'::regclass    AND a.attname = 'icon')
   OR (c.conrelid = 'public.reviews'::regclass         AND a.attname = 'likes_count')
   OR (c.conrelid = 'public.users'::regclass           AND a.attname = 'updated_at')
   OR (c.conrelid = 'public.review_comments'::regclass AND a.attname = 'updated_at')
UNION ALL
SELECT 'index', i.indrelid::regclass, a.attname, i.indexrelid::regclass::text, pg_get_indexdef(i.indexrelid)
FROM pg_index i
JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
WHERE (i.indrelid = 'public.achievements'::regclass    AND a.attname = 'icon')
   OR (i.indrelid = 'public.reviews'::regclass         AND a.attname = 'likes_count')
   OR (i.indrelid = 'public.users'::regclass           AND a.attname = 'updated_at')
   OR (i.indrelid = 'public.review_comments'::regclass AND a.attname = 'updated_at');

-- 1d. Views / materialized views that depend on the tables or the columns (expected: none).
SELECT DISTINCT v.oid::regclass AS dependent_view, d.refobjid::regclass AS on_table, a.attname AS on_column
FROM pg_depend d
JOIN pg_rewrite r ON r.oid = d.objid
JOIN pg_class v ON v.oid = r.ev_class
LEFT JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
WHERE d.classid = 'pg_rewrite'::regclass
  AND v.oid <> d.refobjid
  AND (d.refobjid IN ('public.followers'::regclass, 'public.notification_preferences'::regclass)
    OR (d.refobjid = 'public.achievements'::regclass    AND a.attname = 'icon')
    OR (d.refobjid = 'public.reviews'::regclass         AND a.attname = 'likes_count')
    OR (d.refobjid = 'public.users'::regclass           AND a.attname = 'updated_at')
    OR (d.refobjid = 'public.review_comments'::regclass AND a.attname = 'updated_at'));

-- 1e. Triggers on the six tables (a trigger could write one of the columns: read its definition).
SELECT tgrelid::regclass AS on_table, tgname, pg_get_triggerdef(oid) AS definition
FROM pg_trigger
WHERE NOT tgisinternal
  AND tgrelid IN ('public.followers'::regclass, 'public.notification_preferences'::regclass,
                  'public.achievements'::regclass, 'public.reviews'::regclass,
                  'public.users'::regclass, 'public.review_comments'::regclass);

-- 1f. RLS policies on the six tables (the app doesn't use RLS; expected: none).
SELECT tablename, policyname, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('followers', 'notification_preferences', 'achievements', 'reviews', 'users', 'review_comments');

-- 1g. Functions in public that mention the tables or columns (\m…\M = whole word, so list_followers,
--     followers_count or user_notification_preferences don't match; updated_at is common — read what shows up).
SELECT p.oid::regprocedure AS function
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND (p.prosrc ~* '\mfollowers\M' OR p.prosrc ~* '\mnotification_preferences\M'
    OR p.prosrc ~* '\micon\M' OR p.prosrc ~* '\mlikes_count\M' OR p.prosrc ~* '\mupdated_at\M');

-- ═══ 2. MIGRATION (one transaction) ══════════════════════════════════════════════════════════════
-- Takes a brief ACCESS EXCLUSIVE lock on each table (milliseconds); lock_timeout aborts instead of waiting.

BEGIN;
SET LOCAL lock_timeout = '5s';
-- First: a future achievement insert (the seed doesn't write icon) must not fail on the NOT NULL.
ALTER TABLE public.achievements ALTER COLUMN icon DROP NOT NULL;
ALTER TABLE public.followers                RENAME TO _deprecated_followers;
ALTER TABLE public.notification_preferences RENAME TO _deprecated_notification_preferences;
ALTER TABLE public.achievements    RENAME COLUMN icon        TO _deprecated_icon;
ALTER TABLE public.reviews         RENAME COLUMN likes_count TO _deprecated_likes_count;
ALTER TABLE public.users           RENAME COLUMN updated_at  TO _deprecated_updated_at;
ALTER TABLE public.review_comments RENAME COLUMN updated_at  TO _deprecated_updated_at;
COMMIT;

-- ═══ 3. ROLLBACK (only if something breaks) ══════════════════════════════════════════════════════
-- BEGIN;
-- SET LOCAL lock_timeout = '5s';
-- ALTER TABLE public._deprecated_followers                RENAME TO followers;
-- ALTER TABLE public._deprecated_notification_preferences RENAME TO notification_preferences;
-- ALTER TABLE public.achievements    RENAME COLUMN _deprecated_icon        TO icon;
-- ALTER TABLE public.reviews         RENAME COLUMN _deprecated_likes_count TO likes_count;
-- ALTER TABLE public.users           RENAME COLUMN _deprecated_updated_at  TO updated_at;
-- ALTER TABLE public.review_comments RENAME COLUMN _deprecated_updated_at  TO updated_at;
-- -- icon stays nullable (safer). To restore the exact old constraint — fails if any row has no icon:
-- -- ALTER TABLE public.achievements ALTER COLUMN icon SET NOT NULL;
-- COMMIT;

-- ═══ 4. VERIFICATION (read-only) — every row must say ok = true ═══════════════════════════════════
SELECT 'old table names gone' AS check_name,
       count(*) = 0 AS ok
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('followers', 'notification_preferences')
UNION ALL
SELECT '_deprecated_ tables present', count(*) = 2
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('_deprecated_followers', '_deprecated_notification_preferences')
UNION ALL
SELECT 'old column names gone', count(*) = 0
FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'achievements' AND column_name = 'icon')
    OR (table_name = 'reviews' AND column_name = 'likes_count')
    OR (table_name IN ('users', 'review_comments') AND column_name = 'updated_at'))
UNION ALL
SELECT '_deprecated_ columns present', count(*) = 4
FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'achievements' AND column_name = '_deprecated_icon')
    OR (table_name = 'reviews' AND column_name = '_deprecated_likes_count')
    OR (table_name IN ('users', 'review_comments') AND column_name = '_deprecated_updated_at'))
UNION ALL
SELECT 'achievements._deprecated_icon nullable', bool_and(is_nullable = 'YES')
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'achievements' AND column_name = '_deprecated_icon';
-- Then run db/check-schema.sql: it must return no rows.
