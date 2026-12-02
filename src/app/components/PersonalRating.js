'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import { formatScore } from '@/lib/format-score';
import { IconStar, IconStarHalf } from '@/app/components/icons';

function subscribeNothing() { return () => {}; }
function readSignedIn() {
  try { return !!localStorage.getItem('token'); } catch { return false; }
}

// undefined = still loading, null = logged in but no rating, number = has rating
export default function PersonalRating({ gameId }) {
  const [score, setScore] = useState(undefined);
  // false on the server and during hydration, so the SSR markup matches; the real value right after.
  const loggedIn = useSyncExternalStore(subscribeNothing, readSignedIn, () => false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch(`/api/ratings?igdb_game_id=${gameId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setScore(data?.score != null ? parseFloat(data.score) : null))
      .catch(() => setScore(null));
  }, [gameId]);

  useEffect(() => {
    function onRatingUpdated(e) {
      if (String(e.detail.gameId) === String(gameId)) setScore(e.detail.score);
    }
    window.addEventListener('personal-rating-updated', onRatingUpdated);
    return () => window.removeEventListener('personal-rating-updated', onRatingUpdated);
  }, [gameId]);

  // Not logged in, or still loading — render nothing so layout doesn't jump on SSR
  if (!loggedIn || score === undefined) return null;

  const full  = score != null ? Math.floor(score) : 0;
  const half  = score != null && score % 1 >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1">
        {Array.from({ length: full  }).map((_, i) => <IconStar     key={`f${i}`} size={20} fill="#A855F7" color="#A855F7" />)}
        {half &&                                       <IconStarHalf              size={20} color="#A855F7" />}
        {Array.from({ length: empty }).map((_, i) => <IconStar     key={`e${i}`} size={20} fill="none"    color="#3F3F46" />)}
      </div>
      {score != null ? (
        <div className="flex flex-col leading-tight">
          <span className="text-white font-bold text-xl">{formatScore(score)}</span>
          <span className="text-[#71717A] text-xs font-mono">Tu valoración personal</span>
        </div>
      ) : (
        <span className="text-[#71717A] text-xs font-mono">Sin valorar aún</span>
      )}
    </div>
  );
}