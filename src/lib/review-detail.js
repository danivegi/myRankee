import pool from '@/lib/db';
import { coverUrl } from '@/lib/igdb';
import { queryIGDBCached } from '@/lib/cache';

/**
 * One review with its author, the game's basic info, the author's rating and the counts — the data behind
 * GET /api/reviews/[id] and the /review/[id] page (and its OG image). `viewerId` only fills `viewer_liked`
 * (false without it): the page renders with no viewer, so its HTML holds nothing personal.
 * Returns null when the id isn't a review (missing or deleted). Blocking is the caller's job (`user_id`).
 */
export async function loadReview(id, viewerId = null) {
  if (!/^\d{1,10}$/.test(String(id))) return null;

  const res = await pool.query(
    `SELECT r.id, r.igdb_game_id, r.user_id, r.content, r.created_at,
            u.username, u.nombre, u.apellido, u.avatar_url,
            rat.score,
            (SELECT COUNT(*) FROM review_likes l WHERE l.review_id = r.id)::int AS likes_count,
            COALESCE(r.comments_count, 0)::int AS comments_count,
            COALESCE(r.shares_count, 0)::int  AS shares_count,
            EXISTS (SELECT 1 FROM review_likes ul WHERE ul.review_id = r.id AND ul.user_id = $2) AS viewer_liked
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN ratings rat ON rat.user_id = r.user_id AND rat.igdb_game_id = r.igdb_game_id
     WHERE r.id = $1`,
    [Number(id), viewerId]
  );
  const row = res.rows[0];
  if (!row) return null;

  // The game from the shared IGDB cache; without IGDB the review still shows (no cover, "Juego #id").
  let game = { id: row.igdb_game_id, name: null, cover: null, year: null };
  try {
    const [g] = await queryIGDBCached(
      'games',
      `fields id,name,cover.image_id,first_release_date; where id = ${row.igdb_game_id}; limit 1;`
    );
    if (g) {
      game = {
        id: g.id,
        name: g.name ?? null,
        cover: coverUrl(g.cover?.image_id, 'cover_big'),
        year: g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null,
      };
    }
  } catch {
    // game keeps its id only
  }

  return {
    id: row.id,
    user_id: row.user_id,
    igdb_game_id: row.igdb_game_id,
    content: row.content,
    created_at: row.created_at,
    score: row.score, // numeric string ("4.5") or null, like the other review endpoints
    likes_count: row.likes_count,
    comments_count: row.comments_count,
    shares_count: row.shares_count,
    viewer_liked: row.viewer_liked,
    user: { username: row.username, nombre: row.nombre, apellido: row.apellido, avatar_url: row.avatar_url },
    game,
  };
}

/** The response shape (no internal user id). */
export function publicReview({ user_id, ...review }) {
  return review;
}

/** "Reseña de @ana sobre Hades" — page title and OG title. */
export function reviewTitle(review) {
  return `Reseña de @${review.user.username} sobre ${review.game.name ?? `Juego #${review.game.id}`}`;
}

/** The start of the review (≤ 160 chars, cut at a word) for descriptions. */
export function reviewExcerpt(content, max = 160) {
  const text = String(content ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
