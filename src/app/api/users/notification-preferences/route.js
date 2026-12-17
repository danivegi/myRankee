import { requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { parsePreferences, pickPreferenceUpdates } from '@/lib/notification-rules';

// Keys, defaults and which notification each one controls: src/lib/notification-rules.js. They control the in-app
// notifications and the app's push notifications alike.

export async function GET(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const res = await pool.query(
    'SELECT preferences FROM user_notification_preferences WHERE user_id = $1',
    [user.id],
  );

  return Response.json({ preferences: parsePreferences(res.rows[0]?.preferences) });
}

/**
 * PUT {review_likes?, comments_on_reviews?, new_followers?, follows_back?, list_likes?, achievements?} → {preferences}
 * Only the keys sent change (merged into the stored ones): a client that doesn't know a newer key (an older app
 * without `achievements`) doesn't reset it.
 */
export async function PUT(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const body = await request.json().catch(() => ({}));
  const updates = pickPreferenceUpdates(body);

  const res = await pool.query(`
    INSERT INTO user_notification_preferences (user_id, preferences, updated_at)
    VALUES ($1, $2::jsonb, NOW())
    ON CONFLICT (user_id) DO UPDATE
      SET preferences = user_notification_preferences.preferences || EXCLUDED.preferences, updated_at = NOW()
    RETURNING preferences
  `, [user.id, JSON.stringify(updates)]);

  return Response.json({ preferences: parsePreferences(res.rows[0]?.preferences) });
}
