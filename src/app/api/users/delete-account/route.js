import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { checkSharedRateLimit, getIp, rateLimitResponse, LIMITS } from '@/lib/rate-limit';
import { logSecurityEvent } from '@/lib/security-log';
import { removeAvatarFiles } from '@/lib/avatar-storage';

export async function DELETE(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const ip = getIp(request);
  const rl = await checkSharedRateLimit(`delete:${ip}`, 5, 60_000);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const body = await request.json().catch(() => ({}));
  const { password } = body;
  if (!password) return Response.json({ error: 'Se requiere la contraseña para confirmar' }, { status: 400 });

  const userRow = await pool.query('SELECT id, username, password_hash FROM users WHERE id = $1', [user.id]);
  if (!userRow.rows.length) return Response.json({ error: 'Usuario no encontrado' }, { status: 404 });

  const valid = await bcrypt.compare(password, userRow.rows[0].password_hash);
  if (!valid) {
    logSecurityEvent({ userId: user.id, eventType: 'delete_account_wrong_password', ip });
    return Response.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const uid = user.id;

    // Likes on user's reviews + likes the user gave
    await client.query('DELETE FROM review_likes WHERE review_id IN (SELECT id FROM reviews WHERE user_id = $1)', [uid]);
    await client.query('DELETE FROM review_likes WHERE user_id = $1', [uid]);

    // Comments on the user's reviews (by others), then comments the user wrote
    await client.query('DELETE FROM review_comments WHERE review_id IN (SELECT id FROM reviews WHERE user_id = $1)', [uid]);
    await client.query('DELETE FROM review_comments WHERE user_id = $1', [uid]);

    // Reports about the user's reviews and comments, plus reports made by the user
    await client.query(
      `DELETE FROM reports WHERE target_type = 'review' AND target_id IN (SELECT id FROM reviews WHERE user_id = $1)`,
      [uid]
    );
    await client.query(
      `DELETE FROM reports WHERE target_type = 'comment' AND target_id IN (SELECT id FROM review_comments WHERE user_id = $1)`,
      [uid]
    );
    await client.query(
      `DELETE FROM reports WHERE target_type = 'list' AND target_id IN (SELECT id FROM lists WHERE user_id = $1)`,
      [uid]
    );
    await client.query(`DELETE FROM reports WHERE target_type = 'user' AND target_id = $1`, [uid]);
    await client.query('DELETE FROM reports WHERE reporter_id = $1', [uid]);

    // Reviews and ratings
    await client.query('DELETE FROM reviews WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM ratings WHERE user_id = $1', [uid]);

    // Backlog
    await client.query('DELETE FROM backlog WHERE user_id = $1', [uid]);

    // Lists (games + followers first)
    await client.query('DELETE FROM list_games     WHERE list_id IN (SELECT id FROM lists WHERE user_id = $1)', [uid]);
    await client.query('DELETE FROM list_followers WHERE list_id IN (SELECT id FROM lists WHERE user_id = $1)', [uid]);
    // The lists this user followed lose a follower each (followers_count would drift otherwise).
    await client.query(
      `UPDATE lists SET followers_count = GREATEST(0, followers_count - 1)
       WHERE id IN (SELECT list_id FROM list_followers WHERE user_id = $1)`,
      [uid]
    );
    await client.query('DELETE FROM list_followers WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM lists WHERE user_id = $1', [uid]);

    // Favorites
    await client.query('DELETE FROM favorite_games     WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM favorite_games_top WHERE user_id = $1', [uid]);

    // Social links and follows
    await client.query('DELETE FROM user_social_links WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM follows WHERE follower_id = $1 OR followed_id = $1', [uid]);
    await client.query('DELETE FROM user_blocks WHERE blocker_id = $1 OR blocked_id = $1', [uid]);

    // Notifications
    await client.query('DELETE FROM notifications WHERE user_id = $1 OR from_user_id = $1', [uid]);

    // Push devices (db/migrations/006-push-tokens.sql) and their pending Expo tickets
    await client.query('DELETE FROM push_tickets WHERE token IN (SELECT token FROM push_tokens WHERE user_id = $1)', [uid]);
    await client.query('DELETE FROM push_tokens WHERE user_id = $1', [uid]);

    // Achievements and preferences
    await client.query('DELETE FROM user_achievements             WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM user_notification_preferences WHERE user_id = $1', [uid]);

    // Activity log
    await client.query('DELETE FROM activity WHERE user_id = $1', [uid]);

    // Auth tokens
    await client.query('DELETE FROM email_verifications WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM password_resets    WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM email_changes      WHERE user_id = $1', [uid]);
    await client.query('DELETE FROM login_attempts     WHERE email = (SELECT email FROM users WHERE id = $1)', [uid]);

    // Security logs are kept for their 12 months (privacy policy), unlinked from the account. The FK is
    // ON DELETE SET NULL; done explicitly so it doesn't depend on that.
    await client.query('UPDATE security_logs SET user_id = NULL WHERE user_id = $1', [uid]);

    // Finally the user
    await client.query('DELETE FROM users WHERE id = $1', [uid]);

    await client.query('COMMIT');

    // No account id in the log: the remaining security logs must not point back to the deleted account.
    logSecurityEvent({ userId: null, eventType: 'account_deleted', ip });

    // The profile photo is a public file in Supabase Storage, outside the transaction. The account is already
    // gone, so a failure here can't be undone: log it for a manual cleanup (path = `<id>.<ext>` in "avatars").
    const avatarError = await removeAvatarFiles(uid);
    if (avatarError) console.error('[delete-account] avatar cleanup failed:', uid, avatarError.message ?? avatarError);

    // Drop the cached public profile (ISR) now instead of after its 60 s revalidation.
    try { revalidatePath(`/user/${userRow.rows[0].username}`); } catch {}

    return Response.json({ message: 'Cuenta eliminada correctamente' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[delete-account]', err);
    return Response.json({ error: 'Error al eliminar la cuenta. Inténtalo de nuevo.' }, { status: 500 });
  } finally {
    client.release();
  }
}
