import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  allowsNotification,
  DEFAULT_PREFERENCES,
  parsePreferences,
  pickPreferenceUpdates,
  PREFERENCE_KEYS,
  preferenceKeyFor,
} from '../notification-rules.js';

test('every preference defaults to on, "Logros desbloqueados" (achievements) included', () => {
  assert.deepEqual(PREFERENCE_KEYS, [
    'review_likes', 'comments_on_reviews', 'new_followers', 'follows_back', 'list_likes', 'achievements',
  ]);
  for (const key of PREFERENCE_KEYS) assert.equal(DEFAULT_PREFERENCES[key], true);
});

test('preferenceKeyFor: every user-facing type has its own preference', () => {
  assert.equal(preferenceKeyFor('like'), 'review_likes');
  assert.equal(preferenceKeyFor('comment'), 'comments_on_reviews');
  assert.equal(preferenceKeyFor('follow'), 'new_followers');
  // Bug fixed: follows_back was never used.
  assert.equal(preferenceKeyFor('follow', { followBack: true }), 'follows_back');
  // Bug fixed: list follows had no preference ("Likes en tus listas" did nothing).
  assert.equal(preferenceKeyFor('list_follow'), 'list_likes');
  assert.equal(preferenceKeyFor('achievement'), 'achievements');
  // Moderation notices can't be turned off.
  for (const type of ['warning', 'content_deleted', 'suspended', 'report_reviewed']) {
    assert.equal(preferenceKeyFor(type), null);
  }
});

test('parsePreferences: stored JSONB, JSON text, nothing or garbage → defaults merged', () => {
  assert.deepEqual(parsePreferences(null), { ...DEFAULT_PREFERENCES });
  assert.deepEqual(parsePreferences({ review_likes: false }), { ...DEFAULT_PREFERENCES, review_likes: false });
  assert.deepEqual(parsePreferences('{"list_likes":false}'), { ...DEFAULT_PREFERENCES, list_likes: false });
  assert.deepEqual(parsePreferences('not json'), { ...DEFAULT_PREFERENCES });
  // Unknown keys and non-booleans are dropped.
  assert.deepEqual(parsePreferences({ achievements: 'no', other: false }), { ...DEFAULT_PREFERENCES });
});

test('allowsNotification: off only when that exact preference is false', () => {
  const stored = { new_followers: false, follows_back: true, list_likes: false };
  assert.equal(allowsNotification(stored, 'follow'), false);
  assert.equal(allowsNotification(stored, 'follow', { followBack: true }), true);
  assert.equal(allowsNotification(stored, 'list_follow'), false);
  assert.equal(allowsNotification(stored, 'like'), true);
  assert.equal(allowsNotification({ achievements: false }, 'achievement'), false);
  assert.equal(allowsNotification(null, 'achievement'), true);
  assert.equal(allowsNotification({ review_likes: false }, 'warning'), true);
});

test('pickPreferenceUpdates: only known boolean keys (a PUT can send just one)', () => {
  assert.deepEqual(pickPreferenceUpdates({ achievements: false }), { achievements: false });
  assert.deepEqual(
    pickPreferenceUpdates({ review_likes: true, list_likes: 'false', hacked: true, follows_back: false }),
    { review_likes: true, follows_back: false }
  );
  assert.deepEqual(pickPreferenceUpdates(null), {});
});
