import { optionalUser, requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { expireTags, TAGS } from '@/lib/cache';
import { checkAndUnlockAchievements } from '@/lib/achievements';
import { blockedIdsFor } from '@/lib/blocks';
import { ensureCommentsTables } from '@/lib/comments';
import { checkRateLimit, getIp, rateLimitResponse, LIMITS, writeLimitKey } from '@/lib/rate-limit';
import { validate, reviewSchema, validationErrorResponse } from '@/lib/validation';
import { sanitizeText } from '@/lib/sanitize';
import { decodeCursor, encodeCursor, pageSize } from '@/lib/paging';

// $1 = igdb_game_id, $2 = viewer id (or null) for viewer_liked.
const REVIEW_SELECT = `
  SELECT r.id, r.content, r.created_at,
         u.username, u.nombre, u.apellido, u.avatar_url,
         rat.score,
         (SELECT COUNT(*) FROM review_likes l WHERE l.review_id = r.id)::int AS likes_count,
         COALESCE(r.comments_count, 0)::int AS comments_count,
         COALESCE(r.shares_count, 0)::int  AS shares_count,
         EXISTS (SELECT 1 FROM review_likes ul WHERE ul.review_id = r.id AND ul.user_id = $2) AS viewer_liked,
         r.created_at::text AS cursor_t
  FROM reviews r
  JOIN users u ON u.id = r.user_id
  LEFT JOIN ratings rat ON rat.user_id = r.user_id AND rat.igdb_game_id = r.igdb_game_id`;

/** The 2 most recent comments of each review (oldest first, like a thread), skipping hidden users. */
async function latestComments(reviewIds, hidden) {
  const map = new Map();
  if (!reviewIds.length) return map;
  const res = await pool.query(
    `SELECT id, review_id, content, created_at, username, nombre, avatar_url
     FROM (
       SELECT c.id, c.review_id, c.content, c.created_at, u.username, u.nombre, u.avatar_url,
              ROW_NUMBER() OVER (PARTITION BY c.review_id ORDER BY c.created_at DESC, c.id DESC) AS rn
       FROM review_comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.review_id = ANY($1::int[])
         AND c.user_id <> ALL($2::int[])
     ) t
     WHERE rn <= 2
     ORDER BY review_id, created_at ASC, id ASC`,
    [reviewIds, hidden]
  );
  for (const { review_id, ...comment } of res.rows) {
    if (!map.has(review_id)) map.set(review_id, []);
    map.get(review_id).push(comment);
  }
  return map;
}

/**
 * GET /api/reviews?igdb_game_id=X[&limit=N][&cursor=C]
 * - Without limit/cursor: every review as a bare array (as before), newest first.
 * - With them: { reviews, has_more, next_cursor } — N per page (default 10, max 50), newest first,
 *   stable order (created_at DESC, id DESC); the next page is ?cursor=<next_cursor>.
 * Each review also carries `latest_comments` (its 2 most recent comments, oldest first), so lists can
 * show a preview without one request per review. The paged form's first page adds `viewer_review`
 * (the viewer's own review, or null) so clients can prefill "Editar reseña" without loading every page. `viewer_liked` and the hidden (blocked) users depend
 * on the token: this response is never shared between users.
 */
export async function GET(request) {
  const sp = request.nextUrl.searchParams;
  const igdb_game_id = sp.get('igdb_game_id');
  if (!igdb_game_id) return Response.json([], { status: 400 });

  const ip = getIp(request);
  const rl = checkRateLimit(`read:${ip}`, LIMITS.read.limit, LIMITS.read.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const limit = pageSize(sp, 10);
  const rawCursor = sp.get('cursor');
  const cursor = rawCursor ? decodeCursor(rawCursor) : null;
  if (rawCursor && !cursor) return Response.json({ error: 'Cursor inválido' }, { status: 400 });

  await ensureCommentsTables();

  const viewer = await optionalUser(request);
  const viewerUserId = viewer?.id ?? null;
  const hidden = await blockedIdsFor(viewerUserId);

  const params = [igdb_game_id, viewerUserId, hidden];
  let keyset = '';
  if (cursor) {
    params.push(cursor.t, cursor.id);
    keyset = 'AND (r.created_at < $4 OR (r.created_at = $4 AND r.id < $5))';
  }
  const limitClause = limit ? `LIMIT ${limit + 1}` : '';

  const result = await pool.query(
    `${REVIEW_SELECT}
     WHERE r.igdb_game_id = $1
       AND r.user_id <> ALL($3::int[])
       ${keyset}
     ORDER BY r.created_at DESC, r.id DESC
     ${limitClause}`,
    params
  );

  const hasMore = limit != null && result.rows.length > limit;
  const rows = hasMore ? result.rows.slice(0, limit) : result.rows;

  // First page of the paged form: also the viewer's own review, wherever it falls in the order (the
  // clients prefill "Editar reseña" with it).
  let ownRow = null;
  if (limit != null && !cursor && viewerUserId) {
    const own = await pool.query(`${REVIEW_SELECT} WHERE r.igdb_game_id = $1 AND r.user_id = $2 LIMIT 1`, [
      igdb_game_id,
      viewerUserId,
    ]);
    ownRow = own.rows[0] ?? null;
  }

  const previews = await latestComments(
    [...rows.map((r) => r.id), ...(ownRow ? [ownRow.id] : [])],
    hidden
  );
  const shape = ({ cursor_t, ...review }) => ({ ...review, latest_comments: previews.get(review.id) ?? [] });
  const reviews = rows.map(shape);

  if (limit == null) return Response.json(reviews);
  return Response.json({
    reviews,
    has_more: hasMore,
    next_cursor: hasMore ? encodeCursor(rows[rows.length - 1]) : null,
    ...(cursor ? {} : { viewer_review: ownRow ? shape(ownRow) : null }),
  });
}

export async function POST(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const rl = checkRateLimit(writeLimitKey(request, user), LIMITS.write.limit, LIMITS.write.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const body = await request.json();
  const { ok, data, errors } = validate(reviewSchema, body);
  if (!ok) return validationErrorResponse(errors);

  const { igdb_game_id, content } = data;
  const safeContent = sanitizeText(content);

  // Atomic upsert on UNIQUE (user_id, igdb_game_id): one review per user and game, even with
  // simultaneous requests. (xmax = 0) is true only for a freshly inserted row.
  const upserted = await pool.query(
    `INSERT INTO reviews (user_id, igdb_game_id, content)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, igdb_game_id)
     DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
     RETURNING id, content, created_at, (xmax = 0) AS inserted`,
    [user.id, igdb_game_id, safeContent]
  );
  const { inserted, ...review } = upserted.rows[0];
  if (inserted) expireTags(TAGS.gameStats(igdb_game_id)); // total_reviews

  if (!inserted) {
    pool.query(
      `UPDATE activity SET metadata = $3::jsonb
       WHERE type = 'review' AND user_id = $1 AND (metadata->>'review_id')::int = $2`,
      [user.id, review.id, JSON.stringify({ content: safeContent, review_id: review.id })]
    ).catch(() => {});
  } else {
    pool.query(
      `INSERT INTO activity (user_id, igdb_game_id, type, metadata)
       VALUES ($1, $2, 'review', $3::jsonb)`,
      [user.id, igdb_game_id, JSON.stringify({ content: safeContent, review_id: review.id })]
    ).catch(() => {});
  }

  const userRow = await pool.query(
    'SELECT username, nombre, apellido, avatar_url FROM users WHERE id = $1',
    [user.id]
  );

  const newAchievements = await checkAndUnlockAchievements(user.id);

  return Response.json(
    { ...review, ...userRow.rows[0], new_achievements: newAchievements },
    { status: 201 }
  );
}
