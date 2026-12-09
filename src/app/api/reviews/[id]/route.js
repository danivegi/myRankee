import { optionalUser, requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { expireTags, NO_CACHE_HEADERS, TAGS } from '@/lib/cache';
import { blockedIdsFor } from '@/lib/blocks';
import { checkRateLimit, getIp, LIMITS, rateLimitResponse } from '@/lib/rate-limit';
import { loadReview, publicReview } from '@/lib/review-detail';

/**
 * GET /api/reviews/[id] — one review (public; the token only adds `viewer_liked`):
 * `{id, igdb_game_id, content, created_at, score, likes_count, comments_count, shares_count, viewer_liked,
 *   user: {username, nombre, apellido, avatar_url}, game: {id, name, cover, year}}`.
 * 404 when it doesn't exist (or was deleted) and, like the game's review list, when the signed-in viewer blocked
 * its author. Never shared between users (viewer_liked, blocking): private, no-cache.
 */
export async function GET(request, { params }) {
  const rl = checkRateLimit(`read:${getIp(request)}`, LIMITS.read.limit, LIMITS.read.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const { id } = await params;
  const viewer = await optionalUser(request);
  const viewerId = viewer?.id ?? null;

  const [review, hidden] = await Promise.all([loadReview(id, viewerId), blockedIdsFor(viewerId)]);
  if (!review || hidden.includes(review.user_id)) {
    return Response.json({ error: 'Reseña no encontrada' }, { status: 404, headers: NO_CACHE_HEADERS });
  }
  return Response.json(publicReview(review), { headers: NO_CACHE_HEADERS });
}

export async function DELETE(request, { params }) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const { id } = await params;
  const reviewId = parseInt(id, 10);
  if (isNaN(reviewId)) return Response.json({ error: 'ID inválido' }, { status: 400 });

  const check = await pool.query('SELECT user_id, igdb_game_id FROM reviews WHERE id = $1', [reviewId]);
  if (!check.rows.length) return Response.json({ error: 'Reseña no encontrada' }, { status: 404 });
  if (check.rows[0].user_id !== user.id) return Response.json({ error: 'No autorizado' }, { status: 403 });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query('DELETE FROM review_likes    WHERE review_id = $1', [reviewId]);
    await client.query('DELETE FROM review_comments WHERE review_id = $1', [reviewId]);
    await client.query(
      `DELETE FROM activity WHERE type = 'review' AND user_id = $1 AND (metadata->>'review_id')::int = $2`,
      [user.id, reviewId]
    );
    await client.query('DELETE FROM reviews WHERE id = $1 AND user_id = $2', [reviewId, user.id]);

    await client.query('COMMIT');
    expireTags(TAGS.gameStats(check.rows[0].igdb_game_id)); // total_reviews
    return Response.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[review DELETE]', err);
    return Response.json({ error: 'Error al eliminar la reseña' }, { status: 500 });
  } finally {
    client.release();
  }
}
