import { formatScore } from '@/lib/format-score';

// The myRankee community score on game cards (home rows, search results, list detail) and the home carousel.
// The API sends `average_score` / `total_ratings` only for games with ≥ MIN_RATINGS ratings
// (src/lib/community-ranking.js `communityScore`); cards never show IGDB's rating.

/**
 * Five purple stars (★ / ½ / ☆) for a 0–5 score. Read as "4,5 de 5 estrellas"; `decorative` when the number is
 * shown next to them.
 */
export function Stars({ score, size = 14, decorative = false }) {
  if (!score) return null;
  const items = [];
  for (let i = 1; i <= 5; i++) {
    const t = score >= i ? 'full' : score >= i - 0.5 ? 'half' : 'empty';
    items.push(
      <span key={i} className={t === 'empty' ? 'text-[#3F3F46]' : 'text-[#A855F7]'} style={{ fontSize: size }}>
        {t === 'full' ? '★' : t === 'half' ? '½' : '☆'}
      </span>
    );
  }
  const a11y = decorative
    ? { 'aria-hidden': true }
    : { role: 'img', 'aria-label': `${formatScore(score)} de 5 estrellas` };
  return <span className="flex items-center gap-px" {...a11y}>{items}</span>;
}

/** A card's score line: stars + "4,7" + "Comunidad". Nothing when the game has no community score. */
export function CommunityScoreLine({ score }) {
  if (score == null) return null;
  return (
    <div className="flex items-center gap-1 flex-wrap" role="img" aria-label={`Valoración de la comunidad: ${formatScore(score)} de 5`}>
      <Stars score={score} size={11} decorative />
      <span className="text-[#71717A] text-[11px]" aria-hidden="true">{formatScore(score)}</span>
      <span className="px-1.5 py-px rounded-full bg-[#A855F7]/20 text-[#A855F7] text-[9px] font-bold leading-none" aria-hidden="true">
        Comunidad
      </span>
    </div>
  );
}
