import { optionalUser, requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { blockedIdsFor, interactionBlockedResponse } from '@/lib/blocks';
import { after } from 'next/server';
import { createNotification } from '@/lib/notifications';
import { checkSharedRateLimit, checkRateLimit, getIp, rateLimitResponse, LIMITS, writeLimitKey } from '@/lib/rate-limit';
import { validate, commentSchema, validationErrorResponse } from '@/lib/validation';
import { sanitizeText } from '@/lib/sanitize';
import { decodeCursor, encodeCursor, pageSize } from '@/lib/paging';

/**
 * GET /api/reviews/:id/comments[?limit=N][&cursor=C]
 * - Without limit/cursor: every comment as a bare array, oldest first (as before).
 * - With them: { comments, total, has_more, next_cursor } — N per page (default 20, max 50), oldest
 *   first (created_at ASC, id ASC); "Ver más comentarios" asks for ?cursor=<next_cursor>. `total` counts
 *   the comments this viewer can see (blocked users' comments are left out).
 */
export async function GET(request, { params }) {
  const { id: reviewId } = await params;
  if (!/^\d+$/.test(String(reviewId))) return Response.json({ error: 'Reseña no encontrada' }, { status: 404 });

  const ip = getIp(request);
  const rl = checkRateLimit(`read:${ip}`, LIMITS.read.limit, LIMITS.read.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const sp = request.nextUrl.searchParams;
  const limit = pageSize(sp, 20);
  const rawCursor = sp.get('cursor');
  const cursor = rawCursor ? decodeCursor(rawCursor) : null;
  if (rawCursor && !cursor) return Response.json({ error: 'Cursor inválido' }, { status: 400 });

  // Comments by users the viewer blocked aren't shown to the viewer (optional token).
  const hidden = await blockedIdsFor((await optionalUser(request))?.id ?? null);

  const queryParams = [reviewId, hidden];
  let keyset = '';
  if (cursor) {
    queryParams.push(cursor.t, cursor.id);
    keyset = 'AND (c.created_at > $3 OR (c.created_at = $3 AND c.id > $4))';
  }

  const res = await pool.query(
    `SELECT c.id, c.content, c.created_at,
            u.username, u.nombre, u.apellido, u.avatar_url,
            c.created_at::text AS cursor_t
     FROM review_comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.review_id = $1
       AND c.user_id <> ALL($2::int[])
       ${keyset}
     ORDER BY c.created_at ASC, c.id ASC
     ${limit ? `LIMIT ${limit + 1}` : ''}`,
    queryParams
  );

  const hasMore = limit != null && res.rows.length > limit;
  const rows = hasMore ? res.rows.slice(0, limit) : res.rows;
  const comments = rows.map(({ cursor_t, ...comment }) => comment);
  if (limit == null) return Response.json(comments);

  const totalRes = await pool.query(
    'SELECT COUNT(*)::int AS total FROM review_comments WHERE review_id = $1 AND user_id <> ALL($2::int[])',
    [reviewId, hidden]
  );
  return Response.json({
    comments,
    total: totalRes.rows[0].total,
    has_more: hasMore,
    next_cursor: hasMore ? encodeCursor(rows[rows.length - 1]) : null,
  });
}

export async function POST(request, { params }) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const rl = await checkSharedRateLimit(writeLimitKey(request, user), LIMITS.write.limit, LIMITS.write.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const { id: reviewId } = await params;

  const body = await request.json();
  const { ok, data, errors } = validate(commentSchema, body);
  if (!ok) return validationErrorResponse(errors);

  const safeContent = sanitizeText(data.content);

  const reviewRes = await pool.query(
    'SELECT id, user_id, igdb_game_id FROM reviews WHERE id = $1',
    [reviewId]
  );
  if (!reviewRes.rows.length)
    return Response.json({ error: 'Reseña no encontrada' }, { status: 404 });
  const review = reviewRes.rows[0];

  if (Number(review.user_id) !== Number(user.id)) {
    const blocked = await interactionBlockedResponse(user.id, review.user_id);
    if (blocked) return blocked;
  }

  const commentRes = await pool.query(
    `INSERT INTO review_comments (review_id, user_id, content)
     VALUES ($1, $2, $3)
     RETURNING id, content, created_at`,
    [reviewId, user.id, safeContent]
  );
  const comment = commentRes.rows[0];

  await pool.query(
    'UPDATE reviews SET comments_count = comments_count + 1 WHERE id = $1',
    [reviewId]
  );

  const userRow = await pool.query(
    'SELECT username, nombre, apellido, avatar_url FROM users WHERE id = $1',
    [user.id]
  );

  // After the response, kept alive until done (a floating promise could be cut off when the function freezes).
  if (Number(review.user_id) !== Number(user.id)) {
    after(() =>
      createNotification({
        userId: review.user_id,
        fromUserId: user.id,
        type: 'comment',
        entityId: review.igdb_game_id,
      }).catch((err) => console.error('[comments] notification failed:', err?.message))
    );
  }

  return Response.json({ ...comment, ...userRow.rows[0] }, { status: 201 });
}
