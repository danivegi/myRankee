import { cached, TAGS, TTL } from '@/lib/cache';
import { queryIGDB } from '@/lib/igdb';
import { ADULTS_ONLY_RATING_CATEGORY, adultContentClause } from '@/lib/adult-content';

// Server side of src/lib/adult-content.js: the where clause every IGDB query that LISTS games adds (search, Inicio
// rows, carousel, banner search, feed Tendencias, sitemap).

/** Ids of every ESRB "AO" game (~60; IGDB's max limit is 500), sorted. Shared cache, refreshed once a day. */
const loadAdultsOnlyIds = cached(
  async () => {
    const rows = await queryIGDB(
      'games',
      `fields id; where age_ratings.rating_category = (${ADULTS_ONLY_RATING_CATEGORY}); sort id asc; limit 500;`
    );
    return (rows ?? []).map((g) => g.id);
  },
  ['adults-only-ids-v1'],
  { revalidate: TTL.igdb, tags: [TAGS.igdb] }
);

/**
 * `themes != (42) & name !~ *"hentai"* & id != (AO ids)`, to AND with a query's clauses. Never throws: when the AO
 * ids can't be loaded the clause keeps the theme and title rules (a search never fails because of the filter).
 */
export async function adultContentFilter() {
  try {
    return adultContentClause(await loadAdultsOnlyIds());
  } catch (err) {
    console.error('[adult-content] AO ids unavailable:', err?.message);
    return adultContentClause([]);
  }
}
