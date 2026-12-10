import { test } from 'node:test';
import assert from 'node:assert/strict';

import { communityScore, communityStats, MIN_RATINGS, withCommunityScores } from '../community-ranking.js';

test('communityScore: only with ≥ MIN_RATINGS ratings, mean rounded to one decimal', () => {
  assert.equal(MIN_RATINGS, 3);
  assert.deepEqual(communityScore(3, 4.666), { average_score: 4.7, total_ratings: 3 });
  assert.deepEqual(communityScore(40, 4.25), { average_score: 4.3, total_ratings: 40 });
  assert.deepEqual(communityScore(2, 5), { average_score: null, total_ratings: null });
  assert.deepEqual(communityScore(1, 4), { average_score: null, total_ratings: null });
  assert.deepEqual(communityScore(undefined, undefined), { average_score: null, total_ratings: null });
  assert.deepEqual(communityScore(5, NaN), { average_score: null, total_ratings: null });
});

test('withCommunityScores: adds the score by id (any id field), null for unrated or under-threshold games', () => {
  const stats = communityStats({
    games: [
      { id: 1, votes: 12, mean: 4.71 },
      { id: 2, votes: 2, mean: 5 },
    ],
    mean: 3.8,
  });
  assert.deepEqual(
    withCommunityScores([{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }], stats),
    [
      { id: 1, name: 'A', average_score: 4.7, total_ratings: 12 },
      { id: 2, name: 'B', average_score: null, total_ratings: null },
      { id: 3, name: 'C', average_score: null, total_ratings: null },
    ]
  );
  assert.deepEqual(withCommunityScores([{ igdb_game_id: 1 }], stats, 'igdb_game_id'), [
    { igdb_game_id: 1, average_score: 4.7, total_ratings: 12 },
  ]);
  // Snapshot unavailable → every score null (a search or a list never fails because of it).
  assert.deepEqual(withCommunityScores([{ id: 1 }], null), [{ id: 1, average_score: null, total_ratings: null }]);
});
