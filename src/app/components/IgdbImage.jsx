'use client';

import Image from 'next/image';

/**
 * next/image for IGDB pictures WITHOUT Vercel Image Optimization: the srcset is built from IGDB's own
 * pre-sized variants (a custom loader), so the browser picks the smallest one that covers the rendered
 * box at the screen's density. Keeps next/image's lazy loading, `preload`, `sizes` and layout props, and
 * spends none of the Hobby plan's optimization quota (every game cover/screenshot is a new source image).
 * Avatars, banners from Storage and local images keep using next/image directly (few sources).
 *
 * `kind` picks the size ladder:
 * - 'cover' (3:4 box art): t_cover_small 90w → t_cover_small_2x 180w → t_cover_big 264w → t_cover_big_2x 528w
 * - 'screenshot' (landscape): t_screenshot_med 569w → t_screenshot_big 889w → t_screenshot_huge 1280w →
 *   t_1080p 1920w. The t_screenshot_* sizes crop to 16:9, which is what a screenshot/artwork already is;
 *   t_1080p only resizes.
 * - 'fit' (keep the whole image, never cropped: profile banners): t_720p 1280w → t_1080p 1920w.
 * Widths above the largest variant get the largest one (never t_original).
 *
 * `quality` is ignored (IGDB serves fixed-quality JPEGs).
 */
const LADDERS = {
  cover: [
    [90, 't_cover_small'],
    [180, 't_cover_small_2x'],
    [264, 't_cover_big'],
    [528, 't_cover_big_2x'],
  ],
  screenshot: [
    [569, 't_screenshot_med'],
    [889, 't_screenshot_big'],
    [1280, 't_screenshot_huge'],
    [1920, 't_1080p'],
  ],
  fit: [
    [1280, 't_720p'],
    [1920, 't_1080p'],
  ],
};

const IGDB_SIZE = /\/t_[a-z0-9_]+\//;

export function isIgdbUrl(src) {
  return typeof src === 'string' && src.startsWith('https://images.igdb.com/') && IGDB_SIZE.test(src);
}

/** The IGDB URL of the smallest variant of `kind` that is at least `width` pixels wide. */
export function igdbSized(src, width, kind = 'cover') {
  const ladder = LADDERS[kind] ?? LADDERS.cover;
  const size = (ladder.find(([w]) => w >= width) ?? ladder[ladder.length - 1])[1];
  return src.replace(IGDB_SIZE, `/${size}/`);
}

const loaders = Object.fromEntries(
  Object.keys(LADDERS).map((kind) => [kind, ({ src, width }) => igdbSized(src, width, kind)])
);

export default function IgdbImage({ kind = 'cover', src, alt, quality, ...props }) {
  // Not an IGDB URL (the default banner, a local image): plain next/image.
  if (!isIgdbUrl(src)) return <Image src={src} alt={alt} quality={quality} {...props} />;
  return <Image src={src} alt={alt} loader={loaders[kind] ?? loaders.cover} {...props} />;
}
