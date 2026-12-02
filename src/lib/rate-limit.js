import pool from './db';

/*
 * Two limiters:
 *
 * - checkSharedRateLimit (async): counters in Postgres (`rate_limits`), shared by every Vercel instance and
 *   surviving cold starts. Used for everything that must really hold: auth (login, register, password
 *   reset, verification, email change), account actions (logout-all, block, delete, export, reports) and
 *   the per-user write limits.
 * - checkRateLimit (sync): fixed window in this instance's memory. Best effort, only for the high-volume
 *   read limits, where one DB write per request isn't worth it.
 */

// ── Shared (Postgres) ─────────────────────────────────────────────────────────

// Rows older than this are deleted: the longest window is 1 hour and the sliding estimate also reads the
// previous window, so 3 hours keeps everything still in use.
const RETENTION = '3 hours';
// Old rows are removed by a few requests (no cron): ~1 in 100 calls deletes the expired windows.
const CLEANUP_PROBABILITY = 0.01;

/**
 * Sliding-window limit (the usual "weighted previous window" approximation): one row per key and fixed
 * window; the estimate is this window's count plus the previous window's count weighted by how much of it
 * still overlaps the last `windowMs`. One atomic statement (insert-or-increment + read of the previous
 * window), so concurrent requests on any instance can't both slip through.
 *
 * If the database call fails, it falls back to this instance's in-memory counter: the site keeps working and
 * every route (login and register included) keeps a best-effort limit instead of none.
 *
 * Same result shape as checkRateLimit: { success, remaining, retryAfter (seconds) }.
 */
export async function checkSharedRateLimit(identifier, limit, windowMs = 60_000) {
  const now = Date.now();
  const currentStart = Math.floor(now / windowMs) * windowMs;
  const previousStart = currentStart - windowMs;

  let current;
  let previous;
  try {
    const { rows } = await pool.query(
      `WITH hit AS (
         INSERT INTO rate_limits (key, window_start, count)
         VALUES ($1, $2, 1)
         ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
         RETURNING count
       )
       SELECT hit.count AS current,
              COALESCE((SELECT count FROM rate_limits WHERE key = $1 AND window_start = $3), 0) AS previous
       FROM hit`,
      [identifier, new Date(currentStart), new Date(previousStart)]
    );
    current = rows[0].current;
    previous = rows[0].previous;
  } catch (err) {
    console.error('[rate-limit] shared store unavailable, using this instance\'s counter:', err.message);
    return checkRateLimit(identifier, limit, windowMs);
  }

  if (Math.random() < CLEANUP_PROBABILITY) {
    await pool
      .query(`DELETE FROM rate_limits WHERE window_start < NOW() - INTERVAL '${RETENTION}'`)
      .catch((err) => console.error('[rate-limit] cleanup failed:', err.message));
  }

  const overlap = 1 - (now - currentStart) / windowMs; // share of the previous window still in the last windowMs
  const estimate = current + previous * overlap;
  if (estimate > limit) {
    // When the next request fits: it adds 1 to this window's count, and the previous window's weight keeps
    // shrinking. If even an empty previous window wouldn't make room, it's when this window ends.
    const windowEnd = currentStart + windowMs;
    let allowedAt = windowEnd;
    if (current + 1 <= limit && previous > 0) {
      const elapsedNeeded = windowMs * (1 - (limit - current - 1) / previous);
      allowedAt = Math.min(windowEnd, currentStart + elapsedNeeded);
    }
    const retryAfter = Math.max(1, Math.ceil((allowedAt - now) / 1000));
    return { success: false, remaining: 0, retryAfter };
  }
  return { success: true, remaining: Math.max(0, Math.floor(limit - estimate)), retryAfter: 0 };
}

// ── In-memory (per instance) ──────────────────────────────────────────────────

// Fixed-window counter in this instance's memory: each window resets after `windowMs`. Not shared between
// Vercel instances and lost on cold starts, so only for the read limits (and as the shared limiter's fallback).

const windows = new Map();

function cleanup() {
  const now = Date.now();
  for (const [key, entry] of windows.entries()) {
    if (now > entry.resetAt) windows.delete(key);
  }
}

export function checkRateLimit(identifier, limit, windowMs = 60_000) {
  const now = Date.now();

  // Probabilistic cleanup to prevent unbounded memory growth
  if (Math.random() < 0.02) cleanup();

  const entry = windows.get(identifier);

  if (!entry || now > entry.resetAt) {
    windows.set(identifier, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: limit - 1, retryAfter: 0 };
  }

  entry.count++;

  if (entry.count > limit) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return { success: false, remaining: 0, retryAfter };
  }

  return { success: true, remaining: limit - entry.count, retryAfter: 0 };
}

// Pre-defined categories. Pass identifier as `category:ip` or `category:userId`.
export const LIMITS = {
  auth:  { limit: 10,  windowMs: 60_000 },   // 10 req/min  — login, register, etc.
  write: { limit: 30,  windowMs: 60_000 },   // 30 req/min  — POST/PUT/DELETE
  read:  { limit: 100, windowMs: 60_000 },   // 100 req/min — GET
};

export function getIp(request) {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

// Write-limit key: per user for authenticated requests, so users sharing a
// mobile-carrier IP don't throttle each other; per IP otherwise.
// `user` must come from a verified JWT, never from an unverified decode.
export function writeLimitKey(request, user) {
  return user?.id != null ? `write:user:${user.id}` : `write:${getIp(request)}`;
}

export function rateLimitResponse(retryAfter) {
  return Response.json(
    { error: `Has excedido el límite de peticiones. Inténtalo de nuevo en ${retryAfter} segundos.` },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } }
  );
}
