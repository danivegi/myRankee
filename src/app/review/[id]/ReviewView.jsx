'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { anton } from '@/lib/fonts';
import { apiErrorMessage, readJson } from '@/lib/api-error';
import { formatScore } from '@/lib/format-score';
import { goToLogin } from '@/lib/login-redirect';
import IgdbImage from '@/app/components/IgdbImage';
import Avatar from '@/app/components/Avatar';
import ReviewCommentsSection from '@/app/components/ReviewCommentsSection';
import ShareModal from '@/app/components/ShareModal';
import ReportModal from '@/app/components/ReportModal';
import { useToast } from '@/app/components/ToastProvider';

// ── Session ───────────────────────────────────────────────────────────────────
// The page is public: undefined while hydrating, null for a visitor. Interactions send visitors to
// /login?next=<this page> (push: Back returns here).

function subscribeToken(onChange) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}
const readToken = () => localStorage.getItem('token');
const tokenOnServer = () => undefined;

// ── Icons ─────────────────────────────────────────────────────────────────────

function IconHeart({ size = 16, filled = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#A855F7' : 'none'}
      stroke={filled ? '#A855F7' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconMessage({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function IconShare({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function IconFlag({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

const STAR = '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2';

function Stars({ value, size = 18 }) {
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return (
    <div className="flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => {
        if (i < full) {
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="#A855F7" stroke="#A855F7" strokeWidth="2">
              <polygon points={STAR} />
            </svg>
          );
        }
        if (i === full && half) {
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#A855F7" strokeWidth="2">
              <path d="M12 17.8 5.8 21 7 14.1 2 9.3l7-.8L12 2" fill="#A855F7" />
              <path d="M12 2v15.8" />
            </svg>
          );
        }
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="#3F3F46" stroke="#3F3F46" strokeWidth="2">
            <polygon points={STAR} />
          </svg>
        );
      })}
    </div>
  );
}

// ── Page body ─────────────────────────────────────────────────────────────────

/**
 * One review: game header (→ /game/[id]), author, stars + score, the full text, like / share / report, and the
 * comment thread. `initialReview` is the public copy rendered on the server; with a session it's fetched again
 * with the token (viewer_liked; a 404 there = the viewer blocked the author, or it was just deleted).
 */
export default function ReviewView({ initialReview, dateLabel }) {
  const router = useRouter();
  const { addToast } = useToast();
  const token = useSyncExternalStore(subscribeToken, readToken, tokenOnServer);

  const [review,        setReview]        = useState(initialReview);
  const [hidden,        setHidden]        = useState(false);
  const [viewer,        setViewer]        = useState(null);
  const [liked,         setLiked]         = useState(false);
  const [likesCount,    setLikesCount]    = useState(initialReview.likes_count);
  const [commentsCount, setCommentsCount] = useState(initialReview.comments_count);
  const [liking,        setLiking]        = useState(false);
  const [heartAnim,     setHeartAnim]     = useState(false);
  const [shareOpen,     setShareOpen]     = useState(false);
  const [reportOpen,    setReportOpen]    = useState(false);

  // Signed in: the viewer's copy (viewer_liked, blocking) and who they are (own review, comment menus).
  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    let cancelled = false;
    fetch(`/api/reviews/${initialReview.id}`, { headers })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404) { setHidden(true); return; }
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setReview(data);
        setLiked(!!data.viewer_liked);
        setLikesCount(data.likes_count);
        setCommentsCount(data.comments_count);
      })
      .catch(() => {});
    fetch('/api/auth/me', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (!cancelled) setViewer(data?.user ?? null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token, initialReview.id]);

  const author = review.user;
  const game = review.game;
  const gameName = game.name ?? `Juego #${game.id}`;
  const score = review.score != null ? parseFloat(review.score) : null;
  const isOwn = !!viewer && viewer.username?.toLowerCase() === author.username.toLowerCase();
  const authorName = [author.nombre, author.apellido].filter(Boolean).join(' ') || author.username;

  async function handleLike() {
    if (!token) { goToLogin(router); return; }
    if (liking) return;
    const next = !liked;
    setLiking(true);
    setLiked(next);
    setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));
    setHeartAnim(true);
    setTimeout(() => setHeartAnim(false), 500);
    const rollback = () => {
      setLiked(!next);
      setLikesCount((c) => Math.max(0, c + (next ? -1 : 1)));
    };
    try {
      const res = await fetch(`/api/reviews/${review.id}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJson(res);
      if (res.ok) {
        setLiked(data.liked);
        setLikesCount(data.likes_count);
      } else {
        // e.g. 403 blocked ("Has bloqueado a este usuario…" / "No puedes realizar esta acción.")
        rollback();
        addToast(apiErrorMessage(data, 'No se ha podido dar me gusta'), 'error');
      }
    } catch {
      rollback();
      addToast('Error de conexión', 'error');
    } finally {
      setLiking(false);
    }
  }

  if (hidden) {
    return (
      <main className="max-w-3xl mx-auto px-4 md:px-6 py-24 flex flex-col items-center gap-3 text-center">
        <p className="text-white text-sm font-medium">Esta reseña no está disponible.</p>
        <Link href={`/game/${game.id}`} className="text-[#A855F7] text-sm hover:underline">
          Ver {gameName} →
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12 flex flex-col gap-8">
      {/* Game */}
      <section className="flex gap-4 md:gap-5 items-center">
        <Link href={`/game/${game.id}`} className="flex-shrink-0" aria-label={`Ver ${gameName}`}>
          <div className="relative w-[72px] h-[96px] md:w-[90px] md:h-[120px] rounded-lg overflow-hidden bg-[#141414] border border-[#1A1A1A]">
            {game.cover && <IgdbImage src={game.cover} alt="" fill sizes="90px" className="object-cover" loading="eager" />}
          </div>
        </Link>
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[#71717A] text-xs font-mono uppercase tracking-wider">Reseña</span>
          <Link href={`/game/${game.id}`} className="hover:text-[#A855F7] transition-colors">
            <h1 className={`${anton.className} text-white text-[28px] md:text-[34px] leading-tight hover:text-[#A855F7] transition-colors`}>
              {gameName}
            </h1>
          </Link>
          {game.year && <span className="text-[#71717A] text-[13px] font-mono">{game.year}</span>}
        </div>
      </section>

      {/* Review */}
      <article className="flex flex-col gap-5 p-5 md:p-6 rounded-xl border border-[#1A1A1A] bg-[#0D0D0D]">
        <div className="flex items-center gap-3">
          <Link href={`/user/${author.username}`} className="flex-shrink-0">
            <Avatar user={author} size={44} />
          </Link>
          <div className="flex flex-col min-w-0">
            <Link href={`/user/${author.username}`} className="text-white text-sm font-semibold hover:text-[#A855F7] transition-colors truncate">
              {authorName}
            </Link>
            <span className="text-[#71717A] text-xs truncate">
              <Link href={`/user/${author.username}`} className="hover:text-white transition-colors">@{author.username}</Link>
              {dateLabel ? ` · ${dateLabel}` : ''}
            </span>
          </div>
        </div>

        {score != null && (
          <div className="flex items-center gap-3" aria-label={`Puntuación: ${formatScore(score)} de 5`}>
            <Stars value={score} />
            <span className={`${anton.className} text-[#A855F7] text-2xl leading-none`}>
              {formatScore(score)}
              <span className="text-[#71717A] text-sm font-normal"> / 5</span>
            </span>
          </div>
        )}

        <p className="text-[#D4D4D8] text-[15px] leading-relaxed whitespace-pre-line break-words">{review.content}</p>

        <div className="flex items-center gap-5 border-t border-[#1A1A1A] pt-4">
          <button
            onClick={handleLike}
            disabled={liking}
            aria-pressed={liked}
            aria-label={`${liked ? 'Quitar me gusta' : 'Me gusta'}, ${likesCount}`}
            className={`flex items-center gap-1.5 text-sm transition-colors cursor-pointer ${
              liked ? 'text-[#A855F7]' : 'text-[#71717A] hover:text-white'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <span className={heartAnim ? 'heart-burst' : ''}>
                <IconHeart filled={liked} />
              </span>
              {heartAnim && (
                <span
                  className="heart-ring absolute inset-[-4px] rounded-full pointer-events-none"
                  style={{ border: `2px solid ${liked ? '#A855F7' : '#888'}` }}
                />
              )}
            </span>
            {likesCount}
          </button>
          <a href="#comentarios" className="flex items-center gap-1.5 text-sm text-[#71717A] hover:text-white transition-colors">
            <IconMessage />
            {commentsCount}
          </a>
          <button
            onClick={() => setShareOpen(true)}
            className="flex items-center gap-1.5 text-sm text-[#71717A] hover:text-white transition-colors cursor-pointer ml-auto"
            title="Compartir reseña"
            aria-label="Compartir reseña"
          >
            <IconShare />
          </button>
          {/* Visitors see it too (→ login); signed in, not on your own review. */}
          {token !== undefined && !isOwn && (
            <button
              onClick={() => (token ? setReportOpen(true) : goToLogin(router))}
              className="flex items-center gap-1.5 text-sm text-[#71717A] hover:text-red-400 transition-colors cursor-pointer"
              title="Reportar reseña"
              aria-label="Reportar reseña"
            >
              <IconFlag />
            </button>
          )}
        </div>
      </article>

      {/* Comments */}
      <section id="comentarios" className="flex flex-col gap-3 scroll-mt-24">
        <h2 className={`${anton.className} text-white text-[20px]`}>
          Comentarios{commentsCount > 0 ? ` (${commentsCount})` : ''}
        </h2>
        <ReviewCommentsSection
          reviewId={review.id}
          reviewAuthorUsername={author.username}
          currentUsername={viewer?.username ?? null}
          signedIn={token === undefined ? undefined : !!token}
          onCountChange={(c) => setCommentsCount(c)}
        />
      </section>

      {shareOpen && (
        <ShareModal
          gameId={game.id}
          gameName={game.name}
          gameCover={game.cover}
          gameYear={game.year}
          gameGenre={null}
          userScore={score}
          reviewContent={review.content}
          username={author.username}
          reviewId={review.id}
          isOwn={isOwn}
          onClose={() => setShareOpen(false)}
        />
      )}

      {reportOpen && (
        <ReportModal
          targetType="review"
          targetId={review.id}
          blockUsername={author.username}
          onClose={() => setReportOpen(false)}
        />
      )}
    </main>
  );
}
