// Adult content filter: myRankee never lists or opens erotic / adults-only games (Google Play content rating;
// same rule for the web and the app). Pure module, unit-tested with `node --test`
// (src/lib/__tests__/adult-content.test.mjs). The server side (the cached AO ids) is
// src/lib/adult-content-filter.js.
//
// What counts as adult (checked against IGDB, 2026-12):
//   1. IGDB theme "Erotic" (id 42): ~10.8k games (HuniePop, Leisure Suit Larry, eroge visual novels…). No
//      mainstream game carries it. `themes != (42)` keeps games without any theme (IGDB treats an empty array as
//      "doesn't contain").
//   2. ESRB "AO" (Adults Only, age_rating_categories id 7): ~60 games, a third of them not tagged Erotic (Lula,
//      Riana Rouge, Playboy: The Mansion, Hatred, Manhunt 2 Uncut…). IGDB can't express "has no AO rating" in a
//      where clause (`age_ratings.rating_category != (7)` means "has SOME rating that isn't AO", and it also drops
//      every game without ratings), so these are excluded by id: `id != (…)`, ids loaded once a day.
//   3. "hentai" in the title: ~1k shovelware games with no theme and an ordinary rating (ESRB T + "Partial
//      Nudity"). The word has no innocent use in game titles. Other words were checked and rejected: "ecchi"
//      matches "Vecchio", "porn" "Drunken Robot Pornography", "sexy" "The Sexy Brutale", "xxx" Roman numerals.
// Not used: IGDB keywords ("nudity", "sexual content", "adult content", "fan service") tag GTA V, Skyrim,
// Baldur's Gate 3, God of War, GTA VI… ESRB/PEGI "Mature" / "18" are ordinary mature games.

export const EROTIC_THEME_ID = 42;
/** ESRB "AO" in IGDB's age_rating_categories. */
export const ADULTS_ONLY_RATING_CATEGORY = 7;
export const ADULT_TITLE_WORD = 'hentai';

/** Fields a single-game query must request for `isAdultGame`. */
export const ADULT_CHECK_FIELDS = 'name,themes,age_ratings.rating_category';

/**
 * The IGDB where clause that removes adult games, to AND with a query's own clauses. `adultsOnlyIds` (the AO
 * games) is sorted and deduplicated, so the clause — part of several cache keys — is the same whatever order the
 * ids came in.
 */
export function adultContentClause(adultsOnlyIds = []) {
  const clauses = [`themes != (${EROTIC_THEME_ID})`, `name !~ *"${ADULT_TITLE_WORD}"*`];
  const ids = [...new Set(adultsOnlyIds.filter((id) => Number.isInteger(id) && id > 0))].sort((a, b) => a - b);
  if (ids.length) clauses.push(`id != (${ids.join(',')})`);
  return clauses.join(' & ');
}

/**
 * The same rule for one game already fetched with ADULT_CHECK_FIELDS (game page, game API): no id list needed,
 * its own age ratings are in the answer. `themes` are ids; `age_ratings` objects with `rating_category`.
 */
export function isAdultGame(game) {
  if (!game) return false;
  if (game.themes?.some((t) => (typeof t === 'object' ? t?.id : t) === EROTIC_THEME_ID)) return true;
  if (game.age_ratings?.some((r) => r?.rating_category === ADULTS_ONLY_RATING_CATEGORY)) return true;
  return typeof game.name === 'string' && game.name.toLowerCase().includes(ADULT_TITLE_WORD);
}

/** The error of a game that exists but is filtered (game API 404, both clients show it). */
export const ADULT_GAME_UNAVAILABLE = 'Este juego no está disponible en myRankee.';
