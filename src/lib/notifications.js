import pool from './db';
import { isBlockedEitherWay } from './blocks';
import { allowsNotification, DEFAULT_PREFERENCES } from './notification-rules.js';
import { schedulePush } from './push';

// Preferences and which one controls each type: src/lib/notification-rules.js (tested with `npm test`).

export async function createDefaultNotificationPreferences(userId) {
  await pool.query(`
    INSERT INTO user_notification_preferences (user_id, preferences, updated_at)
    VALUES ($1, $2, NOW())
    ON CONFLICT (user_id) DO NOTHING
  `, [userId, JSON.stringify(DEFAULT_PREFERENCES)]);
}

/** The recipient's stored preferences (JSONB), or null when they never saved any (= all on). */
export async function storedPreferences(userId) {
  const { rows } = await pool.query(
    'SELECT preferences FROM user_notification_preferences WHERE user_id = $1',
    [userId]
  );
  return rows[0]?.preferences ?? null;
}

const SYSTEM_TYPES = new Set(['warning', 'content_deleted', 'suspended', 'report_reviewed']);

/**
 * Notifications created by toggles. Each one is identified by recipient + sender + type + target:
 *   like        → entity_id = the GAME id of the liked review (one review per user and game, and the
 *                 recipient is its author, so this pins the review)
 *   follow      → entity_id = NULL (the followed user is the recipient)
 *   list_follow → entity_id = the list id
 * Comments are not toggles: every comment keeps creating its own notification.
 */
const TOGGLE_TYPES = new Set(['like', 'follow', 'list_follow']);

export async function createNotification({ userId, fromUserId, type, entityId = null, entityName = null }) {
  if (userId === fromUserId) return;
  // Nothing between users who blocked each other (system notifications have no sender).
  if (fromUserId != null && await isBlockedEitherWay(userId, fromUserId)) return;

  if (!SYSTEM_TYPES.has(type)) {
    // A follow from someone the recipient already follows is a "follow back" (its own preference).
    let followBack = false;
    if (type === 'follow' && fromUserId != null) {
      const { rows } = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2',
        [userId, fromUserId]
      );
      followBack = rows.length > 0;
    }
    if (!allowsNotification(await storedPreferences(userId), type, { followBack })) return;
  }

  if (TOGGLE_TYPES.has(type)) {
    // One notification per recipient + sender + type + target: don't add another if it's already
    // there (the existing one is left as is — no re-alert, its read state is kept).
    try {
      const res = await pool.query(
        `INSERT INTO notifications (user_id, from_user_id, type, entity_id, entity_name)
         SELECT $1::int, $2::int, $3::text, $4::int, $5::text
         WHERE NOT EXISTS (
           SELECT 1 FROM notifications
           WHERE user_id = $1::int AND from_user_id = $2::int AND type = $3::text
             AND entity_id IS NOT DISTINCT FROM $4::int
         )
         RETURNING id`,
        [userId, fromUserId, type, entityId, entityName]
      );
      // Pushed only when this request created it (toggling off and on again within the hour: no second push,
      // see pushThrottles).
      schedulePush(res.rows[0]?.id);
    } catch (err) {
      // 23505: a concurrent request inserted it first (only possible with the optional unique index).
      if (err.code !== '23505') throw err;
    }
    return;
  }

  const res = await pool.query(
    `INSERT INTO notifications (user_id, from_user_id, type, entity_id, entity_name)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [userId, fromUserId, type, entityId, entityName]
  );
  schedulePush(res.rows[0]?.id);
}

/**
 * Remove side of a toggle (unlike / unfollow / unfollow list): delete the matching notification, so
 * none remains for something that no longer exists. Preferences don't matter here: a notification
 * created before the user turned that type off is removed too.
 */
export async function deleteToggleNotification({ userId, fromUserId, type, entityId = null }) {
  if (!TOGGLE_TYPES.has(type) || userId === fromUserId) return;
  await pool.query(
    `DELETE FROM notifications
     WHERE user_id = $1::int AND from_user_id = $2::int AND type = $3::text
       AND entity_id IS NOT DISTINCT FROM $4::int`,
    [userId, fromUserId, type, entityId]
  );
}
