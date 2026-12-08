import { optionalUser, requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { expireTags, TAGS } from '@/lib/cache';
import { checkAndUnlockAchievements } from '@/lib/achievements';
import { checkSharedRateLimit, rateLimitResponse, LIMITS, writeLimitKey } from '@/lib/rate-limit';

export async function GET(request) {
  const user = await optionalUser(request);
  if (!user) return Response.json({ score: null });

  const igdb_game_id = request.nextUrl.searchParams.get('igdb_game_id');
  if (!igdb_game_id) return Response.json({ score: null });

  const result = await pool.query(
    'SELECT score FROM ratings WHERE user_id = $1 AND igdb_game_id = $2',
    [user.id, parseInt(igdb_game_id, 10)]
  );
  return Response.json({ score: result.rows[0]?.score ?? null });
}

// Rating a game means you played it. In the same transaction as the rating: not in the backlog (or no status)
// → added as "jugado"; "pendiente" → "jugado"; "jugando" / "jugado" stay as they are. No activity row for
// this automatic change: the rating's own activity already puts the game in the feed (same user + game →
// one card), so it would only duplicate it.
const KEPT_BACKLOG_STATUSES = ['jugando', 'jugado'];

/** Marks the game as played if needed. Returns { status, changed, previous } (status after the call). */
async function markPlayedOnRating(client, userId, gameId) {
  const current = await client.query(
    'SELECT status FROM backlog WHERE user_id = $1 AND igdb_game_id = $2 FOR UPDATE',
    [userId, gameId]
  );
  const previous = current.rows[0]?.status ?? null;
  if (KEPT_BACKLOG_STATUSES.includes(previous)) return { status: previous, changed: false, previous };

  // Upsert guarded by the same rule, in case a backlog row was created meanwhile (a concurrent request).
  const upserted = await client.query(
    `INSERT INTO backlog (user_id, igdb_game_id, status)
     VALUES ($1, $2, 'jugado')
     ON CONFLICT (user_id, igdb_game_id)
     DO UPDATE SET status = 'jugado', updated_at = NOW()
     WHERE backlog.status IS NULL OR backlog.status NOT IN ('jugando', 'jugado')
     RETURNING status`,
    [userId, gameId]
  );
  if (upserted.rowCount) return { status: 'jugado', changed: true, previous };

  const now = await client.query(
    'SELECT status FROM backlog WHERE user_id = $1 AND igdb_game_id = $2',
    [userId, gameId]
  );
  return { status: now.rows[0]?.status ?? null, changed: false, previous: now.rows[0]?.status ?? null };
}

function parseGameId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function POST(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const rl = await checkSharedRateLimit(writeLimitKey(request, user), LIMITS.write.limit, LIMITS.write.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const { igdb_game_id, score } = await request.json();

  if (igdb_game_id == null || score == null)
    return Response.json({ error: 'Faltan campos obligatorios' }, { status: 400 });

  const gameId = parseGameId(igdb_game_id);
  if (!gameId) return Response.json({ error: 'ID de juego inválido' }, { status: 400 });

  const s = parseFloat(score);
  if (isNaN(s) || s < 0 || s > 5 || (s * 2) % 1 !== 0)
    return Response.json({ error: 'Puntuación inválida (0–5 en pasos de 0.5)' }, { status: 400 });

  const client = await pool.connect();
  let rating;
  let backlog;
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO ratings (user_id, igdb_game_id, score)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, igdb_game_id)
       DO UPDATE SET score = EXCLUDED.score, updated_at = NOW()
       RETURNING *`,
      [user.id, gameId, s]
    );
    rating = result.rows[0];
    backlog = await markPlayedOnRating(client, user.id, gameId);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[ratings POST]', err);
    return Response.json({ error: 'No se ha podido guardar la puntuación.' }, { status: 500 });
  } finally {
    client.release();
  }

  // The game's community stats changed (score, and "N en backlog" when the backlog changed): the next
  // request (the author's own refetch) recomputes them.
  expireTags(TAGS.gameStats(gameId));

  // Log activity (fire-and-forget)
  pool.query(
    `INSERT INTO activity (user_id, igdb_game_id, type, metadata)
     VALUES ($1, $2, 'rating', $3::jsonb)`,
    [user.id, gameId, JSON.stringify({ score: s })]
  ).catch(() => {});

  // After the commit, so rating AND backlog achievements see the new rows (same check as a backlog add).
  const newAchievements = await checkAndUnlockAchievements(user.id);

  return Response.json({
    rating,
    new_achievements: newAchievements,
    // The game's backlog status after this rating, and whether this request changed it (clients update their
    // backlog buttons, profile tab and counters without refetching). previous = the status before (null = not
    // in the backlog).
    backlog_status: backlog.status,
    backlog_changed: backlog.changed,
    backlog_previous_status: backlog.previous,
  });
}

/**
 * DELETE /api/ratings?igdb_game_id= — removes my rating of a game. Idempotent ({removed: false} when there
 * was none). Keeps my review (reviews don't depend on a rating: they're shown without stars) and my backlog
 * status. Its feed activity goes too, so the feed doesn't show a score that no longer exists.
 */
export async function DELETE(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const rl = await checkSharedRateLimit(writeLimitKey(request, user), LIMITS.write.limit, LIMITS.write.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const gameId = parseGameId(request.nextUrl.searchParams.get('igdb_game_id'));
  if (!gameId) return Response.json({ error: 'ID de juego inválido' }, { status: 400 });

  const client = await pool.connect();
  let removed;
  try {
    await client.query('BEGIN');
    const deleted = await client.query(
      'DELETE FROM ratings WHERE user_id = $1 AND igdb_game_id = $2',
      [user.id, gameId]
    );
    await client.query(
      `DELETE FROM activity WHERE type = 'rating' AND user_id = $1 AND igdb_game_id = $2`,
      [user.id, gameId]
    );
    await client.query('COMMIT');
    removed = deleted.rowCount > 0;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[ratings DELETE]', err);
    return Response.json({ error: 'No se ha podido quitar la puntuación.' }, { status: 500 });
  } finally {
    client.release();
  }

  if (removed) expireTags(TAGS.gameStats(gameId)); // avg_score, total_ratings

  return Response.json({ removed });
}
