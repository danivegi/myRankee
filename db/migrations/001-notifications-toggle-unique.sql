-- notifications_toggle_unique: one like / follow / list_follow notification per recipient + sender + target.
-- Run the three steps separately in the Supabase SQL editor, in order.

-- ─── 1. Read-only: duplicates that would make step 3 fail ──────────────────────────────────────
SELECT user_id, from_user_id, type, entity_id,
       COUNT(*)                         AS copies,
       MAX(created_at)                  AS newest,
       array_agg(id ORDER BY created_at DESC, id DESC) AS ids   -- first id = the one step 2 keeps
FROM notifications
WHERE type IN ('like', 'follow', 'list_follow')
GROUP BY user_id, from_user_id, type, entity_id   -- GROUP BY treats NULL entity_ids (follows) as equal
HAVING COUNT(*) > 1
ORDER BY copies DESC, newest DESC;

-- Rows step 2 would delete (sum of copies - 1):
SELECT COALESCE(SUM(copies - 1), 0) AS rows_to_delete
FROM (
  SELECT COUNT(*) AS copies
  FROM notifications
  WHERE type IN ('like', 'follow', 'list_follow')
  GROUP BY user_id, from_user_id, type, COALESCE(entity_id, 0)
  HAVING COUNT(*) > 1
) d;

-- ─── 2. Only if step 1 found duplicates: keep the newest of each group ─────────────────────────
-- The kept row becomes "read" if any copy was read (so nothing reappears as unread). The dry run is step 1
-- (rows_to_delete). deleted_rows must match it; the Supabase editor may only show the last statement's result
-- (COMMIT), so afterwards re-run step 1: it must return no rows.
BEGIN;

WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER w AS rn,
         bool_or(read) OVER (PARTITION BY user_id, from_user_id, type, COALESCE(entity_id, 0)) AS any_read
  FROM notifications
  WHERE type IN ('like', 'follow', 'list_follow')
  WINDOW w AS (PARTITION BY user_id, from_user_id, type, COALESCE(entity_id, 0)
               ORDER BY created_at DESC, id DESC)
),
kept AS (
  UPDATE notifications n SET read = true
  FROM ranked r
  WHERE n.id = r.id AND r.rn = 1 AND r.any_read AND NOT n.read
  RETURNING n.id
),
deleted AS (
  DELETE FROM notifications n
  USING ranked r
  WHERE n.id = r.id AND r.rn > 1
  RETURNING n.id
)
SELECT (SELECT COUNT(*) FROM deleted) AS deleted_rows,
       (SELECT COUNT(*) FROM kept)    AS kept_rows_marked_read;

COMMIT;

-- ─── 3. The index. On its own: CONCURRENTLY can't run inside a transaction block ───────────────
-- Doesn't lock writes to notifications while it builds. If it fails (a duplicate slipped in between
-- steps 2 and 3), it leaves an INVALID index behind: DROP INDEX CONCURRENTLY notifications_toggle_unique;
-- then repeat steps 1–3. db/check-schema.sql reports invalid indexes.
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS notifications_toggle_unique
  ON notifications (user_id, from_user_id, type, COALESCE(entity_id, 0))
  WHERE type IN ('like', 'follow', 'list_follow');
