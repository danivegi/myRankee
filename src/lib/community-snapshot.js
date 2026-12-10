import pool from '@/lib/db';
import { cached, TAGS, TTL } from '@/lib/cache';
import { queryIGDB } from '@/lib/igdb';
import { chunk } from '@/lib/search-ranking';
import { communityStats, MIN_RATINGS, withCommunityScores } from '@/lib/community-ranking';

// Server-side inputs of the community-aware search sorts (src/lib/search-ranking.js), cached for a few minutes
// (TTL.leaderboard) like the home leaderboards: every page of one search uses the same snapshot, so pages don't
// shift while someone scrolls, and a new rating shows within ~5 minutes. Not expired on each rating.

/**
 * Every rated game's `{id, votes, mean}` + the mean of every rating (C in the weighted average). Small: one row
 * per rated game. Plain JSON (unstable_cache serializes it): build the lookup with `communityStats()`.
 */
export const loadRatingsSnapshot = cached(
  async () => {
    const [perGame, overall] = await Promise.all([
      pool.query(
        `SELECT igdb_game_id AS id, COUNT(*)::int AS votes, AVG(score)::float AS mean
         FROM ratings
         GROUP BY igdb_game_id`
      ),
      pool.query('SELECT AVG(score)::float AS mean FROM ratings'),
    ]);
    return { games: perGame.rows, mean: overall.rows[0]?.mean ?? 0 };
  },
  ['community-ratings-snapshot-v1'],
  { revalidate: TTL.leaderboard, tags: [TAGS.communityRatings] }
);

/**
 * `games` with their community score (`average_score` / `total_ratings`, see `communityScore`) from the cached
 * snapshot: no query per game. Can lag a new rating by a few minutes, like the home rows. If the snapshot can't be
 * read the games keep null scores (a search or a list never fails because of it).
 */
export async function addCommunityScores(games, idKey = 'id') {
  if (!games.length) return games;
  let stats = null;
  try {
    stats = communityStats(await loadRatingsSnapshot());
  } catch (err) {
    console.error('[community-snapshot]', err);
  }
  return withCommunityScores(games, stats, idKey);
}

const IGDB_MAX_IDS = 500;

/**
 * Step 1 of the filter-only sorts: which games of the myRankee tier (≥ MIN_RATINGS ratings) match the filters
 * (`where` = the IGDB clauses of the search, with "now" rounded to the day so the key is stable). One IGDB query
 * per 500 ranked games; cached per filter combination for a few minutes. → the matching ids (unordered).
 */
export const rankedGamesMatching = cached(
  async (where) => {
    const snapshot = await loadRatingsSnapshot();
    const ranked = snapshot.games.filter((g) => g.votes >= MIN_RATINGS).map((g) => g.id);
    if (!ranked.length) return [];
    const batches = await Promise.all(
      chunk(ranked, IGDB_MAX_IDS).map((ids) =>
        queryIGDB('games', `fields id; where ${where} & id = (${ids.join(',')}); limit ${ids.length};`)
      )
    );
    return batches.flatMap((rows) => (rows ?? []).map((g) => g.id));
  },
  ['search-ranked-matching-v1'],
  { revalidate: TTL.leaderboard, tags: [TAGS.communityRatings] }
);

/** `games/count` for a tier of a filter-only search, cached per where clause for a few minutes. */
export const countGamesCached = cached(
  async (where) => (await queryIGDB('games/count', `where ${where};`))?.count ?? null,
  ['search-tier-count-v1'],
  { revalidate: TTL.leaderboard, tags: [TAGS.igdb] }
);
