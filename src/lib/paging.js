/**
 * Keyset paging for lists ordered by (created_at, id): reviews of a game, comments of a review.
 * The cursor is opaque to clients: { t: created_at as Postgres text (full precision), id } in base64url.
 * Rows must select `created_at::text AS cursor_t`.
 */

export const encodeCursor = (row) =>
  Buffer.from(JSON.stringify({ t: row.cursor_t, id: Number(row.id) })).toString('base64url');

export function decodeCursor(raw) {
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    return typeof c?.t === 'string' && c.t.length <= 40 && Number.isInteger(c?.id) ? c : null;
  } catch {
    return null;
  }
}

/** `limit` (1–50, default `fallback`) or null when the client didn't ask for pages. */
export function pageSize(sp, fallback) {
  if (!sp.has('limit') && !sp.has('cursor')) return null;
  const n = parseInt(sp.get('limit') ?? '', 10);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 50) : fallback;
}
