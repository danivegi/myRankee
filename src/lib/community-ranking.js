// myRankee community ranking: shared by the home "Mejor valorados" row (/api/discover/top-rated) and the game
// search sorts (/api/games/search). Pure module (no database, no Next imports): unit-tested with `node --test`.

/**
 * Ratings a game needs to enter a community ranking (the home row, the myRankee tier of "Puntuación" and of
 * "Relevancia" without text). Also `m` in the weighted average below.
 */
export const MIN_RATINGS = 3;

/**
 * IMDb-style weighted (Bayesian) average, so a game with 3 perfect scores doesn't beat one with 40 ratings
 * averaging 4.8:  WR = v/(v+m)·R + m/(v+m)·C
 *   R = the game's mean, v = its number of ratings, m = MIN_RATINGS, C = the mean of every community rating.
 * Only orders lists: cards show the plain mean.
 */
export function weightedRating(votes, mean, globalMean, m = MIN_RATINGS) {
  if (!(votes > 0)) return globalMean;
  return (votes / (votes + m)) * mean + (m / (votes + m)) * globalMean;
}

/** The same formula as a SQL expression (the top-rated query). `m` is a SQL parameter such as `$1`. */
export function weightedRatingSql({ votes, mean, globalMean, m }) {
  return `(${votes}::numeric / (${votes} + ${m})) * ${mean} + (${m}::numeric / (${votes} + ${m})) * ${globalMean}`;
}

/**
 * Per-game community stats from a ratings snapshot `{games: [{id, votes, mean}], mean}`:
 * Map id → {votes, mean, wr}.
 */
export function communityStats(snapshot) {
  const globalMean = snapshot?.mean ?? 0;
  const map = new Map();
  for (const g of snapshot?.games ?? []) {
    map.set(g.id, { votes: g.votes, mean: g.mean, wr: weightedRating(g.votes, g.mean, globalMean) });
  }
  return map;
}

/** Whether a game has enough ratings for the community tier. */
export const isRanked = (stats) => (stats?.votes ?? 0) >= MIN_RATINGS;

/**
 * The community score a game card shows (home rows, featured carousel, search results, list detail — web and app):
 * the plain mean rounded to one decimal + the number of ratings, only with ≥ MIN_RATINGS ratings; otherwise both
 * null and the card shows no score. Never IGDB's rating.
 */
export function communityScore(votes, mean) {
  if (!((votes ?? 0) >= MIN_RATINGS) || !Number.isFinite(mean)) return { average_score: null, total_ratings: null };
  return { average_score: Math.round(mean * 10) / 10, total_ratings: votes };
}

/** `games` with `average_score` / `total_ratings` from `communityStats()` (`idKey` = the field holding the IGDB id). */
export function withCommunityScores(games, stats, idKey = 'id') {
  return games.map((g) => {
    const s = stats?.get(g[idKey]);
    return { ...g, ...communityScore(s?.votes, s?.mean) };
  });
}

/** Community tier order for "Puntuación": WR, then more ratings, then the lowest id (a total order). */
export function byWeightedRating(stats) {
  return (a, b) => {
    const x = stats.get(a.id ?? a);
    const y = stats.get(b.id ?? b);
    return (y?.wr ?? 0) - (x?.wr ?? 0) || (y?.votes ?? 0) - (x?.votes ?? 0) || (a.id ?? a) - (b.id ?? b);
  };
}

/** Community tier order for "Relevancia" without text: more ratings, then WR, then the lowest id. */
export function byRatingsCount(stats) {
  return (a, b) => {
    const x = stats.get(a.id ?? a);
    const y = stats.get(b.id ?? b);
    return (y?.votes ?? 0) - (x?.votes ?? 0) || (y?.wr ?? 0) - (x?.wr ?? 0) || (a.id ?? a) - (b.id ?? b);
  };
}
