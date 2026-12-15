import { queryIGDB } from '@/lib/igdb';
import { queryIGDBCached } from '@/lib/cache';
import { ADULT_CHECK_FIELDS, ADULT_GAME_UNAVAILABLE, isAdultGame } from '@/lib/adult-content';
import { checkRateLimit, getIp, rateLimitResponse, LIMITS } from '@/lib/rate-limit';

const IGDB_BASE = 'https://images.igdb.com/igdb/image/upload';

function imgUrls(imageId) {
  return {
    thumb: `${IGDB_BASE}/t_screenshot_big/${imageId}.jpg`,
    full:  `${IGDB_BASE}/t_original/${imageId}.jpg`,
  };
}

export async function GET(request, { params }) {
  const { id } = await params;
  const gameId = parseInt(id, 10);
  if (isNaN(gameId)) return Response.json({ error: 'ID inválido' }, { status: 400 });

  const ip = getIp(request);
  const rl = checkRateLimit(`read:${ip}`, LIMITS.read.limit, LIMITS.read.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  try {
    const [game, artworks, screenshots] = await Promise.all([
      queryIGDBCached('games', `fields ${ADULT_CHECK_FIELDS}; where id = ${gameId}; limit 1;`),
      queryIGDB('artworks',    `fields image_id; where game = ${gameId}; limit 20;`),
      queryIGDB('screenshots', `fields image_id; where game = ${gameId}; limit 20;`),
    ]);
    // An adult game's images can't become a banner (the banner search never lists it; this covers a direct call).
    if (isAdultGame(game?.[0])) return Response.json({ error: ADULT_GAME_UNAVAILABLE }, { status: 404 });

    return Response.json({
      artworks:    (artworks    ?? []).map((a) => ({ id: a.id, ...imgUrls(a.image_id) })),
      screenshots: (screenshots ?? []).map((s) => ({ id: s.id, ...imgUrls(s.image_id) })),
    });
  } catch {
    return Response.json({ artworks: [], screenshots: [] });
  }
}
