import { ImageResponse } from 'next/og';
import { loadReview, reviewExcerpt } from '@/lib/review-detail';
import { formatScore } from '@/lib/format-score';

// Link preview (WhatsApp, X, Telegram…): the share card's look (ShareModal) at 1200×630 — cover on the left,
// game, stars + score, the start of the review and the author on the right.
export const alt = 'Reseña en myRankee';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** A Google font subset to `text` (TrueType: Satori can't read woff2). null on any failure → default font. */
async function googleFont(family, weight, text) {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(3000) })).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src, { signal: AbortSignal.timeout(3000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

const STAR = 'M12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26Z';

function Star({ kind }) {
  const color = kind === 'empty' ? '#3F3F46' : '#A855F7';
  return (
    <svg width="40" height="40" viewBox="0 0 24 24">
      {kind === 'half' ? (
        <>
          <path d={STAR} fill="#3F3F46" />
          <path d="M12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2Z" fill={color} />
        </>
      ) : (
        <path d={STAR} fill={color} />
      )}
    </svg>
  );
}

export default async function Image({ params }) {
  const { id } = await params;
  const review = await loadReview(id).catch(() => null);

  // Missing review: a plain branded card (the page itself answers 404).
  if (!review) {
    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0A0A0A', color: '#A855F7', fontSize: 64 }}>
          myRankee
        </div>
      ),
      size
    );
  }

  const gameName = review.game.name ?? `Juego #${review.game.id}`;
  const score = review.score != null ? parseFloat(review.score) : null;
  const excerpt = reviewExcerpt(review.content, 220);
  const handle = `@${review.user.username}`;
  const scoreText = score != null ? formatScore(score) : '';

  const [anton, interRegular, interBold] = await Promise.all([
    googleFont('Anton', 400, `${gameName}${scoreText}/5`),
    googleFont('Inter', 400, `“”…${excerpt}myrankee.com·RESEÑA`),
    googleFont('Inter', 700, `${handle}MYRANKEE`),
  ]);
  const fonts = [
    anton && { name: 'Anton', data: anton, weight: 400, style: 'normal' },
    interRegular && { name: 'Inter', data: interRegular, weight: 400, style: 'normal' },
    interBold && { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
  ].filter(Boolean);
  const title = anton ? 'Anton' : 'Inter';

  const stars = [];
  for (let i = 1; i <= 5; i++) {
    stars.push(<Star key={i} kind={score >= i ? 'full' : score >= i - 0.5 ? 'half' : 'empty'} />);
  }
  const titleSize = gameName.length > 40 ? 48 : gameName.length > 24 ? 58 : 68;
  const textSize = excerpt.length > 160 ? 28 : excerpt.length > 90 ? 32 : 36;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#0A0A0A', position: 'relative', fontFamily: 'Inter' }}>
        {/* Glows */}
        <div style={{ position: 'absolute', top: -220, left: 240, width: 700, height: 700, borderRadius: 9999, background: 'radial-gradient(circle, rgba(168,85,247,0.25) 0%, rgba(168,85,247,0) 70%)', display: 'flex' }} />
        <div style={{ position: 'absolute', bottom: -200, right: -160, width: 520, height: 520, borderRadius: 9999, background: 'radial-gradient(circle, rgba(107,33,168,0.22) 0%, rgba(107,33,168,0) 70%)', display: 'flex' }} />

        {/* Cover */}
        {review.game.cover ? (
          <div style={{ display: 'flex', position: 'relative', width: 420, height: 630 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws plain <img> */}
            <img src={review.game.cover} alt="" width={420} height={630} style={{ objectFit: 'cover', width: 420, height: 630 }} />
            <div style={{ position: 'absolute', right: 0, top: 0, width: 160, height: 630, background: 'linear-gradient(to right, rgba(10,10,10,0), #0A0A0A)', display: 'flex' }} />
          </div>
        ) : null}

        {/* Content */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '56px 64px 52px 48px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 14, height: 14, borderRadius: 9999, background: '#A855F7', display: 'flex' }} />
            <span style={{ color: '#A855F7', fontSize: 22, fontWeight: 700, letterSpacing: 4 }}>MYRANKEE</span>
            <span style={{ color: '#71717A', fontSize: 22, letterSpacing: 4 }}>· RESEÑA</span>
          </div>

          <div style={{ display: 'flex', color: '#FFFFFF', fontFamily: title, fontSize: titleSize, lineHeight: 1.1, marginTop: 28 }}>
            {gameName}
          </div>

          {score != null ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 22 }}>
              <div style={{ display: 'flex', gap: 4 }}>{stars}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', fontFamily: title, color: '#A855F7', fontSize: 52, lineHeight: 1 }}>
                {scoreText}
                <span style={{ color: '#71717A', fontSize: 26, marginLeft: 6 }}>/5</span>
              </div>
            </div>
          ) : null}

          <div style={{ display: 'flex', flex: 1, marginTop: 26, overflow: 'hidden', color: '#D4D4D8', fontSize: textSize, lineHeight: 1.45 }}>
            {`“${excerpt}”`}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 20 }}>
            <span style={{ color: '#A855F7', fontSize: 30, fontWeight: 700 }}>{handle}</span>
            <span style={{ color: '#52525B', fontSize: 22 }}>myrankee.com</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined }
  );
}
