'use client';

import { useState, useEffect, useRef } from 'react';
import ModalPortal from '@/app/components/ModalPortal';
import { formatScore } from '@/lib/format-score';
import { apiErrorMessage, readJson } from '@/lib/api-error';
import { useRouter } from 'next/navigation';
import { Anton, Inter } from 'next/font/google';
import Image from 'next/image';
import Link from 'next/link';
import { useToast } from './ToastProvider';
import { parseDbDate } from '@/lib/dateUtils';
import ReviewCommentsSection from './ReviewCommentsSection';
import Avatar from './Avatar';
import ShareModal from './ShareModal';
import ReportModal from './ReportModal';

function fireAchievementToasts(newAchievements, addAchievementToast) {
  if (!Array.isArray(newAchievements)) return;
  newAchievements.forEach((a, i) => {
    setTimeout(() => addAchievementToast({ title: a.title, tier: a.tier, code: a.key }), i * 600);
  });
}

const anton = Anton({ weight: '400', subsets: ['latin'], display: 'swap' });
const inter = Inter({ subsets: ['latin'], display: 'swap' });

// ── Icons ─────────────────────────────────────────────────────────────────────

function IconStar({ size = 16, fill = 'none', color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function IconStarHalf({ size = 16, color = '#A855F7' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17.8 5.8 21 7 14.1 2 9.3l7-.8L12 2" fill={color} />
      <path d="M12 2v15.8" />
    </svg>
  );
}

function IconShare({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function IconMessage({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function IconFlag({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

function IconDots({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
    </svg>
  );
}

function DeleteConfirmModal({ onCancel, onConfirm, deleting }) {
  return (
    <ModalPortal onClose={() => { if (!deleting) onCancel(); }} label="Eliminar reseña">
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#1A1A1A] bg-[#111111] p-6 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-2">
          <h3 className="text-white font-semibold text-base">Eliminar reseña</h3>
          <p className="text-[#9CA3AF] text-sm leading-relaxed">
            ¿Seguro que quieres eliminar esta reseña? Esta acción no se puede deshacer.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-xl border border-[#1A1A1A] text-[#9CA3AF] text-sm py-2.5 hover:border-[#3F3F46] hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 rounded-xl text-sm py-2.5 font-medium transition-all disabled:opacity-40"
            style={{ backgroundColor: '#EF4444', color: '#fff' }}
          >
            {deleting ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

function IconHeart({ size = 14, color = 'currentColor', filled = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconCheck({ size = 16, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// ── Star display (read-only) ──────────────────────────────────────────────────

function StarRating({ value, size = 16 }) {
  if (!value) {
    return (
      <div className="flex items-center gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <IconStar key={i} size={size} fill="none" color="#71717A" />
        ))}
      </div>
    );
  }
  const full  = Math.floor(value);
  const half  = value % 1 >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: full  }).map((_, i) => <IconStar     key={`f${i}`} size={size} fill="#A855F7" color="#A855F7" />)}
      {half &&                                       <IconStarHalf              size={size} color="#A855F7" />}
      {Array.from({ length: empty }).map((_, i) => <IconStar     key={`e${i}`} size={size} fill="none"    color="#71717A" />)}
    </div>
  );
}

// ── Interactive star picker ───────────────────────────────────────────────────

function StarPicker({ value, onChange }) {
  const [selected,    setSelected]    = useState(value);
  const [hover,       setHover]       = useState(null);
  const [poppedStar,  setPoppedStar]  = useState(null);
  // display = hover preview while mousing over stars, otherwise the confirmed selection
  const display = hover ?? selected;

  function handleMouseMove(e, star) {
    const rect = e.currentTarget.getBoundingClientRect();
    const half = e.clientX - rect.left < rect.width / 2;
    setHover(half ? star - 0.5 : star);
  }

  function handleClick(e, star) {
    const rect = e.currentTarget.getBoundingClientRect();
    const half = e.clientX - rect.left < rect.width / 2;
    const val = half ? star - 0.5 : star;
    setSelected(val);
    setHover(null);
    onChange(val);
    setPoppedStar(val);
    setTimeout(() => setPoppedStar(null), 300);
  }

  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(null)}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled   = display >= star;
        const halfFill = !filled && display >= star - 0.5;
        const isPopped = poppedStar !== null && (
          poppedStar >= star || (poppedStar >= star - 0.5 && poppedStar < star)
        );
        return (
          <div
            key={star}
            className={`cursor-pointer select-none${isPopped ? ' star-pop' : ''}`}
            style={{ transition: 'color 120ms ease-out' }}
            onMouseMove={(e) => handleMouseMove(e, star)}
            onClick={(e) => handleClick(e, star)}
          >
            {filled   ? <IconStar size={32} fill="#A855F7" color="#A855F7" /> :
             halfFill ? <IconStarHalf size={32} color="#A855F7" /> :
                        <IconStar size={32} fill="none" color="#3F3F46" />}
          </div>
        );
      })}
      <span className="text-[#A855F7] font-mono text-sm w-8 text-center ml-1">
        {display > 0 ? display : ''}
      </span>
    </div>
  );
}

// ── Add to list modal ─────────────────────────────────────────────────────────

function AddToListModal({ gameId, onClose }) {
  const { addToast } = useToast();
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  // Ids of my lists that already include this game (checkmarks); tapping toggles add/remove.
  const [added, setAdded] = useState(new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      try {
        const meRes = await fetch('/api/auth/me', { headers });
        if (!meRes.ok) { setLoading(false); return; }
        const { user } = await meRes.json();
        // With the token the owner also gets their private lists.
        const [listsRes, containsRes] = await Promise.all([
          fetch(`/api/users/${encodeURIComponent(user.username)}/lists`, { headers }),
          fetch(`/api/lists/contains?igdb_game_id=${encodeURIComponent(gameId)}`, { headers }),
        ]);
        if (listsRes.ok) {
          const data = await listsRes.json();
          setLists(Array.isArray(data) ? data : []);
        }
        if (containsRes.ok) {
          const data = await containsRes.json();
          setAdded(new Set(Array.isArray(data?.list_ids) ? data.list_ids : []));
        }
      } catch {
        // fail silently
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [gameId]);

  async function handleToggle(list) {
    const token = localStorage.getItem('token');
    const isAdded = added.has(list.id);
    setBusy(list.id);
    setError('');
    try {
      const res = await fetch(`/api/lists/${list.id}/games`, {
        method: isAdded ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ igdb_game_id: gameId }),
      });
      const data = await res.json().catch(() => ({}));
      // 409: it was already there (e.g. added from another tab) — show it as added.
      if (!res.ok && !(res.status === 409 && !isAdded)) {
        const message = data.error || (isAdded ? 'Error al quitar el juego' : 'Error al añadir el juego');
        setError(message);
        addToast(message, 'error');
        return;
      }
      setAdded((prev) => {
        const next = new Set(prev);
        if (isAdded) next.delete(list.id); else next.add(list.id);
        return next;
      });
      setLists((prev) => prev.map((l) => (
        l.id === list.id && res.ok ? { ...l, games_count: Math.max(0, (l.games_count ?? 0) + (isAdded ? -1 : 1)) } : l
      )));
      addToast(isAdded ? `Quitado de «${list.title}»` : `Añadido a «${list.title}»`);
    } catch {
      const message = isAdded ? 'Error al quitar el juego' : 'Error al añadir el juego';
      setError(message);
      addToast(message, 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <ModalPortal onClose={onClose} label="Añadir a lista">
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-fade-in" style={{ backgroundColor: 'rgba(0,0,0,0.85)' }} onClick={onClose}>
      <div className="modal-scale-in w-full max-w-sm rounded-2xl border border-[#1A1A1A] flex flex-col gap-4 p-6" style={{ backgroundColor: '#111111' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className={`${anton.className} text-white text-2xl`}>Añadir a lista</h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white transition-colors cursor-pointer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 rounded-full border-2 border-[#A855F7] border-t-transparent animate-spin" />
          </div>
        ) : lists.length === 0 ? (
          <div className="py-6 text-center flex flex-col gap-3">
            <p className="text-[#71717A] text-sm">No tienes listas todavía.</p>
            <Link href="/lists" onClick={onClose} className="text-[#A855F7] text-sm hover:underline">
              Crear una lista
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
            {lists.map((list) => {
              const isAdded = added.has(list.id);
              const isAdding = busy === list.id;
              return (
                <button
                  key={list.id}
                  onClick={() => handleToggle(list)}
                  disabled={busy != null}
                  aria-pressed={isAdded}
                  title={isAdded ? 'Quitar de esta lista' : 'Añadir a esta lista'}
                  className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${
                    isAdded
                      ? 'border-[#A855F7] bg-[#A855F7]/10 text-[#A855F7] hover:bg-[#A855F7]/20'
                      : 'border-[#1A1A1A] text-white hover:bg-[#1A1A1A]'
                  }`}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{list.title}</span>
                    <span className="text-[#71717A] text-xs">
                      {list.games_count} {list.games_count === 1 ? 'juego' : 'juegos'}
                      {list.is_public === false && ' · Privada'}
                    </span>
                  </div>
                  {isAdding ? (
                    <div className="w-4 h-4 rounded-full border-2 border-[#A855F7] border-t-transparent animate-spin" />
                  ) : isAdded ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="pt-2 border-t border-[#1A1A1A]">
          <Link
            href="/lists"
            onClick={onClose}
            className="text-[#71717A] text-xs hover:text-white transition-colors"
          >
            + Crear nueva lista
          </Link>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ── Rating modal ──────────────────────────────────────────────────────────────

function RatingModal({ gameId, onClose, onSubmit, onAchievementsUnlocked, initialScore = 0, initialContent = '' }) {
  const { addToast } = useToast();
  const [score, setScore]     = useState(initialScore);
  const [content, setContent] = useState(initialContent);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  async function handleSubmit() {
    if (score === 0) { setError('Selecciona una puntuación para continuar'); return; }
    setLoading(true);
    setError('');
    const token = localStorage.getItem('token');
    try {
      const ratingRes = await fetch('/api/ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ igdb_game_id: gameId, score }),
      });
      const ratingData = await readJson(ratingRes);
      if (!ratingRes.ok) {
        // Nothing was saved: keep the modal open with the server's reason.
        const message = apiErrorMessage(ratingData, 'No se ha podido guardar la puntuación.');
        setError(message);
        addToast(message, 'error');
        return;
      }
      addToast('¡Juego puntuado correctamente!');

      const allAchievements = [];
      if (Array.isArray(ratingData?.new_achievements)) {
        allAchievements.push(...ratingData.new_achievements);
      }

      if (content.trim()) {
        const reviewRes = await fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ igdb_game_id: gameId, content: content.trim() }),
        });
        const reviewData = await readJson(reviewRes);
        if (!reviewRes.ok) {
          // The score IS saved; the review isn't: say so and keep the modal open to fix the text.
          const message = `Tu puntuación se ha guardado, pero la reseña no: ${apiErrorMessage(reviewData, 'inténtalo de nuevo.')}`;
          setError(message);
          addToast(message, 'error');
          onAchievementsUnlocked(allAchievements);
          onSubmit(score);
          return;
        }
        addToast('¡Reseña publicada!');
        if (Array.isArray(reviewData?.new_achievements)) {
          allAchievements.push(...reviewData.new_achievements);
        }
      }

      // Fire achievements BEFORE closing — onAchievementsUnlocked runs in GameInteractions
      // which stays mounted, avoiding any stale-closure/unmount timing issue.
      onAchievementsUnlocked(allAchievements);
      onSubmit(score);
      onClose();
    } catch {
      setError('Error al guardar. Inténtalo de nuevo.');
      addToast('Error al guardar. Inténtalo de nuevo.', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalPortal onClose={onClose} label="Puntuar juego">
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-fade-in" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }} onClick={onClose}>
      <div className="modal-scale-in w-full max-w-md rounded-2xl border border-[#1A1A1A] flex flex-col gap-6 p-6" style={{ backgroundColor: '#111111' }} onClick={(e) => e.stopPropagation()}>

        <div className="flex items-center justify-between">
          <h2 className={`${anton.className} text-white text-2xl`}>Puntuar juego</h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white transition-colors cursor-pointer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[#71717A] text-sm">Tu puntuación</span>
          <StarPicker value={score} onChange={setScore} />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[#71717A] text-sm">Reseña <span className="text-[#71717A] font-mono text-xs">(opcional)</span></span>
          </div>
          <textarea
            value={content}
            onChange={(e) => { setContent(e.target.value); if (error && error.includes('reseña')) setError(''); }}
            placeholder="¿Qué te ha parecido el juego?"
            rows={4}
            className={`bg-[#0A0A0A] border rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#71717A] focus:outline-none transition-colors resize-none ${
              error && error.includes('reseña') ? 'border-red-500 focus:border-red-400' : 'border-[#1A1A1A] focus:border-[#A855F7]'
            }`}
          />
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-full border border-[#1A1A1A] text-[#71717A] text-sm hover:text-white hover:border-[#71717A] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || score === 0}
            className="flex-1 py-2.5 rounded-full bg-[#A855F7] text-[#0A0A0A] text-sm font-semibold hover:bg-[#9333EA] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {loading ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

const BACKLOG_OPTIONS = [
  { status: 'jugado',    label: 'Jugado',    icon: <IconCheck size={15} color="currentColor" /> },
  { status: 'jugando',   label: 'Jugando',   icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> },
  { status: 'pendiente', label: 'Pendiente', icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> },
];

const BACKLOG_TOAST = {
  jugado:    'Marcado como "Jugado" ✓',
  jugando:   'Marcado como "Jugando" ✓',
  pendiente: 'Añadido a "Pendiente" ✓',
};

export default function GameInteractions({ gameId, gameData }) {
  const router = useRouter();

  const { addToast, addAchievementToast } = useToast();
  const [stats, setStats]                 = useState(null);
  const [reviews, setReviews]             = useState([]);
  // Reviews come in pages of 10 ("Ver más reseñas"); the viewer's own one comes apart (viewer_review).
  const [reviewsCursor, setReviewsCursor] = useState(null);
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const [viewerReview, setViewerReview]   = useState(null);
  const [backlogStatus, setBacklog]       = useState(null);
  const [modalOpen, setModalOpen]         = useState(false);
  const [listModalOpen, setListModal]     = useState(false);
  const [backlogLoading, setBacklogL]     = useState(false);
  const [currentUsername, setCurrentUsername] = useState(null);
  const [expandedReviews, setExpandedReviews] = useState(new Set());
  const [commentCounts, setCommentCounts]     = useState({});
  const [shareTarget,   setShareTarget]       = useState(null);
  const [reportTarget,  setReportTarget]      = useState(null); // { type, id }
  const [likedMap,      setLikedMap]          = useState({});
  const [likesMap,      setLikesMap]          = useState({});
  const [heartAnimMap,  setHeartAnimMap]      = useState({});
  const [likingMap,     setLikingMap]         = useState({});
  const [favorited,     setFavorited]         = useState(false);
  const [favLoading,    setFavLoading]        = useState(false);
  const [favAnim,       setFavAnim]           = useState(false);
  const [openKebabId,   setOpenKebabId]       = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deletingReview,  setDeletingReview]  = useState(false);
  const [myScore,          setMyScore]        = useState(0);
  const [myReviewContent,  setMyReviewContent] = useState('');

  async function loadStats() {
    const res = await fetch(`/api/games/${gameId}/stats`);
    if (res.ok) setStats(await res.json());
  }

  // Per-review UI state (comment counts, likes) from a page of reviews.
  function reviewMaps(list) {
    const counts = {};
    const liked  = {};
    const likes  = {};
    list.forEach((r) => {
      counts[r.id] = r.comments_count ?? 0;
      liked[r.id]  = r.viewer_liked   ?? false;
      likes[r.id]  = r.likes_count    ?? 0;
    });
    return { counts, liked, likes };
  }

  async function fetchReviewsPage(cursor) {
    const token = localStorage.getItem('token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const params = new URLSearchParams({ igdb_game_id: String(gameId), limit: '10' });
    if (cursor) params.set('cursor', cursor);
    const res = await fetch(`/api/reviews?${params}`, { headers });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.reviews) ? data : null;
  }

  async function loadReviews() {
    const data = await fetchReviewsPage(null);
    if (!data) return;
    setReviews(data.reviews);
    setReviewsCursor(data.has_more ? data.next_cursor : null);
    setViewerReview(data.viewer_review ?? null);
    const { counts, liked, likes } = reviewMaps(data.reviews);
    setCommentCounts(counts);
    setLikedMap(liked);
    setLikesMap(likes);
  }

  async function loadMoreReviews() {
    if (!reviewsCursor || loadingMoreReviews) return;
    setLoadingMoreReviews(true);
    try {
      const data = await fetchReviewsPage(reviewsCursor);
      if (!data) return;
      setReviews((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...data.reviews.filter((r) => !seen.has(r.id))];
      });
      setReviewsCursor(data.has_more ? data.next_cursor : null);
      const { counts, liked, likes } = reviewMaps(data.reviews);
      // Keep what the viewer already changed on screen; only add the new reviews.
      setCommentCounts((prev) => ({ ...counts, ...prev }));
      setLikedMap((prev) => ({ ...liked, ...prev }));
      setLikesMap((prev) => ({ ...likes, ...prev }));
    } finally {
      setLoadingMoreReviews(false);
    }
  }

  async function loadBacklog() {
    const token = localStorage.getItem('token');
    if (!token) return;
    const res = await fetch('/api/backlog', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      const entry = data.find((e) => String(e.igdb_game_id) === String(gameId));
      setBacklog(entry?.status ?? null);
    }
  }

  async function loadFavorite() {
    const token = localStorage.getItem('token');
    if (!token) return;
    const res = await fetch(`/api/favorites/check/${gameId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setFavorited(data.favorited);
    }
  }

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setCurrentUsername(d?.user?.username ?? null))
        .catch(() => {});
    }
    void (async () => {
      await loadStats();
      await loadReviews();
      await loadBacklog();
      await loadFavorite();
      // Load current user's own rating (covers the case: rating exists but no review)
      const token = localStorage.getItem('token');
      if (token) {
        const res = await fetch(`/api/ratings?igdb_game_id=${gameId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.score != null) setMyScore(parseFloat(data.score));
        }
      }
    })();
  }, [gameId]);

  // Sync current user's review content (and score from joined rating) whenever reviews load. Their
  // review may be on a later page: the API sends it apart as viewer_review.
  useEffect(() => {
    if (!currentUsername) return;
    const mine = viewerReview ?? reviews.find((r) => r.username === currentUsername);
    if (mine) {
      setMyReviewContent(mine.content ?? '');
      if (mine.score != null) setMyScore(parseFloat(mine.score));
    }
  }, [currentUsername, reviews, viewerReview]);

  function toggleComments(reviewId) {
    setExpandedReviews((prev) => {
      const next = new Set(prev);
      if (next.has(reviewId)) next.delete(reviewId);
      else next.add(reviewId);
      return next;
    });
  }

  useEffect(() => {
    if (!openKebabId) return;
    function close() { setOpenKebabId(null); }
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [openKebabId]);

  async function handleDeleteReview(reviewId) {
    const token = localStorage.getItem('token');
    if (!token) return;
    setDeletingReview(true);
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setReviews((prev) => prev.filter((r) => r.id !== reviewId));
        setViewerReview((v) => (v?.id === reviewId ? null : v));
        setDeleteConfirmId(null);
        addToast('Reseña eliminada', 'success');
        loadStats();
      } else {
        const data = await res.json().catch(() => ({}));
        addToast(data.error ?? 'Error al eliminar la reseña', 'error');
      }
    } catch {
      addToast('Error de conexión', 'error');
    } finally {
      setDeletingReview(false);
    }
  }

  async function handleReviewLike(reviewId) {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/login'); return; }
    if (likingMap[reviewId]) return;
    setLikingMap((prev) => ({ ...prev, [reviewId]: true }));
    const newLiked = !likedMap[reviewId];
    setLikedMap((prev) => ({ ...prev, [reviewId]: newLiked }));
    setLikesMap((prev) => ({ ...prev, [reviewId]: (prev[reviewId] ?? 0) + (newLiked ? 1 : -1) }));
    setHeartAnimMap((prev) => ({ ...prev, [reviewId]: true }));
    setTimeout(() => setHeartAnimMap((prev) => ({ ...prev, [reviewId]: false })), 600);
    try {
      const res = await fetch(`/api/reviews/${reviewId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLikedMap((prev) => ({ ...prev, [reviewId]: data.liked }));
        setLikesMap((prev) => ({ ...prev, [reviewId]: data.likes_count }));
      } else {
        setLikedMap((prev) => ({ ...prev, [reviewId]: !newLiked }));
        setLikesMap((prev) => ({ ...prev, [reviewId]: (prev[reviewId] ?? 0) - (newLiked ? 1 : -1) }));
      }
    } catch {
      setLikedMap((prev) => ({ ...prev, [reviewId]: !newLiked }));
      setLikesMap((prev) => ({ ...prev, [reviewId]: (prev[reviewId] ?? 0) - (newLiked ? 1 : -1) }));
    } finally {
      setLikingMap((prev) => ({ ...prev, [reviewId]: false }));
    }
  }

  function requireAuth(fn) {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/login'); return; }
    fn();
  }

  async function handleBacklog(status) {
    requireAuth(async () => {
      setBacklogL(true);
      const token = localStorage.getItem('token');
      const newStatus = backlogStatus === status ? null : status;
      try {
        if (newStatus) {
          const backlogRes = await fetch('/api/backlog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ igdb_game_id: gameId, status: newStatus }),
          });
          const backlogData = await readJson(backlogRes);
          if (!backlogRes.ok) { addToast(apiErrorMessage(backlogData, 'No se ha podido actualizar tu backlog'), 'error'); return; }
          fireAchievementToasts(backlogData?.new_achievements, addAchievementToast);
          setBacklog(newStatus);
          addToast(BACKLOG_TOAST[newStatus]);
        } else {
          const res = await fetch('/api/backlog', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ igdb_game_id: gameId }),
          });
          if (!res.ok) { addToast(apiErrorMessage(await readJson(res), 'No se ha podido quitar de tu backlog'), 'error'); return; }
          setBacklog(null);
          addToast('Eliminado de tu backlog');
        }
      } catch {
        addToast('Error de conexión', 'error');
      } finally {
        setBacklogL(false);
      }
    });
  }

  async function handleFavoriteToggle() {
    requireAuth(async () => {
      const token = localStorage.getItem('token');
      if (favLoading) return;
      const newFav = !favorited;
      setFavorited(newFav);
      setFavAnim(true);
      setTimeout(() => setFavAnim(false), 600);
      setFavLoading(true);
      try {
        const res = newFav
          ? await fetch('/api/favorites', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ igdb_game_id: gameId }),
            })
          : await fetch(`/api/favorites/${gameId}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
        if (!res.ok) {
          setFavorited(!newFav); // undo the optimistic change
          addToast(apiErrorMessage(await readJson(res), 'No se han podido actualizar tus favoritos'), 'error');
          return;
        }
        addToast(newFav ? 'Añadido a favoritos ♥' : 'Eliminado de favoritos');
      } catch {
        setFavorited(!newFav);
        addToast('Error de conexión', 'error');
      } finally {
        setFavLoading(false);
      }
    });
  }

  function handleRateClick() {
    requireAuth(() => setModalOpen(true));
  }

  function handleSubmitted(submittedScore) {
    setMyScore(submittedScore);
    window.dispatchEvent(new CustomEvent('personal-rating-updated', { detail: { gameId, score: submittedScore } }));
    loadStats();
    loadReviews();
  }

  function handleAchievementsUnlocked(achievements) {
    fireAchievementToasts(achievements, addAchievementToast);
  }

  const avgScore = stats?.avg_score ?? null;
  const totalRatings = stats?.total_ratings ?? 0;

  return (
    <>
      {/* ── Community Score ── */}
      <div className="flex items-center gap-3">
        {avgScore ? (
          <>
            <span className={`${anton.className} text-[#A855F7] text-[48px] leading-none`}>
              {formatScore(avgScore)}
            </span>
            <div className="flex flex-col gap-0.5">
              <StarRating value={avgScore} size={16} />
              <span className="text-[#71717A] text-[11px] font-mono">
                {totalRatings} {totalRatings === 1 ? 'valoración' : 'valoraciones'}
              </span>
            </div>
          </>
        ) : (
          <>
            <StarRating value={0} size={18} />
            <span className="text-[#71717A] text-sm font-mono">Sin valoraciones aún</span>
          </>
        )}
      </div>

      {/* ── Action buttons ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={handleRateClick}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#A855F7] text-[#0A0A0A] text-sm font-semibold hover:bg-[#9333EA] transition-colors cursor-pointer"
        >
          <IconStar size={16} fill="#0A0A0A" color="#0A0A0A" />
          Puntuar
        </button>

        <button
          onClick={() => setShareTarget({ isGame: true, _key: Date.now() })}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#1A1A1A] text-white text-sm hover:bg-[#1A1A1A] transition-colors cursor-pointer"
        >
          <IconShare size={15} />
          Compartir
        </button>

        <button
          onClick={handleFavoriteToggle}
          disabled={favLoading}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full border text-sm transition-colors cursor-pointer disabled:opacity-50 ${
            favorited
              ? 'border-[#EF4444]/50 text-[#EF4444] bg-[#EF4444]/10 hover:bg-[#EF4444]/20'
              : 'border-[#1A1A1A] text-white hover:bg-[#1A1A1A]'
          }`}
        >
          <span className="relative inline-flex items-center justify-center">
            <span className={favAnim ? 'heart-burst' : ''}>
              <IconHeart size={15} filled={favorited} color={favorited ? '#EF4444' : 'currentColor'} />
            </span>
            {favAnim && (
              <span
                className="heart-ring absolute inset-[-4px] rounded-full pointer-events-none"
                style={{ border: `2px solid ${favorited ? '#EF4444' : '#888'}` }}
              />
            )}
          </span>
          {favorited ? 'En favoritos' : 'Favorito'}
        </button>

        <button
          onClick={() => requireAuth(() => setListModal(true))}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#1A1A1A] text-white text-sm hover:bg-[#1A1A1A] transition-colors cursor-pointer"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
            <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
          </svg>
          Añadir a lista
        </button>

        {BACKLOG_OPTIONS.map(({ status, label, icon }) => {
          const active = backlogStatus === status;
          return (
            <button
              key={status}
              onClick={() => handleBacklog(status)}
              disabled={backlogLoading}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-full border text-sm transition-colors cursor-pointer disabled:opacity-50 ${
                active
                  ? 'border-[#A855F7] text-[#A855F7] bg-[#A855F7]/10'
                  : 'border-[#71717A] text-white hover:bg-[#1A1A1A]'
              }`}
            >
              {icon}
              {label}
            </button>
          );
        })}
      </div>

      {/* ── Stats row ── */}
      {stats && (
        <div className="flex items-center gap-6 text-[#71717A] font-mono text-[12px]">
          <span><span className="text-white font-semibold">{stats.total_reviews}</span> reseñas</span>
          <span><span className="text-white font-semibold">{stats.total_backlog}</span> en backlog</span>
        </div>
      )}

      {/* ── Reviews section ── */}
      <div className="flex flex-col gap-5 mt-4 pt-6 border-t border-[#1A1A1A]">
        <h2 className={`${anton.className} text-white text-2xl`}>Reseñas</h2>

        {reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#3F3F46" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <p className="text-[#71717A] text-sm">Sé el primero en escribir una reseña.</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {reviews.map((r) => {
              const isExpanded = expandedReviews.has(r.id);
              const count = commentCounts[r.id] ?? 0;
              return (
                <div key={r.id} id={`review-${r.id}`}>
                  <div className="h-px w-full bg-[#1A1A1A]" />
                  <div className="flex flex-col gap-3 py-4">
                    <div className="flex items-center gap-3">
                      <Link href={`/user/${r.username}`} className="flex-shrink-0">
                        <Avatar user={{ username: r.username, nombre: r.nombre, avatar_url: r.avatar_url }} size={36} />
                      </Link>
                      <div className="flex flex-col gap-0.5">
                        <Link href={`/user/${r.username}`} className="text-white text-sm font-semibold hover:text-[#A855F7] transition-colors">
                          @{r.username}
                        </Link>
                        {r.score != null && <StarRating value={parseFloat(r.score)} size={12} />}
                      </div>
                      <span className="text-[#71717A] text-[11px] font-mono ml-auto">
                        {parseDbDate(r.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <p className="text-[#71717A] text-sm leading-[1.5]">{r.content}</p>

                    {/* Action row */}
                    <div className="flex items-center gap-4 pt-1">
                      {/* Like */}
                      <button
                        onClick={() => handleReviewLike(r.id)}
                        disabled={!!likingMap[r.id]}
                        className={`flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                          likedMap[r.id] ? 'text-[#A855F7]' : 'text-[#71717A] hover:text-white'
                        }`}
                      >
                        <span className="relative inline-flex items-center justify-center">
                          <span className={heartAnimMap[r.id] ? 'heart-burst' : ''}>
                            <IconHeart size={14} filled={likedMap[r.id]} color={likedMap[r.id] ? '#A855F7' : 'currentColor'} />
                          </span>
                          {heartAnimMap[r.id] && (
                            <span
                              className="heart-ring absolute inset-[-4px] rounded-full pointer-events-none"
                              style={{ border: `2px solid ${likedMap[r.id] ? '#A855F7' : '#888'}` }}
                            />
                          )}
                        </span>
                        <span>{(likesMap[r.id] ?? 0) > 0 ? likesMap[r.id] : ''}</span>
                      </button>
                      {/* Comments */}
                      <button
                        onClick={() => toggleComments(r.id)}
                        className={`flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                          isExpanded ? 'text-[#A855F7]' : 'text-[#71717A] hover:text-white'
                        }`}
                      >
                        <IconMessage />
                        <span>{count > 0 ? count : ''} Comentarios</span>
                      </button>
                      {/* Share */}
                      <button
                        onClick={() => setShareTarget({ reviewId: r.id, username: r.username, score: r.score, content: r.content, _key: Date.now() })}
                        className="flex items-center gap-1.5 text-[#71717A] hover:text-white text-xs transition-colors cursor-pointer ml-auto"
                        title="Compartir reseña"
                      >
                        <IconShare />
                      </button>
                      {/* Report (other users' reviews) */}
                      {currentUsername && currentUsername !== r.username && (
                        <button
                          onClick={() => setReportTarget({ type: 'review', id: r.id, username: r.username })}
                          className="flex items-center gap-1.5 text-[#71717A] hover:text-red-400 text-xs transition-colors cursor-pointer"
                          title="Reportar reseña"
                        >
                          <IconFlag />
                        </button>
                      )}
                      {/* Kebab menu (own reviews only) */}
                      {currentUsername === r.username && (
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenKebabId((prev) => (prev === r.id ? null : r.id));
                            }}
                            className="flex items-center text-[#71717A] hover:text-white transition-colors cursor-pointer p-1"
                            title="Opciones"
                          >
                            <IconDots size={14} />
                          </button>
                          {openKebabId === r.id && (
                            <div className="absolute right-0 bottom-7 z-20 bg-[#1A1A1A] border border-[#2A2A2A] rounded-xl py-1 min-w-[150px] shadow-xl">
                              <button
                                onClick={() => {
                                  setOpenKebabId(null);
                                  setDeleteConfirmId(r.id);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-[#2A2A2A] transition-colors cursor-pointer rounded-xl"
                              >
                                Eliminar reseña
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Expandable comments */}
                    {isExpanded && (
                      <ReviewCommentsSection
                        reviewId={r.id}
                        reviewAuthorUsername={r.username}
                        currentUsername={currentUsername}
                        onCountChange={(c) => setCommentCounts((prev) => ({ ...prev, [r.id]: c }))}
                      />
                    )}
                  </div>
                </div>
              );
            })}
            <div className="h-px w-full bg-[#1A1A1A]" />
            {reviewsCursor && (
              <button
                onClick={loadMoreReviews}
                disabled={loadingMoreReviews}
                className="self-center mt-5 px-5 py-2.5 rounded-full border border-[#3F3F46] text-white text-sm font-semibold hover:border-[#A855F7] hover:text-[#A855F7] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
              >
                {loadingMoreReviews ? 'Cargando…' : 'Ver más reseñas'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Rating modal ── */}
      {modalOpen && (
        <RatingModal
          gameId={gameId}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmitted}
          onAchievementsUnlocked={handleAchievementsUnlocked}
          initialScore={myScore}
          initialContent={myReviewContent}
        />
      )}

      {/* ── Add to list modal ── */}
      {listModalOpen && (
        <AddToListModal
          gameId={gameId}
          onClose={() => setListModal(false)}
        />
      )}

      {/* ── Report modal ── */}
      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          blockUsername={reportTarget.username ?? null}
          onBlocked={() => loadReviews()}
          onClose={() => setReportTarget(null)}
        />
      )}

      {/* ── Delete review confirmation ── */}
      {deleteConfirmId && (
        <DeleteConfirmModal
          onCancel={() => setDeleteConfirmId(null)}
          onConfirm={() => handleDeleteReview(deleteConfirmId)}
          deleting={deletingReview}
        />
      )}

      {/* ── Share modal ── */}
      {shareTarget && (
        <ShareModal
          key={shareTarget._key}
          gameId={gameId}
          gameName={gameData?.name}
          gameCover={gameData?.cover}
          gameYear={gameData?.year}
          gameGenre={gameData?.genre}
          gameSummary={gameData?.summary ?? null}
          isGame={!!shareTarget.isGame}
          userScore={shareTarget.score != null ? parseFloat(shareTarget.score) : null}
          reviewContent={shareTarget.content ?? null}
          username={shareTarget.isGame ? currentUsername : shareTarget.username}
          reviewId={shareTarget.reviewId ?? null}
          isOwn={!!currentUsername && shareTarget.username === currentUsername}
          onClose={() => setShareTarget(null)}
        />
      )}
    </>
  );
}
