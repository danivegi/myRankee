'use client';

import Image from 'next/image';

/**
 * next/image for IGDB pictures WITHOUT Vercel Image Optimization: the srcset is built from IGDB's own
 * pre-sized variants (a custom loader), so the browser picks the smallest one that covers the rendered
 * box. Keeps next/image's lazy loading, `preload`, `sizes` and layout props, and spends none of the Hobby
 * plan's optimization quota (every game cover/screenshot is a new source image). Avatars, banners from
 * Storage and local images keep using next/image directly (few sources).
 *
 * `kind` picks the size ladder:
 * - 'cover' (3:4 box art): t_cover_small 90w → t_cover_small_2x 180w → t_cover_big 264w → t_cover_big_2x 528w
 * - 'screenshot' (landscape): t_screenshot_med 569w → t_screenshot_big 889w → t_screenshot_huge 1280w →
 *   t_1080p 1920w. The t_screenshot_* sizes crop to 16:9, which is what a screenshot/artwork already is;
 *   t_1080p only resizes.
 * - 'fit' (keep the whole image, never cropped: profile banners): t_720p 1280w → t_1080p 1920w. IGDB has no
 *   uncropped size between 528 and 1280 px wide, so a phone banner gets t_720p.
 * Widths above the largest variant get the largest one (never t_original).
 *
 * Format: IGDB serves any variant as WebP too (same URL, `.webp`). Measured on real covers and artworks,
 * WebP is only smaller for the big landscape variants (t_screenshot_big and up: 0–45% less); for covers
 * and t_screenshot_med it's usually 5–15% LARGER, so those stay JPEG.
 *
 * Density: `sizes` is rewritten so screens denser than 2x download what a 2x screen would (a 412px-wide
 * 2.6x phone needs ~824px, not ~1080px). The difference isn't visible on a phone; the bytes are.
 *
 * `quality` is ignored (IGDB serves fixed-quality files).
 */
const LADDERS = {
  cover: [
    [90, 't_cover_small', 'jpg'],
    [180, 't_cover_small_2x', 'jpg'],
    [264, 't_cover_big', 'jpg'],
    [528, 't_cover_big_2x', 'jpg'],
  ],
  screenshot: [
    [569, 't_screenshot_med', 'jpg'],
    [889, 't_screenshot_big', 'webp'],
    [1280, 't_screenshot_huge', 'webp'],
    [1920, 't_1080p', 'webp'],
  ],
  fit: [
    [1280, 't_720p', 'webp'],
    [1920, 't_1080p', 'webp'],
  ],
};

const IGDB_URL = /^(https:\/\/images\.igdb\.com\/.*\/)t_[a-z0-9_]+\/([^/.]+)\.(?:jpg|jpeg|png|webp)$/;

export function isIgdbUrl(src) {
  return typeof src === 'string' && IGDB_URL.test(src);
}

/** The IGDB URL of the smallest variant of `kind` that is at least `width` pixels wide. */
export function igdbSized(src, width, kind = 'cover') {
  const ladder = LADDERS[kind] ?? LADDERS.cover;
  const [, token, ext] = ladder.find(([w]) => w >= width) ?? ladder[ladder.length - 1];
  return src.replace(IGDB_URL, `$1${token}/$2.${ext}`);
}

const loaders = Object.fromEntries(
  Object.keys(LADDERS).map((kind) => [kind, ({ src, width }) => igdbSized(src, width, kind)])
);

// Lower bounds of the device-pixel-ratio bands above 2x; each scales the slot so the browser asks for
// slot × 2 (at most 2.25x in the 2–2.25 band).
const DPR_BANDS = [3, 2.75, 2.5, 2.25];

/**
 * `sizes` capped at 2x: for each band, every original entry again, prefixed with
 * `(min-resolution: Ndppx)` and scaled by 2/N; the original list stays last for ≤ 2x screens.
 * "(max-width: 640px) 144px, 176px" → "(min-resolution: 3dppx) and (max-width: 640px) calc(144px * 0.667), …".
 */
export function capSizesAt2x(sizes) {
  if (!sizes) return sizes;
  const entries = sizes.split(',').map((e) => {
    const m = e.trim().match(/^(.*\))\s+(\S+)$/);
    return m ? [m[1], m[2]] : [null, e.trim()];
  });
  const capped = DPR_BANDS.flatMap((dpr) => {
    const factor = Math.floor((2 / dpr) * 1000) / 1000;
    return entries.map(([cond, length]) =>
      `(min-resolution: ${dpr}dppx)${cond ? ` and ${cond}` : ''} calc(${length} * ${factor})`);
  });
  return [...capped, sizes].join(', ');
}

export default function IgdbImage({ kind = 'cover', src, alt, quality, sizes, ...props }) {
  // Not an IGDB URL (the default banner, a local image): plain next/image.
  if (!isIgdbUrl(src)) return <Image src={src} alt={alt} quality={quality} sizes={sizes} {...props} />;
  return (
    <Image src={src} alt={alt} sizes={capSizesAt2x(sizes)} loader={loaders[kind] ?? loaders.cover} {...props} />
  );
}
