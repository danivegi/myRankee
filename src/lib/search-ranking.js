// Game search ordering (/api/games/search), the same for the web and the app. Pure module: unit-tested with
// `node --test` (src/lib/__tests__/search-ranking.test.mjs).
//
// "Puntuación"
//   1. myRankee tier: games with ≥ MIN_RATINGS community ratings, by weighted average (the home "Mejor valorados").
//   2. IGDB games with total_rating_count ≥ MIN_IGDB_RATING_COUNT, by total_rating.
//   3. The rest (few or no IGDB ratings), by total_rating_count (popularity).
// "Relevancia" without text (only filters)
//   1. myRankee tier, by number of ratings.  2. The rest by IGDB popularity (total_rating_count).
// "Relevancia" with text
//   Title match tiers (exact, whole words, word prefix, substring, other — IGDB full-text only); inside each tier
//   DLCs / expansions / bundles / packs go last, then popularity = IGDB total_rating_count boosted by every
//   myRankee rating (no minimum).
// Games with 1–2 myRankee ratings are never excluded: they're ordered with the IGDB games.

import { byRatingsCount, byWeightedRating, isRanked } from './community-ranking.js';

/** "Puntuación" tier 2 needs this many IGDB ratings (users + critics); fewer → tier 3. */
export const MIN_IGDB_RATING_COUNT = 20;

/** IGDB `game_type` ids sent to the end of their title-match tier: DLC, Expansion, Bundle, Pack / Addon. */
export const SECONDARY_GAME_TYPES = new Set([1, 2, 3, 13]);

/** Weight of myRankee ratings against IGDB ratings in the text-relevance popularity (both log-scaled). */
export const COMMUNITY_BOOST = 2;

/**
 * An exact title match leads only if the game is somewhat known (this many IGDB ratings, or any myRankee rating);
 * otherwise it counts as a whole-word match, so an obscure game called "Zelda" doesn't top "zelda".
 */
export const EXACT_MATCH_MIN_POPULARITY = 5;

/** Title-match tiers, best first. */
export const MATCH = { EXACT: 0, WORDS: 1, WORD_PREFIX: 2, SUBSTRING: 3, OTHER: 4 };

/**
 * Lowercase, no accents, no punctuation: "R.E.P.O." → "repo", "Pokémon: Edición Roja" → "pokemon edicion roja".
 * Dots and apostrophes join letters; any other non-letter/digit separates words.
 */
export function normalizeTitle(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.'’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** How a game's title matches the search text (`MATCH`). `popular`: see EXACT_MATCH_MIN_POPULARITY. */
export function titleMatchTier(name, query, { popular = true } = {}) {
  const q = normalizeTitle(query);
  const n = normalizeTitle(name);
  if (!q || !n) return MATCH.OTHER;
  if (n === q) return popular ? MATCH.EXACT : MATCH.WORDS;
  if (` ${n} `.includes(` ${q} `)) return MATCH.WORDS;
  if (` ${n}`.includes(` ${q}`)) return MATCH.WORD_PREFIX;
  if (n.includes(q) || n.replace(/ /g, '').includes(q.replace(/ /g, ''))) return MATCH.SUBSTRING;
  return MATCH.OTHER;
}

const votesOf = (stats, id) => stats.get(id)?.votes ?? 0;
const igdbCount = (g) => g.total_rating_count ?? 0;

/** IGDB popularity boosted by myRankee ratings (log-scaled, so neither swamps the other). */
export function popularity(game, stats) {
  return Math.log10(1 + igdbCount(game)) + COMMUNITY_BOOST * Math.log10(1 + votesOf(stats, game.id));
}

/** "Relevancia" with text: match tier, main games before add-ons, popularity, id. */
export function byTextRelevance(query, stats) {
  const memo = new Map();
  const info = (g) => {
    let i = memo.get(g.id);
    if (!i) {
      const popular = igdbCount(g) >= EXACT_MATCH_MIN_POPULARITY || votesOf(stats, g.id) > 0;
      i = {
        tier: titleMatchTier(g.name, query, { popular }),
        addOn: SECONDARY_GAME_TYPES.has(g.game_type) ? 1 : 0,
        pop: popularity(g, stats),
      };
      memo.set(g.id, i);
    }
    return i;
  };
  return (a, b) => {
    const x = info(a);
    const y = info(b);
    return x.tier - y.tier || x.addOn - y.addOn || y.pop - x.pop || a.id - b.id;
  };
}

/** IGDB popularity, then the lowest id. */
export const byIgdbPopularity = (a, b) => igdbCount(b) - igdbCount(a) || a.id - b.id;

/** IGDB score, games without one last, then the lowest id. */
const byIgdbRating = (a, b) => {
  const x = a.total_rating;
  const y = b.total_rating;
  if (x == null || y == null) return (x == null) - (y == null) || a.id - b.id;
  return y - x || a.id - b.id;
};

/** "Puntuación" tier of a game: 0 myRankee, 1 IGDB with enough ratings, 2 the rest. */
export function scoreTier(game, stats) {
  if (isRanked(stats.get(game.id))) return 0;
  if (game.total_rating != null && igdbCount(game) >= MIN_IGDB_RATING_COUNT) return 1;
  return 2;
}

/** "Puntuación" over an in-memory candidate set (text and backlog searches). */
export function byScore(stats) {
  const community = byWeightedRating(stats);
  return (a, b) => {
    const ta = scoreTier(a, stats);
    const tb = scoreTier(b, stats);
    if (ta !== tb) return ta - tb;
    if (ta === 0) return community(a, b);
    if (ta === 1) return byIgdbRating(a, b);
    return byIgdbPopularity(a, b) || byIgdbRating(a, b);
  };
}

/** "Relevancia" without text over an in-memory candidate set (backlog searches). */
export function byRelevanceWithoutText(stats) {
  const community = byRatingsCount(stats);
  return (a, b) => {
    const ra = isRanked(stats.get(a.id));
    const rb = isRanked(stats.get(b.id));
    if (ra !== rb) return ra ? -1 : 1;
    return ra ? community(a, b) : byIgdbPopularity(a, b);
  };
}

/**
 * Where one page of a list made of consecutive tiers comes from. `counts[i]` = size of tier i (only the last can
 * be null = unknown); `offset`/`size` = the page in the whole list. → [{tier, offset, limit}] (offsets inside each
 * tier), in order. Consecutive pages never overlap and never leave a gap.
 */
export function pageSlices(counts, offset, size) {
  const slices = [];
  let start = 0;
  let position = offset;
  let need = size;
  for (let tier = 0; tier < counts.length && need > 0; tier++) {
    const count = counts[tier];
    const end = count == null ? Infinity : start + count;
    if (position < end) {
      const inner = position - start;
      const limit = count == null ? need : Math.min(need, count - inner);
      if (limit > 0) {
        slices.push({ tier, offset: inner, limit });
        need -= limit;
        position += limit;
      }
    }
    if (count == null) break;
    start = end;
  }
  return slices;
}

/** Sum of the tier sizes, or null when one is unknown. */
export function tiersTotal(counts) {
  return counts.some((c) => c == null) ? null : counts.reduce((sum, c) => sum + c, 0);
}

/** `items` in chunks of `size` (IGDB takes at most 500 ids per query). */
export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * The next midnight UTC after `date` (the end of its UTC day), in Unix seconds. "Released before this" includes
 * today's releases and stays the same all day, so the queries can be cached.
 */
export function endOfUtcDay(date = new Date()) {
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1) / 1000);
}
