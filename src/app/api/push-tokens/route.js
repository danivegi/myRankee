import { optionalUser, requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { isExpoPushToken, MAX_TOKENS_PER_USER } from '@/lib/push-content';
import { checkSharedRateLimit, rateLimitResponse, writeLimitKey } from '@/lib/rate-limit';

// The app registers on every start and token change: 30 per user (or IP) per hour is plenty.
const PUSH_TOKENS_LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };
const PLATFORMS = new Set(['android', 'ios']);

const invalidToken = () => Response.json({ error: 'Token de notificaciones no válido' }, { status: 400 });

/**
 * POST /api/push-tokens {token, platform} (auth) → {ok: true}
 * Registers this device for the app's push notifications (src/lib/push.js). Upsert by token: the same device
 * signing in with another account moves to that account. `last_seen_at` is refreshed on every call (tokens unseen
 * for 60 days are dropped). Each user keeps their 10 most recently seen devices.
 */
export async function POST(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const rl = await checkSharedRateLimit(
    `push-tokens:${writeLimitKey(request, user)}`, PUSH_TOKENS_LIMIT.limit, PUSH_TOKENS_LIMIT.windowMs
  );
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const body = await request.json().catch(() => null);
  const token = body?.token;
  const platform = body?.platform;
  if (!isExpoPushToken(token) || !PLATFORMS.has(platform)) return invalidToken();

  await pool.query(
    `INSERT INTO push_tokens (user_id, token, platform) VALUES ($1, $2, $3)
     ON CONFLICT (token) DO UPDATE
       SET user_id = EXCLUDED.user_id,
           platform = EXCLUDED.platform,
           last_seen_at = NOW(),
           created_at = CASE WHEN push_tokens.user_id = EXCLUDED.user_id THEN push_tokens.created_at ELSE NOW() END`,
    [user.id, token, platform]
  );
  await pool.query(
    `DELETE FROM push_tokens
     WHERE user_id = $1 AND id NOT IN (
       SELECT id FROM push_tokens WHERE user_id = $1 ORDER BY last_seen_at DESC, id DESC LIMIT $2
     )`,
    [user.id, MAX_TOKENS_PER_USER]
  );

  return Response.json({ ok: true });
}

/**
 * DELETE /api/push-tokens {token} → {removed}
 * Unregisters this device (the app calls it when signing out, before forgetting its session). Signed in: only
 * the user's own token. With an expired or revoked session it still works by token alone (knowing it means having
 * the device), so a device whose session ended can stop its notifications.
 */
export async function DELETE(request) {
  const user = await optionalUser(request);

  const rl = await checkSharedRateLimit(
    `push-tokens:${writeLimitKey(request, user)}`, PUSH_TOKENS_LIMIT.limit, PUSH_TOKENS_LIMIT.windowMs
  );
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const body = await request.json().catch(() => null);
  const token = body?.token;
  if (!isExpoPushToken(token)) return invalidToken();

  const res = user
    ? await pool.query('DELETE FROM push_tokens WHERE token = $1 AND user_id = $2', [token, user.id])
    : await pool.query('DELETE FROM push_tokens WHERE token = $1', [token]);

  return Response.json({ removed: res.rowCount > 0 });
}
