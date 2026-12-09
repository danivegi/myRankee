/**
 * A year typed in the search page's "desde" / "hasta" box, checked when the box is left (blur / Enter): exactly 4
 * digits, else null = invalid → the box goes back to its previous value. Clamped to [min, max]. If it crosses the
 * other bound ("desde" after "hasta" or the reverse) the two are swapped, so both typed years stay as the range's
 * ends. The mobile app has the same rule (`commitTypedYear` in `src/lib/search-filters.ts`): change both.
 *
 * @param {string} text
 * @param {'from' | 'to'} which
 * @returns {{ from: number, to: number } | null}
 */
export function commitTypedYear(text, which, from, to, min, max) {
  const digits = String(text ?? '').trim();
  if (!/^\d{4}$/.test(digits)) return null;
  const year = Math.min(max, Math.max(min, Number(digits)));
  if (which === 'from') return year <= to ? { from: year, to } : { from: to, to: year };
  return year >= from ? { from, to: year } : { from: year, to: from };
}
