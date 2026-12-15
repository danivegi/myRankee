import { queryIGDB, coverUrl } from '@/lib/igdb';
import { translateGenre } from '@/lib/translations';
import { cached, TAGS, TTL } from '@/lib/cache';
import { adultContentFilter } from '@/lib/adult-content-filter';

// IGDB-only data, the same for everyone: shared server cache (also for app requests, which carry a
// token and so are never served by the CDN). The CDN header below still helps anonymous web visitors.
const load = cached(
  async () => {
    const now            = Math.floor(Date.now() / 1000);
    const sixMonthsAhead = now + 180 * 86400;

    const adultFilter = await adultContentFilter();
    const games = await queryIGDB('games', `
      fields id,name,cover.image_id,genres.name,first_release_date;
      where cover != null
        & first_release_date > ${now}
        & first_release_date < ${sixMonthsAhead}
        & version_parent = null
        & ${adultFilter};
      sort first_release_date asc;
      limit 10;
    `);

    const result = (games ?? []).map(g => ({
      id:           g.id,
      name:         g.name,
      cover:        coverUrl(g.cover?.image_id, 'cover_big'),
      genres:       g.genres?.map(gn => translateGenre(gn.name)) ?? [],
      // Preformatted Spanish text (the web shows it as is); IGDB dates are UTC midnights.
      release_date: g.first_release_date
        ? new Date(g.first_release_date * 1000).toLocaleDateString('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
        : null,
      // ISO 8601 calendar date (YYYY-MM-DD) for clients that format it themselves.
      release_date_iso: g.first_release_date
        ? new Date(g.first_release_date * 1000).toISOString().slice(0, 10)
        : null,
    }));

    return result;
  },
  ['discover-coming-soon-v2'],
  { revalidate: TTL.discover, tags: [TAGS.discover, TAGS.igdb] }
);

export async function GET() {
  try {
    return Response.json(await load(), {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' },
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
