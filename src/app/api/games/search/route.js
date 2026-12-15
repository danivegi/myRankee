import { queryIGDB, coverUrl } from '@/lib/igdb';
import { translateGenre, translatePlatform } from '@/lib/translations';
import pool from '@/lib/db';
import { optionalUser } from '@/lib/auth';
import { communityStats, byRatingsCount, byWeightedRating } from '@/lib/community-ranking';
import { addCommunityScores, countGamesCached, loadRatingsSnapshot, rankedGamesMatching } from '@/lib/community-snapshot';
import { adultContentFilter } from '@/lib/adult-content-filter';
import {
  byRelevanceWithoutText,
  byScore,
  byTextRelevance,
  MIN_IGDB_RATING_COUNT,
  pageSlices,
  endOfUtcDay,
  tiersTotal,
} from '@/lib/search-ranking';

const PAGE_SIZE = 25;

const PLATFORM_IDS = {
  'PlayStation 5':      167,
  'PlayStation 4':       48,
  'PlayStation 3':        9,
  'PlayStation 2':        8,
  'PlayStation':          7,
  'PS Vita':             46,
  'PSP':                 38,
  'Xbox Series X|S':    169,
  'Xbox One':            49,
  'Xbox 360':            12,
  'Xbox':                11,
  // TODO(verify): IGDB id of "Nintendo Switch 2" not confirmed yet.
  'Nintendo Switch 2':  508,
  'Nintendo Switch':    130,
  'Wii U':               41,
  'Wii':                  5,
  'GameCube':            21,
  'Nintendo 64':          4,
  'SNES':                19,
  'NES':                 18,
  'Nintendo 3DS':        37,
  'Nintendo DS':         20,
  'Game Boy Advance':    24,
  'Game Boy Color':      22,
  'Game Boy':            33,
  'PC':                  [6, 14, 3, 13],  // Win, Mac, Linux, DOS
  'Dreamcast':           23,
  'Saturn':              32,
  'Mega Drive':          29,
  'Android':             34,
  'iOS':                 39,
};

const GENRE_CONDITIONS = {
  'RPG':        'genres = (12)',
  'Acción':     '(genres = (4) | genres = (5) | genres = (25))',
  'Aventura':   'genres = (31)',
  'Estrategia': '(genres = (11) | genres = (15) | genres = (16))',
  'Indie':      'genres = (32)',
  'Deportes':   'genres = (14)',
  'Terror':     'themes = (19)',
};

// "Puntuación mínima" (min_rating): stars → IGDB total_rating ≥ these values, the same score the "Puntuación"
// sort uses (IGDB users + critics).
const RATING_THRESHOLD = { '5': 90, '4': 80, '3': 60, '2': 40, '1': 20 };

const FIELDS = 'fields id,name,cover.image_id,rating,total_rating,total_rating_count,genres.name,platforms.name,first_release_date';

// ── Sorting ───────────────────────────────────────────────────────────────────
// sort_by: the web sends the lowercased chip label (relevancia, puntuación, recientes, nombre).
// Accents and case are ignored; anything else means relevancia.
// "Relevancia" and "Puntuación" mix myRankee ratings with IGDB data: see src/lib/search-ranking.js.
const SORTS = ['relevancia', 'puntuacion', 'recientes', 'nombre'];

function parseSort(raw) {
  const key = (raw ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  return SORTS.includes(key) ? key : 'relevancia';
}

// IGDB sort of the text query's 500-game candidate fetch, and of the unchanged filter-only sorts. "Relevancia" and
// "Puntuación" fetch the 500 most popular matches (by IGDB ratings count) and order them here: fetching by
// total_rating would fill the 500 with barely rated games.
const IGDB_SORT = {
  relevancia: 'total_rating_count desc',
  puntuacion: 'total_rating_count desc',
  recientes:  'first_release_date desc',
  nombre:     'name asc',
};

// Text and backlog searches rank a bounded candidate set here, with a TOTAL order (ties → IGDB id),
// then page through it: pages never overlap or skip, and `total` is exactly what can be paged.
const MAX_CANDIDATES = 500; // IGDB's max `limit`
const SORT_FIELDS = 'fields id,name,rating,total_rating,total_rating_count,first_release_date,game_type';

const byId = (a, b) => a.id - b.id;

/** Descending by a numeric field; games without it go last. */
function descBy(field) {
  return (a, b) => {
    const x = a[field];
    const y = b[field];
    if (x == null || y == null) return (x == null) - (y == null) || byId(a, b);
    return y - x || byId(a, b);
  };
}

const COMPARATORS = {
  recientes:  descBy('first_release_date'),
  nombre:     (a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es', { sensitivity: 'base' }) || byId(a, b),
};

/** The in-memory order of a candidate set (text and backlog searches). */
async function candidateComparator(sortKey, q) {
  if (sortKey === 'recientes' || sortKey === 'nombre') return COMPARATORS[sortKey];
  const stats = communityStats(await loadRatingsSnapshot());
  if (sortKey === 'puntuacion') return byScore(stats);
  return q ? byTextRelevance(q, stats) : byRelevanceWithoutText(stats);
}

function dedupeById(games) {
  const seen = new Set();
  return games.filter((g) => (seen.has(g.id) ? false : seen.add(g.id)));
}

/** Full game fields for `ids`, in that order (one IGDB request; a game IGDB doesn't return is dropped). */
async function gamesByIds(ids) {
  if (!ids.length) return [];
  const full = await queryIGDB('games', `${FIELDS}; where id = (${ids.join(',')}); limit ${ids.length};`);
  const byIdMap = new Map((full ?? []).map((g) => [g.id, g]));
  return ids.map((id) => byIdMap.get(id)).filter(Boolean).map(mapGame);
}

/** One page of an already ordered candidate list, with full game fields (one IGDB request). */
async function pageOf(ordered, page) {
  const total  = ordered.length;
  const offset = (page - 1) * PAGE_SIZE;
  const games  = await gamesByIds(ordered.slice(offset, offset + PAGE_SIZE).map((g) => g.id));
  return { games, total, page, has_more: offset + PAGE_SIZE < total, page_size: PAGE_SIZE };
}

/** A page of results, each game with its myRankee community score (`average_score` / `total_ratings`, or null). */
const pageResponse = async (body) => Response.json({ ...body, games: await addCommunityScores(body.games) });

const searchFailed = () =>
  Response.json({ error: 'No se ha podido completar la búsqueda. Inténtalo de nuevo.' }, { status: 502 });

function mapGame(g) {
  return {
    id: g.id,
    name: g.name,
    cover: coverUrl(g.cover?.image_id, 'cover_big'),
    genres: g.genres?.map((gen) => translateGenre(gen.name)) ?? [],
    platforms: g.platforms?.map((p) => translatePlatform(p.name)) ?? [],
    year: g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null,
  };
}

/**
 * Filter-only "Relevancia" / "Puntuación": consecutive tiers paged as one list (`pageSlices`).
 *   tier 0 = the myRankee tier matching the filters (ordered here from the ratings snapshot),
 *   then IGDB tiers that exclude those ids, each sorted and paged by IGDB (`offset`) and counted (cached).
 * Only the last tier's count may fail (→ total null); any other failure fails the search.
 */
async function tieredFilterPage(whereStr, sortKey, page) {
  const offset = (page - 1) * PAGE_SIZE;
  const [snapshot, matching] = await Promise.all([loadRatingsSnapshot(), rankedGamesMatching(whereStr)]);
  const stats = communityStats(snapshot);
  const community = [...matching].sort(sortKey === 'puntuacion' ? byWeightedRating(stats) : byRatingsCount(stats));

  const exclude = community.length ? ` & id != (${community.join(',')})` : '';
  const rest = `${whereStr}${exclude}`;
  const igdbTiers = sortKey === 'puntuacion'
    ? [
        { where: `${rest} & total_rating != null & total_rating_count >= ${MIN_IGDB_RATING_COUNT}`, sort: 'total_rating desc' },
        { where: `${rest} & (total_rating = null | total_rating_count = null | total_rating_count < ${MIN_IGDB_RATING_COUNT})`, sort: 'total_rating_count desc' },
      ]
    : [{ where: rest, sort: 'total_rating_count desc' }];

  const countResults = await Promise.allSettled(igdbTiers.map((t) => countGamesCached(t.where)));
  const igdbCounts = countResults.map((r) => (r.status === 'fulfilled' ? r.value : null));
  if (igdbCounts.slice(0, -1).some((c) => c == null)) throw new Error('tier count failed');
  const counts = [community.length, ...igdbCounts];

  const slices = pageSlices(counts, offset, PAGE_SIZE);
  const parts = await Promise.all(
    slices.map(async ({ tier, offset: inner, limit }) => {
      if (tier === 0) return gamesByIds(community.slice(inner, inner + limit));
      const { where, sort } = igdbTiers[tier - 1];
      const rows = await queryIGDB('games', `${FIELDS}; where ${where}; sort ${sort}; limit ${limit}; offset ${inner};`);
      return (rows ?? []).map(mapGame);
    })
  );
  const games = dedupeById(parts.flat());
  const total = tiersTotal(counts);
  return {
    games,
    total,
    page,
    has_more: total != null ? offset + PAGE_SIZE < total : games.length === PAGE_SIZE,
    page_size: PAGE_SIZE,
  };
}

/**
 * GET /api/games/search?q=&page=&sort_by=&…filters
 * → { games, total, page, has_more, page_size } — 25 games per page. Each game: id, name, cover, genres, platforms,
 * year + its myRankee community score (`average_score` / `total_ratings`: ≥ MIN_RATINGS ratings, else null).
 * sort_by: relevancia (default) | puntuacion | recientes | nombre, applied to the whole result set.
 */
export async function GET(request) {
  const { searchParams } = request.nextUrl;
  const q   = searchParams.get('q')?.trim() ?? '';
  // The end of today (next midnight UTC): today's releases are included and "already released" is the same all day,
  // so the IGDB queries (and their caches) are stable.
  const now = endOfUtcDay();

  const page    = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const offset  = (page - 1) * PAGE_SIZE;
  const sortKey = parseSort(searchParams.get('sort_by'));

  // ── Parse filter params ────────────────────────────────────────────────────
  const selectedPlatforms = searchParams.get('platforms')?.split(',').filter(Boolean) ?? [];
  const platformIds = selectedPlatforms.flatMap((n) => {
    const v = PLATFORM_IDS[n];
    return Array.isArray(v) ? v : v ? [v] : [];
  });

  const selectedGenres    = searchParams.get('genres')?.split(',').filter(Boolean) ?? [];
  const genreConditions   = selectedGenres.map((g) => GENRE_CONDITIONS[g]).filter(Boolean);

  const yearFrom      = parseInt(searchParams.get('year_from'));
  const yearTo        = parseInt(searchParams.get('year_to'));
  const minRating     = searchParams.get('min_rating');
  const ratingThreshold = minRating ? RATING_THRESHOLD[minRating] : null;
  const companyIds    = searchParams.get('company_ids')?.split(',').map(Number).filter(Boolean) ?? [];

  const backlogStatuses  = searchParams.get('backlog_status')?.split(',').filter(Boolean) ?? [];
  const hasBacklogFilter = backlogStatuses.length > 0;
  const hasText          = q.length > 0;
  const hasIGDBFilters   = platformIds.length > 0 || genreConditions.length > 0 ||
    !isNaN(yearFrom) || !isNaN(yearTo) || !!ratingThreshold || companyIds.length > 0;

  if (!hasText && !hasIGDBFilters && !hasBacklogFilter) {
    return Response.json({ games: [], total: null, page, has_more: false, page_size: PAGE_SIZE });
  }

  // ── Build shared IGDB where clauses ───────────────────────────────────────
  // Every candidate, tier and count query starts from these, so the adult content filter (src/lib/adult-content.js)
  // applies to every sort and case below (text, filters only, backlog, the myRankee tier).
  const baseClauses = [
    'first_release_date != null',
    `first_release_date < ${now}`,
    'version_parent = null',
    await adultContentFilter(),
  ];
  if (platformIds.length > 0)     baseClauses.push(`platforms = (${platformIds.join(',')})`);
  if (!isNaN(yearFrom))           baseClauses.push(`first_release_date >= ${Math.floor(new Date(`${yearFrom}-01-01T00:00:00Z`).getTime() / 1000)}`);
  if (!isNaN(yearTo))             baseClauses.push(`first_release_date <= ${Math.floor(new Date(`${yearTo}-12-31T23:59:59Z`).getTime() / 1000)}`);
  if (ratingThreshold)            baseClauses.push(`total_rating >= ${ratingThreshold}`);
  if (genreConditions.length > 0) baseClauses.push(`(${genreConditions.join(' | ')})`);
  if (companyIds.length === 1)    baseClauses.push(`involved_companies.company = (${companyIds[0]})`);
  else if (companyIds.length > 1) baseClauses.push(`(${companyIds.map((id) => `involved_companies.company = (${id})`).join(' | ')})`);

  // Backlog filters need the viewer (a dead token counts as signed out → 401 auth_required).
  const getUserId = async () => (await optionalUser(request))?.id ?? null;

  const backlogIdsOf = async (userId) => {
    const placeholders = backlogStatuses.map((_, i) => `$${i + 2}`).join(',');
    const res = await pool.query(
      `SELECT igdb_game_id FROM backlog WHERE user_id = $1 AND status IN (${placeholders})`,
      [userId, ...backlogStatuses]
    );
    return res.rows.map((r) => r.igdb_game_id);
  };

  try {
    // ── CASE A: backlog filter + NO search text → DB-first ──────────────────
    if (hasBacklogFilter && !hasText) {
      const userId = await getUserId();
      if (!userId) {
        return Response.json(
          { error: 'auth_required', message: 'Inicia sesión para filtrar por backlog' },
          { status: 401 }
        );
      }

      const backlogIds = (await backlogIdsOf(userId)).slice(0, MAX_CANDIDATES);
      if (backlogIds.length === 0) {
        return Response.json({ games: [], total: 0, page, has_more: false, page_size: PAGE_SIZE });
      }

      const whereStr   = [...baseClauses, `id = (${backlogIds.join(',')})`].join(' & ');
      const candidates = (await queryIGDB('games', `${SORT_FIELDS}; where ${whereStr}; limit ${MAX_CANDIDATES};`)) ?? [];
      const compare    = await candidateComparator(sortKey, '');
      return pageResponse(await pageOf([...candidates].sort(compare), page));
    }

    // ── CASE B: text search ─────────────────────────────────────────────────
    // Two IGDB queries make the candidate set:
    //   name ~ *"..."*  case-insensitive substring (up to 500: the most popular, or by date / name);
    //   search "..."    IGDB full-text index: normalises punctuation, so "repo" finds "R.E.P.O."
    //                   (25, in IGDB's relevance order).
    // The union is ordered here (title match tiers for relevance, see search-ranking.js); the backlog filter
    // applies to the whole set.
    if (hasText) {
      const safeQ    = q.replace(/[*"\\]/g, '');
      const whereStr = [`name ~ *"${safeQ}"*`, ...baseClauses].join(' & ');

      const [substringRes, nativeRes] = await Promise.allSettled([
        queryIGDB('games', `${SORT_FIELDS}; where ${whereStr}; sort ${IGDB_SORT[sortKey]}; limit ${MAX_CANDIDATES};`),
        queryIGDB('games', `search "${safeQ}"; ${SORT_FIELDS}; where ${baseClauses.join(' & ')}; limit ${PAGE_SIZE};`),
      ]);
      if (substringRes.status === 'rejected' && nativeRes.status === 'rejected') return searchFailed();

      const substringGames = substringRes.status === 'fulfilled' ? substringRes.value ?? [] : [];
      const nativeGames    = nativeRes.status    === 'fulfilled' ? nativeRes.value ?? [] : [];

      const compare = await candidateComparator(sortKey, q);
      let candidates = dedupeById([...nativeGames, ...substringGames]).sort(compare);

      if (hasBacklogFilter) {
        const userId = await getUserId();
        if (userId) {
          const inBacklog = new Set(await backlogIdsOf(userId));
          candidates = candidates.filter((g) => inBacklog.has(g.id));
        }
      }

      return pageResponse(await pageOf(candidates, page));
    }

    // ── CASE C: filter-only, no text ────────────────────────────────────────
    // Can match thousands of games: IGDB sorts and pages (offset); `total` from games/count.
    const whereStr = baseClauses.join(' & ');
    if (sortKey === 'relevancia' || sortKey === 'puntuacion') {
      return pageResponse(await tieredFilterPage(whereStr, sortKey, page));
    }

    const [resultsRes, countRes] = await Promise.allSettled([
      queryIGDB('games', `${FIELDS}; where ${whereStr}; sort ${IGDB_SORT[sortKey]}; limit ${PAGE_SIZE}; offset ${offset};`),
      queryIGDB('games/count', `where ${whereStr};`),
    ]);
    if (resultsRes.status === 'rejected') return searchFailed();

    const games = (resultsRes.value ?? []).map(mapGame);
    const total = countRes.status === 'fulfilled' ? (countRes.value?.count ?? null) : null;
    return pageResponse({
      games,
      total,
      page,
      has_more: total != null ? offset + games.length < total : games.length === PAGE_SIZE,
      page_size: PAGE_SIZE,
    });
  } catch (err) {
    console.error('[games/search]', err);
    return searchFailed();
  }
}
