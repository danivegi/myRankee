// node --test: the adult content filter (src/lib/adult-content.js), shared by every IGDB query that lists games
// and by the game page / game API.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ADULT_CHECK_FIELDS,
  ADULT_GAME_UNAVAILABLE,
  ADULTS_ONLY_RATING_CATEGORY,
  adultContentClause,
  EROTIC_THEME_ID,
  isAdultGame,
} from '../adult-content.js';

describe('adultContentClause', () => {
  it('excludes the Erotic theme and "hentai" titles', () => {
    assert.equal(EROTIC_THEME_ID, 42);
    assert.equal(adultContentClause(), 'themes != (42) & name !~ *"hentai"*');
    assert.equal(adultContentClause([]), 'themes != (42) & name !~ *"hentai"*');
  });

  it('excludes the adults-only games by id, sorted and deduplicated (a stable cache key)', () => {
    const a = adultContentClause([7857, 2387, 11679, 2387]);
    const b = adultContentClause([11679, 2387, 7857]);
    assert.equal(a, 'themes != (42) & name !~ *"hentai"* & id != (2387,7857,11679)');
    assert.equal(a, b);
  });

  it('ignores anything that is not a positive integer id (never breaks the IGDB query)', () => {
    assert.equal(
      adultContentClause([5, null, undefined, '12', 3.5, -1, 0, NaN]),
      'themes != (42) & name !~ *"hentai"* & id != (5)'
    );
  });
});

describe('isAdultGame', () => {
  it('requests what it checks', () => {
    assert.equal(ADULT_CHECK_FIELDS, 'name,themes,age_ratings.rating_category');
  });

  it('Erotic theme (ids, or expanded theme objects)', () => {
    assert.equal(isAdultGame({ name: 'HuniePop', themes: [27, 42] }), true);
    assert.equal(isAdultGame({ name: 'HuniePop', themes: [{ id: 42, name: 'Erotic' }] }), true);
  });

  it('ESRB Adults Only rating, even without the Erotic theme', () => {
    assert.equal(ADULTS_ONLY_RATING_CATEGORY, 7);
    assert.equal(
      isAdultGame({ name: 'Hatred', themes: [1, 19, 20], age_ratings: [{ rating_category: 12 }, { rating_category: 7 }] }),
      true
    );
  });

  it('"hentai" in the title, any case', () => {
    assert.equal(isAdultGame({ name: 'Hentai Secrets: Sexy Women', age_ratings: [{ rating_category: 5 }] }), true);
    assert.equal(isAdultGame({ name: 'Super HENTAI Puzzle' }), true);
  });

  it('ordinary mature games and games without themes or ratings stay', () => {
    assert.equal(
      isAdultGame({ name: 'The Witcher 3: Wild Hunt', themes: [1, 17, 38], age_ratings: [{ rating_category: 6 }, { rating_category: 12 }] }),
      false
    );
    assert.equal(isAdultGame({ name: 'The Sexy Brutale', themes: [43] }), false);
    assert.equal(isAdultGame({ name: 'Tetris' }), false);
    assert.equal(isAdultGame({ id: 1 }), false);
    assert.equal(isAdultGame(null), false);
    assert.equal(isAdultGame(undefined), false);
  });

  it('has a Spanish message for the 404', () => {
    assert.match(ADULT_GAME_UNAVAILABLE, /no está disponible/);
  });
});
