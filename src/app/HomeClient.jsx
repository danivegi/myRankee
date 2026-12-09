'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { formatScore } from '@/lib/format-score';
import Avatar from '@/app/components/Avatar';
import IgdbImage from '@/app/components/IgdbImage';
import Link from 'next/link';
import { anton } from '@/lib/fonts';
import Navbar from './components/Navbar';


// The game page's rating modal, loaded only when someone presses "Puntuar".
const QuickRateModal = dynamic(() => import('./components/QuickRateModal'), { ssr: false });

// Browser-only values read during render (the page is static: no useSearchParams, which would make the
// whole home render on the client). They don't change while the page is open, hence no subscription.
function subscribeNothing() { return () => {}; }
// ?rate=<id>: "Puntuar" while signed out goes to /login?next=/?rate=<id>, and back here the modal opens.
function readRateParam() {
  const v = new URLSearchParams(window.location.search).get('rate');
  return v && /^\d+$/.test(v) ? v : null;
}
function readSignedIn() {
  try { return !!localStorage.getItem('token'); } catch { return false; }
}

// prefers-reduced-motion: no carousel autoplay (the user can still change slides).
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
function subscribeReducedMotion(onChange) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
function readReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches;
}

// ── Stars ──────────────────────────────────────────────────────────────────────

function Stars({ score, size = 14 }) {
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
  return <span className="flex items-center gap-px">{items}</span>;
}

// ── Skeleton ───────────────────────────────────────────────────────────────────

function CardSkeleton() {
  return (
    <div className="flex-none w-36 md:w-44 flex flex-col gap-2 animate-pulse">
      <div className="aspect-[3/4] rounded-xl bg-[#1A1A1A]" />
      <div className="h-3 rounded-full bg-[#1A1A1A] w-3/4" />
      <div className="h-2.5 rounded-full bg-[#1A1A1A] w-1/2" />
    </div>
  );
}

function HeroSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-3 w-40 rounded-full bg-[#1A1A1A] mb-4" />
      <div className="h-14 w-80 rounded-lg bg-[#1A1A1A] mb-3" />
      <div className="h-10 w-64 rounded-lg bg-[#1A1A1A] mb-4" />
      <div className="flex gap-2 mb-4">
        <div className="h-7 w-20 rounded-full bg-[#1A1A1A]" />
        <div className="h-7 w-16 rounded-full bg-[#1A1A1A]" />
      </div>
      <div className="space-y-2 mb-6">
        <div className="h-3.5 w-full max-w-sm rounded-full bg-[#1A1A1A]" />
        <div className="h-3.5 w-4/5 max-w-xs rounded-full bg-[#1A1A1A]" />
        <div className="h-3.5 w-3/5 max-w-xs rounded-full bg-[#1A1A1A]" />
      </div>
      <div className="flex gap-3">
        <div className="h-11 w-28 rounded-full bg-[#1A1A1A]" />
        <div className="h-11 w-24 rounded-full bg-[#1A1A1A]" />
      </div>
    </div>
  );
}

// ── Hero Content ───────────────────────────────────────────────────────────────

// `active`: the visible slide. Hidden slides keep their layout (see FeaturedCarousel) but their title
// isn't an <h1>, so the page has a single main heading.
function HeroContent({ featured, active = true, onRate }) {
  const Title = active ? 'h1' : 'p';
  return (
    <>
      <span className="inline-flex items-center gap-1.5 text-[#A855F7] text-[11px] font-bold tracking-[0.2em] uppercase mb-3 md:mb-4">
        <span>✦</span> Destacados de la semana
      </span>
      <Title
        className={`${anton.className} text-white leading-none mb-4`}
        style={{ fontSize: 'clamp(2rem, 4.5vw, 4.2rem)', maxWidth: '560px' }}
      >
        {featured.name}
      </Title>
      {featured.genres?.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {featured.genres.slice(0, 3).map(g => (
            <span
              key={g}
              className="px-3 py-1 rounded-full border border-[#3F3F46]/70 text-[#A1A1AA] text-xs backdrop-blur-sm"
            >
              {g}
            </span>
          ))}
        </div>
      )}
      {featured.summary && (
        <p className="text-[#A1A1AA] text-sm leading-relaxed mb-5" style={{ maxWidth: '460px' }}>
          {featured.summary.length > 200 ? featured.summary.slice(0, 200) + '…' : featured.summary}
        </p>
      )}
      {featured.average_score != null && (
        <div className="flex items-center gap-3 mb-6">
          <Stars score={featured.average_score} size={18} />
          <span className="text-white font-bold text-base">{formatScore(featured.average_score)}</span>
          <span className="text-[#71717A] text-sm">{featured.total_ratings} valoraciones</span>
        </div>
      )}
      <div className="flex gap-3 flex-wrap">
        <Link
          href={`/game/${featured.id}`}
          className="px-6 py-3 rounded-full bg-[#A855F7] text-white font-semibold text-sm hover:bg-[#9333EA] transition-colors"
        >
          Ver ficha
        </Link>
        <button
          type="button"
          onClick={() => onRate(featured.id)}
          className="px-6 py-3 rounded-full border border-[#3F3F46] text-[#A1A1AA] font-semibold text-sm hover:border-[#A855F7] hover:text-[#A855F7] transition-colors cursor-pointer"
        >
          Puntuar
        </button>
      </div>
    </>
  );
}

// ── Featured Carousel ─────────────────────────────────────────────────────────

/**
 * `rating`: the "Puntuar" modal is open (or loading the user's rating) — autoplay waits for it.
 */
function FeaturedCarousel({ slides, loading, fromServer, onRate, rating = false }) {
  const [idx,     setIdx]     = useState(0);
  // Autoplay pauses while the mouse is over the hero, keyboard focus is inside it, the rating modal is
  // open, or the user prefers reduced motion. It resumes on the same slide with a full 5 s.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
  const paused = hovered || focused || rating || reducedMotion;
  // Slides whose image has been requested. Only the visible slide's image loads at first; the next one
  // is fetched (low priority) once the first has loaded, so it's ready when autoplay reaches it.
  const [seen,   setSeen]   = useState(() => new Set([0]));
  const [primed, setPrimed] = useState(false);
  const timerRef   = useRef(null);
  const touchStart = useRef(null);
  const count      = slides.length;

  function show(n) {
    setIdx(n);
    setSeen(s => (s.has(n) ? s : new Set(s).add(n)));
  }

  useEffect(() => {
    clearTimeout(timerRef.current);
    if (!paused && count > 1) {
      timerRef.current = setTimeout(() => show((idx + 1) % count), 5000);
    }
    return () => clearTimeout(timerRef.current);
  }, [idx, paused, count]);

  function goTo(n) {
    clearTimeout(timerRef.current);
    show(((n % count) + count) % count);
  }

  function onTouchStart(e) { touchStart.current = e.touches[0].clientX; }
  function onTouchEnd(e) {
    if (touchStart.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(dx) > 50) dx < 0 ? goTo(idx + 1) : goTo(idx - 1);
  }

  const current = slides[idx] ?? null;

  return (
    <section
      className="relative min-h-[520px] md:min-h-[78vh] flex items-end md:items-center overflow-hidden bg-[#0A0A0A]"
      // Mouse only: on touch screens a tap fires a pointer "enter" that never leaves, freezing autoplay.
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHovered(false); }}
      // Keyboard focus (focus-visible) inside the hero; a mouse click on a button doesn't count. Leaving the
      // hero (including into the rating modal, which `rating` covers) resumes.
      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Background images — stacked; only the active one is visible (cross-fade). Rendered once requested
          (see `seen`), so the page doesn't download all six full-width images up front. */}
      {!loading && slides.map((slide, i) => {
        const shot = slide.screenshots?.[0] ?? null;
        const bg = shot ?? slide.cover ?? null;
        if (!bg) return null;
        const isNext = primed && i === (idx + 1) % count;
        if (i !== idx && !seen.has(i) && !isNext) return null;
        const first = i === 0;
        return (
          <IgdbImage
            key={slide.id}
            kind={shot ? 'screenshot' : 'cover'}
            src={bg}
            alt=""
            fill
            className="object-cover transition-opacity duration-700"
            style={{ opacity: i === idx ? 1 : 0 }}
            sizes="100vw"
            // The first slide is the LCP image: when the server rendered it, a <link rel=preload> puts
            // it in the <head>; either way it's fetched eagerly at high priority.
            preload={first && fromServer}
            loading={first && !fromServer ? 'eager' : undefined}
            fetchPriority={i === idx ? 'high' : 'low'}
            onLoad={first ? () => setPrimed(true) : undefined}
          />
        );
      })}

      {/* Overlays */}
      <div className="absolute inset-0 z-[2]" style={{ background: 'linear-gradient(to right, #0A0A0A 35%, rgba(10,10,10,0.80) 60%, rgba(10,10,10,0.15) 100%)' }} />
      <div className="absolute inset-0 z-[2]" style={{ background: 'linear-gradient(to top, #0A0A0A 0%, rgba(10,10,10,0.4) 30%, transparent 65%)' }} />

      {/* Slide content */}
      <div
        className="relative z-10 px-6 md:px-12 py-14 md:py-20 transition-opacity duration-700"
        style={{ opacity: loading ? 0.3 : 1, maxWidth: '640px' }}
      >
        {loading ? (
          <HeroSkeleton />
        ) : current ? (
          // Every slide's text is laid out in the same grid cell and only the active one is visible, so the
          // hero is as tall as the tallest slide from the first paint and never changes height. Otherwise
          // autoplay to a taller slide grew the section (layout shift below it) and made that slide's image
          // a LARGER LCP element than the first one — painted 5 s later and missing from the HTML.
          <div className="grid">
            {slides.map((slide, i) => (
              <div
                key={slide.id}
                className="[grid-area:1/1] self-end md:self-center"
                style={i === idx ? undefined : { visibility: 'hidden' }}
                aria-hidden={i === idx ? undefined : true}
                inert={i !== idx}
              >
                <HeroContent featured={slide} active={i === idx} onRate={onRate} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <span className="inline-block text-[#A855F7] text-[11px] font-bold tracking-[0.2em] uppercase mb-3">
              ✦ Bienvenido
            </span>
            <h1 className={`${anton.className} text-white leading-none mb-4`} style={{ fontSize: 'clamp(2rem,4.5vw,4.2rem)' }}>
              Descubre, puntúa<br />y comparte
            </h1>
            <p className="text-[#A1A1AA] text-sm leading-relaxed mb-6" style={{ maxWidth: '420px' }}>
              Tu comunidad de videojuegos. Lleva un registro de todo lo que juegas y descubre nuevos títulos.
            </p>
            <Link href="/search" className="px-6 py-3 rounded-full bg-[#A855F7] text-white font-semibold text-sm hover:bg-[#9333EA] transition-colors">
              Explorar juegos
            </Link>
          </>
        )}
      </div>

      {/* Left / right arrows — desktop only */}
      {!loading && count > 1 && (
        <>
          <button
            onClick={() => goTo(idx - 1)}
            aria-label="Juego anterior"
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 border border-white/20 text-white hidden md:flex items-center justify-center hover:bg-black/70 hover:border-white/40 transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button
            onClick={() => goTo(idx + 1)}
            aria-label="Juego siguiente"
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 border border-white/20 text-white hidden md:flex items-center justify-center hover:bg-black/70 hover:border-white/40 transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </>
      )}

      {/* Dot indicators */}
      {!loading && count > 1 && (
        <div className="absolute bottom-5 md:bottom-7 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              aria-label={`Ir al destacado ${i + 1}`}
              className={`rounded-full transition-all duration-300 cursor-pointer ${
                i === idx ? 'w-5 h-2 bg-[#A855F7]' : 'w-2 h-2 bg-white/30 hover:bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ── Game Card ──────────────────────────────────────────────────────────────────
// scoreInfo: { score: number, community?: boolean, total?: number }

// `eager`: the first covers of the first row, which peek into the first viewport on phones (not lazy, but
// normal priority: the hero image is the LCP).
function GameCard({ game, subtitle, badge, scoreInfo, eager = false }) {
  return (
    <Link
      href={`/game/${game.id}`}
      className="flex-none w-36 md:w-44 flex flex-col gap-2 group cursor-pointer"
    >
      <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#111111]">
        {game.cover ? (
          <IgdbImage
            src={game.cover}
            alt={game.name ?? ''}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width:640px) 144px,176px"
            loading={eager ? 'eager' : undefined}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[#3F3F46] text-4xl">?</div>
        )}
        {badge && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#A855F7] text-white text-[10px] font-bold uppercase tracking-wide">
            {badge}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-xl" />
      </div>
      <div className="flex flex-col gap-0.5 px-0.5">
        <span className="text-white text-xs md:text-[13px] font-semibold leading-snug line-clamp-2">
          {game.name}
        </span>
        {scoreInfo ? (
          <div className="flex items-center gap-1 flex-wrap">
            <Stars score={scoreInfo.score} size={11} />
            <span className="text-[#71717A] text-[11px]">{formatScore(scoreInfo.score)}</span>
            {scoreInfo.community && (
              <span className="px-1.5 py-px rounded-full bg-[#A855F7]/20 text-[#A855F7] text-[9px] font-bold leading-none">
                Comunidad
              </span>
            )}
          </div>
        ) : subtitle ? (
          <span className="text-[#71717A] text-[11px] leading-snug">{subtitle}</span>
        ) : null}
      </div>
    </Link>
  );
}

// ── Carousel ───────────────────────────────────────────────────────────────────

function Carousel({ items, renderItem, loading, skeletonCount = 8 }) {
  const ref    = useRef(null);
  const [atLeft,  setAtLeft]  = useState(true);
  const [atRight, setAtRight] = useState(false);

  function sync() {
    const el = ref.current;
    if (!el) return;
    setAtLeft(el.scrollLeft <= 8);
    setAtRight(el.scrollLeft >= el.scrollWidth - el.clientWidth - 8);
  }

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', sync); ro.disconnect(); };
  }, [items, loading]);

  const scroll = (dir) => ref.current?.scrollBy({ left: dir * 360, behavior: 'smooth' });

  return (
    <div className="relative">
      {!atLeft && (
        <button
          onClick={() => scroll(-1)}
          className="hidden md:flex absolute -left-4 top-[35%] z-10 w-9 h-9 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] items-center justify-center text-white text-xl hover:bg-[#A855F7] hover:border-[#A855F7] transition-colors shadow-xl -translate-y-1/2"
        >
          ‹
        </button>
      )}
      {!atRight && !loading && items.length > 0 && (
        <button
          onClick={() => scroll(1)}
          className="hidden md:flex absolute -right-4 top-[35%] z-10 w-9 h-9 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] items-center justify-center text-white text-xl hover:bg-[#A855F7] hover:border-[#A855F7] transition-colors shadow-xl -translate-y-1/2"
        >
          ›
        </button>
      )}
      <div
        ref={ref}
        className="flex gap-4 overflow-x-auto pb-3"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {loading
          ? Array.from({ length: skeletonCount }, (_, i) => <CardSkeleton key={i} />)
          : items.length === 0
            ? <p className="text-[#71717A] text-sm py-4">No hay juegos disponibles</p>
            : items.map((item, i) => renderItem(item, i))
        }
      </div>
    </div>
  );
}

// ── Section ────────────────────────────────────────────────────────────────────

// "Ver todo" of a genre row: the search page with that genre's filter chip on and an empty search
// box (filter-only browse, ordered by IGDB rating). `genre` must be one of the search page's
// GENRE_PILLS (same names as the API's GENRE_CONDITIONS), or the page drops it.
function genreSearchHref(genre) {
  return `/search?genres=${encodeURIComponent(genre)}`;
}

function Section({ title, subtitle, viewAllHref, delay, mounted, children }) {
  return (
    <section
      className="px-6 md:px-12 py-8 md:py-14 border-t border-[#1A1A1A] transition-all duration-700"
      style={{
        opacity:          mounted ? 1 : 0,
        transform:        mounted ? 'translateY(0)' : 'translateY(16px)',
        transitionDelay:  `${delay}ms`,
      }}
    >
      <div className="flex items-end justify-between mb-6 md:mb-8 gap-4">
        <div>
          <h2 className={`${anton.className} text-white text-2xl md:text-[32px] leading-tight`}>
            {title}
          </h2>
          {subtitle && <p className="text-[#71717A] text-sm mt-1">{subtitle}</p>}
        </div>
        {viewAllHref && (
          <Link href={viewAllHref} className="text-[#A855F7] text-sm hover:underline flex-shrink-0 pb-1">
            Ver todos →
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

// ── Review Card ────────────────────────────────────────────────────────────────

function ReviewCard({ item }) {

  return (
    <div className="bg-[#111111] border border-[#1A1A1A] rounded-xl p-4 flex flex-col gap-3 hover:border-[#2A2A2A] transition-colors h-full">
      <div className="flex items-center gap-3">
        <Avatar user={item.user} size={36} />
        <div className="flex-1 min-w-0">
          <Link
            href={`/user/${item.user.username}`}
            className="text-white text-sm font-semibold hover:text-[#A855F7] transition-colors"
          >
            @{item.user.username}
          </Link>
          <p className="text-[#71717A] text-xs truncate">{item.game.name}</p>
        </div>
        {item.game.cover && (
          <Link href={`/game/${item.game.id}`} className="flex-shrink-0">
            <IgdbImage
              src={item.game.cover}
              alt={item.game.name ?? ''}
              width={28}
              height={37}
              className="rounded object-cover"
              style={{ width: 28, height: 37 }}
            />
          </Link>
        )}
      </div>
      {item.metadata?.score && (
        <Stars score={parseFloat(item.metadata.score)} size={13} />
      )}
      {item.review_id ? (
        // The text opens the review's own page
        <Link href={`/review/${item.review_id}`} className="text-[#A1A1AA] text-[13px] leading-relaxed line-clamp-3 flex-1 hover:text-white transition-colors">
          {item.metadata?.content}
        </Link>
      ) : (
        <p className="text-[#A1A1AA] text-[13px] leading-relaxed line-clamp-3 flex-1">
          {item.metadata?.content}
        </p>
      )}
    </div>
  );
}

// ── HomePage ───────────────────────────────────────────────────────────────────

/**
 * `initialFeatured`: the featured slides rendered on the server (page.js), or null → fetched here.
 */
export default function HomeClient({ initialFeatured = null }) {
  const [mounted, setMounted] = useState(false);

  const [featured,        setFeatured]        = useState(initialFeatured ?? []);
  const [featuredLoading, setFeaturedLoading] = useState(!initialFeatured);

  const [topRated,        setTopRated]        = useState([]);
  const [topRatedLoading, setTopRatedLoading] = useState(true);

  const [newReleases,        setNewReleases]        = useState([]);
  const [newReleasesLoading, setNewReleasesLoading] = useState(true);

  const [comingSoon,        setComingSoon]        = useState([]);
  const [comingSoonLoading, setComingSoonLoading] = useState(true);

  const [rpgGames,    setRpgGames]    = useState([]);
  const [rpgLoading,  setRpgLoading]  = useState(true);

  const [accionGames,   setAccionGames]   = useState([]);
  const [accionLoading, setAccionLoading] = useState(true);

  const [indieGames,   setIndieGames]   = useState([]);
  const [indieLoading, setIndieLoading] = useState(true);

  const [reviews,        setReviews]        = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  // "Puntuar" in the hero: the rating modal right here (signed in) or login and back (signed out).
  const router      = useRouter();
  const rateFromUrl = useSyncExternalStore(subscribeNothing, readRateParam, () => null);
  const signedIn    = useSyncExternalStore(subscribeNothing, readSignedIn, () => false);
  const [rateId,      setRateId]      = useState(null);
  const [urlRateDone, setUrlRateDone] = useState(false);
  const ratingGameId = rateId ?? (!urlRateDone && signedIn ? rateFromUrl : null);

  function loginToRate(gameId) {
    router.push(`/login?next=${encodeURIComponent(`/?rate=${gameId}`)}`);
  }

  function handleRate(gameId) {
    if (!readSignedIn()) { loginToRate(gameId); return; }
    setRateId(String(gameId));
  }

  function closeRating() {
    setRateId(null);
    setUrlRateDone(true);
    // Drop ?rate= so a reload or "back" doesn't open the modal again.
    if (rateFromUrl) window.history.replaceState(window.history.state, '', window.location.pathname);
  }

  function handleSessionExpired() {
    const gameId = ratingGameId;
    closeRating();
    loginToRate(gameId);
  }

  useEffect(() => {
    setMounted(true);

    const get = (url) => fetch(url).then(r => r.json()).catch(() => null);

    if (!initialFeatured) {
      get('/api/discover/featured')
        .then(d => { if (Array.isArray(d)) setFeatured(d); })
        .finally(() => setFeaturedLoading(false));
    }

    get('/api/discover/top-rated')
      .then(d => { if (Array.isArray(d)) setTopRated(d); })
      .finally(() => setTopRatedLoading(false));

    get('/api/discover/new-releases')
      .then(d => { if (Array.isArray(d)) setNewReleases(d); })
      .finally(() => setNewReleasesLoading(false));

    get('/api/discover/coming-soon')
      .then(d => { if (Array.isArray(d)) setComingSoon(d); })
      .finally(() => setComingSoonLoading(false));

    get('/api/discover/by-genre/rpg')
      .then(d => { if (Array.isArray(d)) setRpgGames(d); })
      .finally(() => setRpgLoading(false));

    get('/api/discover/by-genre/accion')
      .then(d => { if (Array.isArray(d)) setAccionGames(d); })
      .finally(() => setAccionLoading(false));

    get('/api/discover/by-genre/indie')
      .then(d => { if (Array.isArray(d)) setIndieGames(d); })
      .finally(() => setIndieLoading(false));

    get('/api/feed')
      .then(d => {
        const items = d?.items?.filter(i => i.metadata?.content) ?? [];
        setReviews(items.slice(0, 4));
      })
      .finally(() => setReviewsLoading(false));
  }, [initialFeatured]);

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <Navbar />

      <FeaturedCarousel slides={featured} loading={featuredLoading} fromServer={!!initialFeatured} onRate={handleRate} rating={!!ratingGameId} />

      {/* ── Mejor puntuados ──────────────────────────────────────────────────── */}
      <Section title="Mejor puntuados por la comunidad" delay={0} mounted={mounted}>
        <Carousel
          items={topRated}
          loading={topRatedLoading}
          renderItem={(game, i) => (
            <GameCard
              key={game.id}
              game={game}
              eager={i < 3}
              scoreInfo={
                game.source === 'community' && game.average_score != null
                  ? { score: game.average_score, community: true, total: game.total_ratings }
                  : null
              }
              subtitle={game.source !== 'community' ? (game.genres?.[0] ?? game.year?.toString()) : null}
            />
          )}
        />
      </Section>

      {/* ── Nuevos lanzamientos ───────────────────────────────────────────────── */}
      <Section title="Nuevos lanzamientos" delay={100} mounted={mounted}>
        <Carousel
          items={newReleases}
          loading={newReleasesLoading}
          renderItem={(game) => (
            <GameCard key={game.id} game={game} subtitle={game.release_date} />
          )}
        />
      </Section>

      {/* ── Próximamente ──────────────────────────────────────────────────────── */}
      <Section title="Próximamente" delay={200} mounted={mounted}>
        <Carousel
          items={comingSoon}
          loading={comingSoonLoading}
          renderItem={(game) => (
            <GameCard
              key={game.id}
              game={game}
              subtitle={game.release_date ? `Sale el ${game.release_date}` : null}
              badge="Pronto"
            />
          )}
        />
      </Section>

      {/* ── RPG ───────────────────────────────────────────────────────────────── */}
      <Section
        title="Lo mejor de RPG"
        viewAllHref={genreSearchHref('RPG')}
        delay={300}
        mounted={mounted}
      >
        <Carousel
          items={rpgGames}
          loading={rpgLoading}
          renderItem={(game) => (
            <GameCard
              key={game.id}
              game={game}
              scoreInfo={
                game.source === 'community' && game.average_score != null
                  ? { score: game.average_score, community: true }
                  : null
              }
              subtitle={game.source !== 'community' ? game.year?.toString() : null}
            />
          )}
        />
      </Section>

      {/* ── Acción ────────────────────────────────────────────────────────────── */}
      <Section
        title="Lo mejor de Acción"
        viewAllHref={genreSearchHref('Acción')}
        delay={400}
        mounted={mounted}
      >
        <Carousel
          items={accionGames}
          loading={accionLoading}
          renderItem={(game) => (
            <GameCard
              key={game.id}
              game={game}
              scoreInfo={
                game.source === 'community' && game.average_score != null
                  ? { score: game.average_score, community: true }
                  : null
              }
              subtitle={game.source !== 'community' ? game.year?.toString() : null}
            />
          )}
        />
      </Section>

      {/* ── Indie ─────────────────────────────────────────────────────────────── */}
      <Section
        title="Lo mejor de Indie"
        viewAllHref={genreSearchHref('Indie')}
        delay={500}
        mounted={mounted}
      >
        <Carousel
          items={indieGames}
          loading={indieLoading}
          renderItem={(game) => (
            <GameCard
              key={game.id}
              game={game}
              scoreInfo={
                game.source === 'community' && game.average_score != null
                  ? { score: game.average_score, community: true }
                  : null
              }
              subtitle={game.source !== 'community' ? game.year?.toString() : null}
            />
          )}
        />
      </Section>

      {/* ── Actividad de la comunidad ────────────────────────────────────────── */}
      <Section
        title="Actividad de la comunidad"
        subtitle="Las últimas reseñas de nuestra comunidad"
        viewAllHref="/feed"
        delay={600}
        mounted={mounted}
      >
        {reviewsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="bg-[#111111] rounded-xl p-4 animate-pulse flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#1A1A1A]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 rounded-full bg-[#1A1A1A] w-2/3" />
                    <div className="h-2.5 rounded-full bg-[#1A1A1A] w-1/2" />
                  </div>
                </div>
                <div className="space-y-2 flex-1">
                  <div className="h-2.5 rounded-full bg-[#1A1A1A] w-full" />
                  <div className="h-2.5 rounded-full bg-[#1A1A1A] w-4/5" />
                  <div className="h-2.5 rounded-full bg-[#1A1A1A] w-3/5" />
                </div>
              </div>
            ))}
          </div>
        ) : reviews.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {reviews.map(item => <ReviewCard key={item.id} item={item} />)}
          </div>
        ) : (
          <p className="text-[#71717A] text-sm py-4">
            Sé el primero en escribir una reseña.{' '}
            <Link href="/search" className="text-[#A855F7] hover:underline">Explorar juegos →</Link>
          </p>
        )}
      </Section>

      {ratingGameId && (
        <QuickRateModal
          key={ratingGameId}
          gameId={ratingGameId}
          onClose={closeRating}
          onSessionExpired={handleSessionExpired}
        />
      )}
    </div>
  );
}
