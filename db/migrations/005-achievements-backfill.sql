-- Achievements earned while unlocking was broken (2026-11-23 → the logros-fix deploy): every insert into
-- user_achievements failed (`RETURNING id`, a column the table doesn't have) and the error was swallowed.
-- This unlocks what each user has earned and doesn't have. Idempotent: re-running it inserts nothing and creates no
-- notification (ON CONFLICT DO NOTHING; notifications only for the rows this run inserted).
-- Run AFTER deploying the fix (otherwise new actions keep failing). Parts 1 and 4 are read-only.
-- Measured on 2026-12-11 (read-only): 7 missing unlocks, 5 users (3× first_follower, first_rating, rating_10,
-- review_10, first_like).
--
-- unlocked_at = when the user earned it: the created_at of the row that reached the threshold (the Nth rating,
-- review, list, backlog entry or follow, oldest first), i.e. the moment the old code would have unlocked it. Received
-- likes have no timestamp (review_likes has no created_at): those use NOW().

-- ═══ 1. PREVIEW (read-only) ══════════════════════════════════════════════════════════════════════

WITH counts AS (
  SELECT u.id AS user_id, v.type, v.cnt
  FROM public.users u
  CROSS JOIN LATERAL (VALUES
    ('ratings_count',   (SELECT count(*) FROM public.ratings  WHERE user_id = u.id)),
    ('reviews_count',   (SELECT count(*) FROM public.reviews  WHERE user_id = u.id)),
    ('followers_count', (SELECT count(*) FROM public.follows  WHERE followed_id = u.id)),
    ('lists_count',     (SELECT count(*) FROM public.lists    WHERE user_id = u.id)),
    ('received_likes',  (SELECT count(*) FROM public.review_likes rl JOIN public.reviews r ON r.id = rl.review_id
                         WHERE r.user_id = u.id)),
    ('backlog_count',   (SELECT count(*) FROM public.backlog  WHERE user_id = u.id))
  ) AS v(type, cnt)
),
missing AS (
  SELECT c.user_id, a.id AS achievement_id, a.code, a.title, a.requirement_type, a.requirement_value
  FROM counts c
  JOIN public.achievements a ON a.requirement_type = c.type AND c.cnt >= a.requirement_value
  WHERE NOT EXISTS (SELECT 1 FROM public.user_achievements ua
                    WHERE ua.user_id = c.user_id AND ua.achievement_id = a.id)
)
SELECT m.user_id, u.username, m.code, m.title,
  COALESCE(CASE m.requirement_type
    WHEN 'ratings_count'   THEN (SELECT created_at FROM public.ratings WHERE user_id = m.user_id
                                 ORDER BY created_at, id OFFSET m.requirement_value - 1 LIMIT 1)
    WHEN 'reviews_count'   THEN (SELECT created_at FROM public.reviews WHERE user_id = m.user_id
                                 ORDER BY created_at, id OFFSET m.requirement_value - 1 LIMIT 1)
    WHEN 'followers_count' THEN (SELECT created_at FROM public.follows WHERE followed_id = m.user_id
                                 ORDER BY created_at OFFSET m.requirement_value - 1 LIMIT 1)
    WHEN 'lists_count'     THEN (SELECT created_at FROM public.lists WHERE user_id = m.user_id
                                 ORDER BY created_at, id OFFSET m.requirement_value - 1 LIMIT 1)
    WHEN 'backlog_count'   THEN (SELECT created_at FROM public.backlog WHERE user_id = m.user_id
                                 ORDER BY created_at OFFSET m.requirement_value - 1 LIMIT 1)
  END, NOW()) AS unlocked_at
FROM missing m JOIN public.users u ON u.id = m.user_id
ORDER BY m.user_id, unlocked_at;

-- ═══ 2A. BACKFILL + NOTIFICATION (recommended) ═══════════════════════════════════════════════════
-- One statement: unlock, then one unread "achievement" notification per row inserted by THIS run (created now, so
-- it shows at the top of the bell, like a fresh unlock). No toast: toasts only come in the response of an action.

BEGIN;
WITH counts AS (
  SELECT u.id AS user_id, v.type, v.cnt
  FROM public.users u
  CROSS JOIN LATERAL (VALUES
    ('ratings_count',   (SELECT count(*) FROM public.ratings  WHERE user_id = u.id)),
    ('reviews_count',   (SELECT count(*) FROM public.reviews  WHERE user_id = u.id)),
    ('followers_count', (SELECT count(*) FROM public.follows  WHERE followed_id = u.id)),
    ('lists_count',     (SELECT count(*) FROM public.lists    WHERE user_id = u.id)),
    ('received_likes',  (SELECT count(*) FROM public.review_likes rl JOIN public.reviews r ON r.id = rl.review_id
                         WHERE r.user_id = u.id)),
    ('backlog_count',   (SELECT count(*) FROM public.backlog  WHERE user_id = u.id))
  ) AS v(type, cnt)
),
missing AS (
  SELECT c.user_id, a.id AS achievement_id, a.requirement_type, a.requirement_value
  FROM counts c
  JOIN public.achievements a ON a.requirement_type = c.type AND c.cnt >= a.requirement_value
  WHERE NOT EXISTS (SELECT 1 FROM public.user_achievements ua
                    WHERE ua.user_id = c.user_id AND ua.achievement_id = a.id)
),
earned AS (
  SELECT m.user_id, m.achievement_id,
    COALESCE(CASE m.requirement_type
      WHEN 'ratings_count'   THEN (SELECT created_at FROM public.ratings WHERE user_id = m.user_id
                                   ORDER BY created_at, id OFFSET m.requirement_value - 1 LIMIT 1)
      WHEN 'reviews_count'   THEN (SELECT created_at FROM public.reviews WHERE user_id = m.user_id
                                   ORDER BY created_at, id OFFSET m.requirement_value - 1 LIMIT 1)
      WHEN 'followers_count' THEN (SELECT created_at FROM public.follows WHERE followed_id = m.user_id
                                   ORDER BY created_at OFFSET m.requirement_value - 1 LIMIT 1)
      WHEN 'lists_count'     THEN (SELECT created_at FROM public.lists WHERE user_id = m.user_id
                                   ORDER BY created_at, id OFFSET m.requirement_value - 1 LIMIT 1)
      WHEN 'backlog_count'   THEN (SELECT created_at FROM public.backlog WHERE user_id = m.user_id
                                   ORDER BY created_at OFFSET m.requirement_value - 1 LIMIT 1)
    END, NOW()) AS unlocked_at
  FROM missing m
),
inserted AS (
  INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
  SELECT user_id, achievement_id, unlocked_at FROM earned
  ON CONFLICT (user_id, achievement_id) DO NOTHING
  RETURNING user_id, achievement_id
)
INSERT INTO public.notifications (user_id, from_user_id, type, entity_id, entity_name)
SELECT i.user_id, NULL, 'achievement', a.id, a.title
FROM inserted i JOIN public.achievements a ON a.id = i.achievement_id;
COMMIT;

-- ═══ 2B. BACKFILL, SILENT (alternative: run this INSTEAD of 2A) ══════════════════════════════════
-- Same unlocks, no notification: the users only see them in their Logros tab.
--
-- BEGIN;
-- WITH counts AS ( …same as 2A… ), missing AS ( …same as 2A… ), earned AS ( …same as 2A… )
-- INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
-- SELECT user_id, achievement_id, unlocked_at FROM earned
-- ON CONFLICT (user_id, achievement_id) DO NOTHING;
-- COMMIT;

-- ═══ 3. ROLLBACK (only if needed; the rows of this backfill, from the preview's list) ════════════════
-- DELETE FROM public.notifications WHERE type = 'achievement' AND created_at >= '<time you ran 2A>';
-- DELETE FROM public.user_achievements WHERE (user_id, achievement_id) IN ((<user>, <achievement>), …);

-- ═══ 4. VERIFICATION (read-only) — must return 0 ═════════════════════════════════════════════════
-- Earned and still locked (the preview's query, counted).
WITH counts AS (
  SELECT u.id AS user_id, v.type, v.cnt
  FROM public.users u
  CROSS JOIN LATERAL (VALUES
    ('ratings_count',   (SELECT count(*) FROM public.ratings  WHERE user_id = u.id)),
    ('reviews_count',   (SELECT count(*) FROM public.reviews  WHERE user_id = u.id)),
    ('followers_count', (SELECT count(*) FROM public.follows  WHERE followed_id = u.id)),
    ('lists_count',     (SELECT count(*) FROM public.lists    WHERE user_id = u.id)),
    ('received_likes',  (SELECT count(*) FROM public.review_likes rl JOIN public.reviews r ON r.id = rl.review_id
                         WHERE r.user_id = u.id)),
    ('backlog_count',   (SELECT count(*) FROM public.backlog  WHERE user_id = u.id))
  ) AS v(type, cnt)
)
SELECT count(*) AS still_missing
FROM counts c
JOIN public.achievements a ON a.requirement_type = c.type AND c.cnt >= a.requirement_value
WHERE NOT EXISTS (SELECT 1 FROM public.user_achievements ua WHERE ua.user_id = c.user_id AND ua.achievement_id = a.id);
