import { requireUser } from '@/lib/auth';
import pool from '@/lib/db';
import { checkSharedRateLimit, rateLimitResponse, LIMITS, writeLimitKey } from '@/lib/rate-limit';

const IGDB_IMAGE_RE = /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_[a-z0-9_]+\/[a-z0-9]+\.jpg$/;

/**
 * PUT /api/users/banner { banner_url, banner_position } → { banner_url, banner_position }
 *
 * banner_position (integer 0–100) has ONE meaning everywhere — CSS `object-position` Y with X centered,
 * for an `object-fit: cover` image: 0 = show the top of the image, 50 = the centre, 100 = the bottom.
 * Every editor (web BannerPositioner, app drag editor) and every render (web profile, app profile)
 * uses it, on the UNCROPPED image (web t_original, app t_1080p — never IGDB t_screenshot_* sizes, which
 * crop to 16:9). The vertical crop then matches across clients; the horizontal one can differ with
 * the frame's aspect ratio.
 */
export async function PUT(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const rl = await checkSharedRateLimit(writeLimitKey(request, user), LIMITS.write.limit, LIMITS.write.windowMs);
  if (!rl.success) return rateLimitResponse(rl.retryAfter);

  const body = await request.json();
  const { banner_url } = body;
  let banner_position = body.banner_position ?? 50;

  if (banner_url !== null && banner_url !== undefined) {
    if (typeof banner_url !== 'string' || !IGDB_IMAGE_RE.test(banner_url)) {
      return Response.json({ error: 'URL de banner no válida' }, { status: 400 });
    }
  }

  // Clamp to an integer 0–100. 0 is a valid position (the top of the image): only a missing or
  // non-numeric value falls back to the centre (it used to be `|| 50`, which turned 0 into 50).
  const n = Number(banner_position);
  banner_position = Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 50;

  await pool.query(
    'UPDATE users SET banner_url = $1, banner_position = $2 WHERE id = $3',
    [banner_url ?? null, banner_position, user.id]
  );

  return Response.json({ banner_url: banner_url ?? null, banner_position });
}
