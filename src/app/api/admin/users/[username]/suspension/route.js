import { requireAdmin } from '@/lib/auth';
import pool from '@/lib/db';
import { getIp } from '@/lib/rate-limit';
import { logSecurityEvent } from '@/lib/security-log';
import { after } from 'next/server';
import { createNotification } from '@/lib/notifications';

/**
 * DELETE /api/admin/users/:username/suspension (admin) → { message, username }
 * Lifts a suspension: the account works again with the user's existing sessions (suspending never
 * revoked tokens). Logged in security_logs ('account_unsuspended', with the admin) and the user is
 * notified. 404 unknown user · 409 not suspended.
 */
export async function DELETE(request, { params }) {
  const session = await requireAdmin(request, 'No tienes permisos de administrador');
  if (session.response) return session.response;
  const admin = session.user;

  const { username } = await params;
  const res = await pool.query(
    `UPDATE users SET is_suspended = false, suspended_reason = NULL
     WHERE lower(username) = lower($1) AND is_suspended = true
     RETURNING id, username`,
    [username]
  );

  if (!res.rows.length) {
    const exists = await pool.query('SELECT 1 FROM users WHERE lower(username) = lower($1)', [username]);
    return exists.rows.length
      ? Response.json({ error: 'Este usuario no está suspendido' }, { status: 409 })
      : Response.json({ error: 'Usuario no encontrado' }, { status: 404 });
  }
  const target = res.rows[0];

  logSecurityEvent({
    userId: target.id,
    eventType: 'account_unsuspended',
    ip: getIp(request),
    userAgent: request.headers.get('user-agent'),
    metadata: { by_admin_id: admin.id, by_admin: admin.username },
  });

  // 'report_reviewed' is an existing system type: both the web and the app already show it (icon +
  // text), so no client needs to learn a new type.
  // After the response, kept alive until done (+ its push).
  after(() =>
    createNotification({
      userId: target.id,
      fromUserId: null,
      type: 'report_reviewed',
      entityName: 'Tu cuenta ha sido reactivada. Ya puedes volver a usar myRankee con normalidad.',
    }).catch(() => {})
  );

  return Response.json({ message: `Se ha quitado la suspensión a @${target.username}`, username: target.username });
}
