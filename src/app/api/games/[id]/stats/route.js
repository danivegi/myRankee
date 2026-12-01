import pool from '@/lib/db';
import { cached, TAGS, TTL } from '@/lib/cache';

async function loadStats(id) {
  const [ratings, reviews, backlog] = await Promise.all([
    pool.query(
      `SELECT ROUND(AVG(score)::numeric, 2) AS avg_score, COUNT(*) AS total_ratings
       FROM ratings WHERE igdb_game_id = $1`,
      [id]
    ),
    pool.query('SELECT COUNT(*) AS total_reviews FROM reviews WHERE igdb_game_id = $1', [id]),
    pool.query('SELECT COUNT(*) AS total_backlog FROM backlog WHERE igdb_game_id = $1', [id]),
  ]);
  return {
    avg_score:     parseFloat(ratings.rows[0].avg_score) || null,
    total_ratings: parseInt(ratings.rows[0].total_ratings),
    total_reviews: parseInt(reviews.rows[0].total_reviews),
    total_backlog: parseInt(backlog.rows[0].total_backlog),
  };
}

/**
 * Community stats of a game. Same for everyone → shared server cache per game, expired by every write
 * that changes it (rating, review create/delete, backlog add/remove: `expireTags(TAGS.gameStats(id))`),
 * so the author's next request already sees their change. The response itself is never reused by
 * browsers/CDN: `private` (no CDN copy) + `no-cache` (the browser must ask again every time), so every
 * request reaches the server, which answers from the cache. Not `no-store`: a fetch answered with
 * no-store keeps the game page out of the browser's back/forward cache.
 */
export async function GET(_request, { params }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(String(id))) {
    return Response.json({ error: 'ID de juego inválido' }, { status: 400 });
  }

  const stats = await cached(() => loadStats(id), ['game-stats', String(id)], {
    revalidate: TTL.gameStats,
    tags: [TAGS.gameStats(id)],
  })();

  return Response.json(stats, { headers: { 'Cache-Control': 'private, no-cache, max-age=0, must-revalidate' } });
}
