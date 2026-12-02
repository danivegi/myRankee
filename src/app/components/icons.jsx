// Shared icons. The star is the same 24×24 outline everywhere; callers set size and colours explicitly.

/** Star: `fill` is the inside (default empty), `color` the outline. */
export function IconStar({ size = 16, fill = 'none', color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

/** Half star (left half filled), outline and fill in `color`. */
export function IconStarHalf({ size = 16, color = '#A855F7' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17.8 5.8 21 7 14.1 2 9.3l7-.8L12 2" fill={color} />
      <path d="M12 2v15.8" />
    </svg>
  );
}
