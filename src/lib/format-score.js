/**
 * Scores (0–5) as Spanish text: one decimal with a comma — 4.5 → "4,5", 4 → "4,0", "3.50" → "3,5".
 * Use it everywhere a score is shown (cards, share texts, metadata). Empty string when not a number.
 */
export function formatScore(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  if (!Number.isFinite(n)) return '';
  return n.toFixed(1).replace('.', ',');
}
