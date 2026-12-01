'use client';

// The "Puntuar juego" modal (score + optional review), shared by the game page and the home's hero
// "Puntuar" button. Saves the rating, then the review if there's text; toasts and errors as on the game page.
import { useState } from 'react';
import { Anton } from 'next/font/google';
import ModalPortal from '@/app/components/ModalPortal';
import { apiErrorMessage, readJson } from '@/lib/api-error';
import { useToast } from './ToastProvider';

const anton = Anton({ weight: '400', subsets: ['latin'], display: 'swap' });

export function fireAchievementToasts(newAchievements, addAchievementToast) {
  if (!Array.isArray(newAchievements)) return;
  newAchievements.forEach((a, i) => {
    setTimeout(() => addAchievementToast({ title: a.title, tier: a.tier, code: a.key }), i * 600);
  });
}

export function IconStar({ size = 16, fill = 'none', color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function IconStarHalf({ size = 16, color = '#A855F7' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17.8 5.8 21 7 14.1 2 9.3l7-.8L12 2" fill={color} />
      <path d="M12 2v15.8" />
    </svg>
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

// ── Rating modal ──────────────────────────────────────────────────────────────

export default function RatingModal({ gameId, onClose, onSubmit, onAchievementsUnlocked, initialScore = 0, initialContent = '' }) {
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
