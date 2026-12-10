// node --test: game search ordering (src/lib/search-ranking.js) and the shared community ranking.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  byRatingsCount,
  byWeightedRating,
  communityStats,
  isRanked,
  MIN_RATINGS,
  weightedRating,
  weightedRatingSql,
} from '../community-ranking.js';
import {
  byRelevanceWithoutText,
  byScore,
  byTextRelevance,
  chunk,
  MATCH,
  MIN_IGDB_RATING_COUNT,
  normalizeTitle,
  pageSlices,
  scoreTier,
  endOfUtcDay,
  tiersTotal,
  titleMatchTier,
} from '../search-ranking.js';

const ids = (games) => games.map((g) => g.id);
const statsOf = (rows, mean = 3.5) => communityStats({ games: rows, mean });

describe('community ranking (shared with the home "Mejor valorados" row)', () => {
  it('needs 3 ratings, the same threshold as the home row', () => {
    assert.equal(MIN_RATINGS, 3);
    assert.equal(isRanked({ votes: 3 }), true);
    assert.equal(isRanked({ votes: 2 }), false);
    assert.equal(isRanked(undefined), false);
  });

  it('weighted average: WR = v/(v+m)·R + m/(v+m)·C', () => {
    assert.equal(weightedRating(3, 5, 3.5), 0.5 * 5 + 0.5 * 3.5);
    assert.ok(Math.abs(weightedRating(40, 4.8, 3.5) - ((40 / 43) * 4.8 + (3 / 43) * 3.5)) < 1e-12);
    // 3 perfect scores don't beat 40 ratings averaging 4.8.
    assert.ok(weightedRating(3, 5, 3.5) < weightedRating(40, 4.8, 3.5));
    assert.equal(weightedRating(0, 0, 3.5), 3.5);
  });

  it('the SQL form is the formula the top-rated query always used', () => {
    assert.equal(
      weightedRatingSql({ votes: 'g.votes', mean: 'g.mean', globalMean: 'o.mean', m: '$1' }),
      '(g.votes::numeric / (g.votes + $1)) * g.mean + ($1::numeric / (g.votes + $1)) * o.mean'
    );
  });

  it('orders by WR (Puntuación) or by number of ratings (Relevancia), ties by id', () => {
    const stats = statsOf([
      { id: 1, votes: 3, mean: 5 },
      { id: 2, votes: 40, mean: 4.8 },
      { id: 3, votes: 10, mean: 3 },
      { id: 4, votes: 10, mean: 3 },
    ]);
    assert.deepEqual([1, 2, 3, 4].sort(byWeightedRating(stats)), [2, 1, 3, 4]);
    assert.deepEqual([1, 2, 3, 4].sort(byRatingsCount(stats)), [2, 3, 4, 1]);
  });
});

describe('normalizeTitle / titleMatchTier', () => {
  it('ignores case, accents and punctuation', () => {
    assert.equal(normalizeTitle('R.E.P.O.'), 'repo');
    assert.equal(normalizeTitle('Pokémon: Edición  Roja'), 'pokemon edicion roja');
    assert.equal(normalizeTitle("Assassin's Creed® II"), 'assassins creed ii');
    assert.equal(normalizeTitle('Spider-Man'), 'spider man');
  });

  it('exact, whole words, word prefix, substring, other', () => {
    assert.equal(titleMatchTier('Zelda', 'zelda'), MATCH.EXACT);
    assert.equal(titleMatchTier('The Legend of Zelda: Breath of the Wild', 'Zelda'), MATCH.WORDS);
    assert.equal(titleMatchTier('Zelda II: The Adventure of Link', 'zelda'), MATCH.WORDS);
    assert.equal(titleMatchTier('The Legend of Zelda', 'zeld'), MATCH.WORD_PREFIX);
    assert.equal(titleMatchTier('Marvel’s Spider-Man', 'spiderman'), MATCH.SUBSTRING);
    assert.equal(titleMatchTier('Bowser Jr.', 'owser'), MATCH.SUBSTRING);
    assert.equal(titleMatchTier('Breath of the Wild', 'zelda'), MATCH.OTHER); // IGDB full-text only (alt name)
    assert.equal(titleMatchTier('R.E.P.O.', 'repo'), MATCH.EXACT);
  });

  it('an exact match only leads when the game is somewhat known', () => {
    assert.equal(titleMatchTier('Zelda', 'zelda', { popular: false }), MATCH.WORDS);
  });
});

describe('Relevancia with text', () => {
  const games = [
    { id: 10, name: 'Zelda', total_rating_count: 0, game_type: 0 }, // obscure exact match
    { id: 7346, name: 'The Legend of Zelda: Breath of the Wild', total_rating_count: 3061, game_type: 0 },
    { id: 1029, name: 'The Legend of Zelda: Ocarina of Time', total_rating_count: 2201, game_type: 0 },
    { id: 50, name: 'The Legend of Zelda: Breath of the Wild - Expansion Pass', total_rating_count: 4000, game_type: 1 },
    { id: 60, name: 'Zelda Bundle', total_rating_count: 5000, game_type: 3 },
    { id: 70, name: 'Zeldarian Quest', total_rating_count: 900, game_type: 0 }, // word prefix
    { id: 80, name: 'Hyrule Warriors', total_rating_count: 800, game_type: 0 }, // full-text only
  ];

  it('typing "zelda": Zelda games first, by popularity; add-ons after the main games of their tier', () => {
    const sorted = [...games].sort(byTextRelevance('zelda', new Map()));
    assert.deepEqual(ids(sorted), [7346, 1029, 10, 60, 50, 70, 80]);
  });

  it('a well-known exact match leads', () => {
    const stats = statsOf([{ id: 10, votes: 1, mean: 4 }]); // one myRankee rating makes it "known"
    const sorted = [...games].sort(byTextRelevance('zelda', stats));
    assert.equal(sorted[0].id, 10);
  });

  it('myRankee ratings (any number) boost similar matches', () => {
    const stats = statsOf([{ id: 1029, votes: 2, mean: 5 }]);
    const sorted = [...games].sort(byTextRelevance('zelda', stats));
    // 2 ratings: log10(3)*2 ≈ 0.95 → Ocarina (log10 2202 ≈ 3.34 → 4.30) passes BotW (log10 3062 ≈ 3.49).
    assert.deepEqual(ids(sorted).slice(0, 2), [1029, 7346]);
  });
});

describe('Puntuación', () => {
  const stats = statsOf([
    { id: 1, votes: 3, mean: 4.5 },
    { id: 2, votes: 12, mean: 4.4 },
    { id: 3, votes: 2, mean: 5 }, // 1–2 ratings: not excluded, ordered with the IGDB games
  ]);
  const games = [
    { id: 3, total_rating: 70, total_rating_count: 50 },
    { id: 4, total_rating: 100, total_rating_count: MIN_IGDB_RATING_COUNT - 1 }, // few IGDB ratings
    { id: 5, total_rating: 91, total_rating_count: 300 },
    { id: 6, total_rating: null, total_rating_count: null },
    { id: 1, total_rating: 60, total_rating_count: 5 },
    { id: 2, total_rating: 80, total_rating_count: 900 },
    { id: 7, total_rating: 88, total_rating_count: MIN_IGDB_RATING_COUNT },
  ];

  it('tiers: myRankee (≥ 3 ratings, WR) → IGDB with ≥ 20 ratings (score) → the rest (popularity)', () => {
    assert.equal(MIN_IGDB_RATING_COUNT, 20);
    const sorted = [...games].sort(byScore(stats));
    assert.deepEqual(ids(sorted), [2, 1, 5, 7, 3, 4, 6]);
    assert.deepEqual(sorted.map((g) => scoreTier(g, stats)), [0, 0, 1, 1, 1, 2, 2]);
  });
});

describe('Relevancia without text (filters only)', () => {
  it('myRankee tier by number of ratings, then IGDB popularity', () => {
    const stats = statsOf([
      { id: 1, votes: 3, mean: 4 },
      { id: 2, votes: 9, mean: 2 },
      { id: 3, votes: 1, mean: 5 },
    ]);
    const games = [
      { id: 3, total_rating_count: 10 },
      { id: 1, total_rating_count: 0 },
      { id: 4, total_rating_count: 5000 },
      { id: 2, total_rating_count: 1 },
      { id: 5, total_rating_count: 10 },
    ];
    assert.deepEqual(ids([...games].sort(byRelevanceWithoutText(stats))), [2, 1, 4, 3, 5]);
  });
});

describe('pageSlices (tiers paged as one list)', () => {
  /** Every page until the end, flattened to [tier, index] pairs. */
  function walk(counts, size, pages = 100) {
    const seen = [];
    for (let page = 0; page < pages; page++) {
      for (const { tier, offset, limit } of pageSlices(counts, page * size, size)) {
        for (let i = 0; i < limit; i++) seen.push(`${tier}:${offset + i}`);
      }
    }
    return seen;
  }

  it('no duplicates and no gaps across page boundaries', () => {
    for (const counts of [[3, 30, 7], [0, 25, 0], [25, 25], [1, 0, 0, 49], [0, 0], [60]]) {
      for (const size of [25, 7, 1]) {
        const expected = counts.flatMap((c, tier) => Array.from({ length: c }, (_, i) => `${tier}:${i}`));
        assert.deepEqual(walk(counts, size), expected, `counts ${counts} size ${size}`);
      }
    }
  });

  it('a page that straddles two tiers takes the end of one and the start of the next', () => {
    assert.deepEqual(pageSlices([30, 100], 25, 25), [
      { tier: 0, offset: 25, limit: 5 },
      { tier: 1, offset: 0, limit: 20 },
    ]);
    assert.deepEqual(pageSlices([30, 100], 50, 25), [{ tier: 1, offset: 20, limit: 25 }]);
    assert.deepEqual(pageSlices([30, 100], 200, 25), []);
  });

  it('an unknown last tier keeps paging; totals', () => {
    assert.deepEqual(pageSlices([10, null], 25, 25), [{ tier: 1, offset: 15, limit: 25 }]);
    assert.equal(tiersTotal([10, 20, 5]), 35);
    assert.equal(tiersTotal([10, null]), null);
  });
});

describe('helpers', () => {
  it('chunk', () => {
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.deepEqual(chunk([], 500), []);
  });

  it('endOfUtcDay: the next midnight UTC, the same value all day (today\'s releases included)', () => {
    const nextMidnight = Date.UTC(2026, 11, 11) / 1000;
    assert.equal(endOfUtcDay(new Date('2026-12-10T00:00:00Z')), nextMidnight);
    assert.equal(endOfUtcDay(new Date('2026-12-10T23:59:59Z')), nextMidnight);
    const releasedToday = Date.UTC(2026, 11, 10, 15) / 1000;
    assert.ok(releasedToday < endOfUtcDay(new Date('2026-12-10T08:00:00Z')));
    // Month / year rollover.
    assert.equal(endOfUtcDay(new Date('2026-12-31T22:00:00Z')), Date.UTC(2027, 0, 1) / 1000);
  });
});
