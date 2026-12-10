import { unstable_cache, revalidateTag } from 'next/cache';
import { queryIGDB } from './igdb';

/**
 * Server-side cache for SHARED public data (Next's Data Cache: on Vercel it's shared by every function
 * instance of the deployment, so all users and both clients — web and app — hit the same entries,
 * even requests that carry an Authorization header, which the CDN never caches).
 *
 * Rules:
 * - Only cache data that is the same for everyone. Anything that depends on the viewer (their rating,
 *   viewer_liked, blocked users) is computed per request, outside these functions.
 * - Per-entity data (a game's stats) is tagged and expired by the write routes that change it
 *   (`expireTags`), so the author sees their change on the next request and everyone else right after.
 * - Global leaderboards (Inicio rows, feed "Tendencias") use a short TTL instead of being expired on every
 *   rating: unstable_cache serves the stale value while it refreshes in the background, so those rows are
 *   always fast and at most a few minutes behind.
 * - IGDB answers barely change: identical queries are cached for a day.
 *
 * Built on `unstable_cache` because this app doesn't use Cache Components (`'use cache'` needs the
 * `cacheComponents` flag, which changes how every route renders). Migrating later is mechanical.
 */

export const TAGS = {
  igdb: 'igdb',
  discover: 'discover',
  lists: 'lists',
  communityRatings: 'community-ratings',
  gameStats: (gameId) => `game-stats:${gameId}`,
};

export const TTL = {
  igdb: 24 * 60 * 60,
  discover: 30 * 60,
  leaderboard: 5 * 60,
  gameStats: 60 * 60,
};

/** `fn(...args)` cached under `key` + its arguments. */
export function cached(fn, key, { revalidate, tags }) {
  return unstable_cache(fn, key, { revalidate, tags });
}

const igdbQuery = unstable_cache(
  async (endpoint, body) => queryIGDB(endpoint, body),
  ['igdb-query-v1'],
  { revalidate: TTL.igdb, tags: [TAGS.igdb] }
);

/**
 * queryIGDB with a one-day shared cache, for DETERMINISTIC queries (ids, names: no "now" timestamps,
 * which would make every call a new key). Errors are not cached.
 */
export function queryIGDBCached(endpoint, body) {
  return igdbQuery(endpoint, String(body).replace(/\s+/g, ' ').trim());
}

/**
 * Cache-Control for responses that must always come from the server and never be shared (personal data,
 * live counts): `private` (no CDN copy) + `no-cache` (the browser asks again every time). Not `no-store`,
 * which would also keep the page that fetched it out of the browser's back/forward cache.
 */
export const NO_CACHE_HEADERS = { 'Cache-Control': 'private, no-cache, max-age=0, must-revalidate' };

/**
 * Expire tags right away (read-your-own-writes): the next request — the author's own refetch — gets
 * fresh data. Call it from write routes AFTER the database write. Never throws.
 */
export function expireTags(...tags) {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (err) {
      console.error('[cache] expire failed:', tag, err?.message);
    }
  }
}
