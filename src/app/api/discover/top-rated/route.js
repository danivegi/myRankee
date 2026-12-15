import pool from '@/lib/db';
import { queryIGDB, coverUrl } from '@/lib/igdb';
import { translateGenre } from '@/lib/translations';
import { cached, TAGS, TTL } from '@/lib/cache';
import { adultContentFilter } from '@/lib/adult-content-filter';
import { MIN_RATINGS, weightedRatingSql } from '@/lib/community-ranking';

// "Mejor puntuados por la comunidad": a global leaderboard, the same for everyone. Shared server
// cache with a short TTL (served stale while it refreshes), not expired on every rating: one rating
// rarely moves it, and recomputing means IGDB calls. At most ~5 minutes behind.

// MIN_RATINGS (ratings a game needs to enter the community ranking; also `m` in the weighted average) and the
// weighted average itself are shared with the search sorts: src/lib/community-ranking.js.
const TOP_SIZE = 10;

const load = cached(
  async () => {
    // ── Step 1: community top-rated ───────────────────────────────────────────
    // Ordered by the weighted (Bayesian) average of community-ranking.js:  WR = v/(v+m)·R + m/(v+m)·C
    //   R = the game's mean, v = its number of ratings, m = MIN_RATINGS, C = the mean of every community rating.
    // WR only orders the list: the card shows the plain average (average_score) and total_ratings.
    // Ties: more ratings first, then the lowest id (a stable order).
    const res = await pool.query(
      `WITH per_game AS (
         SELECT igdb_game_id, AVG(score) AS mean, COUNT(*) AS votes
         FROM ratings
         GROUP BY igdb_game_id
       ),
       overall AS (
         SELECT AVG(score) AS mean FROM ratings
       )
       SELECT g.igdb_game_id,
              ROUND(g.mean::numeric, 1) AS avg_score,
              g.votes::int              AS total_ratings
       FROM per_game g CROSS JOIN overall o
       WHERE g.votes >= $1
       ORDER BY ${weightedRatingSql({ votes: 'g.votes', mean: 'g.mean', globalMean: 'o.mean', m: '$1' })} DESC,
                g.votes DESC,
                g.igdb_game_id ASC
       LIMIT $2`,
      [MIN_RATINGS, TOP_SIZE]
    );

    // Adult games never show (src/lib/adult-content.js), not even when the community rated them.
    const adultFilter = await adultContentFilter();

    let communityGames = [];
    if (res.rows.length) {
      const ids = res.rows.map(r => r.igdb_game_id);

      const games = await queryIGDB('games', `
        fields id,name,cover.image_id,genres.name,first_release_date;
        where id = (${ids.join(',')}) & ${adultFilter};
        limit ${ids.length};
      `);
      const gameById = new Map((games ?? []).map(g => [g.id, g]));

      // The query's order (IGDB answers in its own order). A game IGDB doesn't return is dropped.
      communityGames = res.rows
        .filter(r => gameById.has(r.igdb_game_id))
        .map(r => {
          const g = gameById.get(r.igdb_game_id);
          return {
            id:            g.id,
            name:          g.name,
            cover:         coverUrl(g.cover?.image_id, 'cover_big'),
            genres:        g.genres?.map(gn => translateGenre(gn.name)) ?? [],
            year:          g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null,
            average_score: parseFloat(r.avg_score),
            total_ratings: r.total_ratings,
            source:        'community',
          };
        });
    }

    // ── Step 2: fill remaining slots with IGDB top-rated ─────────────────────
    const needed = TOP_SIZE - communityGames.length;
    let igdbFill = [];

    if (needed > 0) {
      const now        = Math.floor(Date.now() / 1000);
      const excludeIds = communityGames.map(g => g.id);
      const excludeClause =
        excludeIds.length > 0 ? `& id != (${excludeIds.join(',')})` : '';

      const igdbResults = await queryIGDB('games', `
        fields id,name,cover.image_id,genres.name,first_release_date,rating;
        where cover != null
          & first_release_date < ${now}
          & version_parent = null
          & rating != null
          & rating_count > 1000
          & ${adultFilter}
          ${excludeClause};
        sort rating desc;
        limit ${needed};
      `);

      igdbFill = (igdbResults ?? []).map(g => ({
        id:     g.id,
        name:   g.name,
        cover:  coverUrl(g.cover?.image_id, 'cover_big'),
        genres: g.genres?.map(gn => translateGenre(gn.name)) ?? [],
        year:   g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null,
        rating: g.rating ? Math.round(g.rating / 20 * 10) / 10 : null,
        source: 'igdb',
      }));
    }

    return [...communityGames, ...igdbFill];
  },
  ['discover-top-rated-v2'],
  { revalidate: TTL.leaderboard, tags: [TAGS.discover] }
);

export async function GET() {
  try {
    return Response.json(await load(), {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
