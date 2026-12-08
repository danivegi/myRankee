'use client';

import { useEffect, useState } from 'react';
import RatingModal, { fireAchievementToasts } from './RatingModal';
import { useToast } from './ToastProvider';

/**
 * "Puntuar" outside the game page (home hero): the game page's RatingModal, prefilled with the viewer's
 * current score and review. Both come from the same endpoints the game page uses — `/api/ratings` (score)
 * and the first page of `/api/reviews`, whose `viewer_review` is the viewer's own review wherever it is.
 * The modal appears once they're loaded (its fields take their initial values on mount).
 *
 * `onSessionExpired`: the token was rejected (401) — the caller sends the user to log in.
 */
export default function QuickRateModal({ gameId, onClose, onSessionExpired }) {
  const { addAchievementToast } = useToast();
  const [initial, setInitial] = useState(null); // { score, content } once loaded

  useEffect(() => {
    const controller = new AbortController();
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
    const opts = { headers, signal: controller.signal };
    const id = encodeURIComponent(gameId);

    Promise.all([
      fetch(`/api/ratings?igdb_game_id=${id}`, opts),
      fetch(`/api/reviews?igdb_game_id=${id}&limit=1`, opts),
    ])
      .then(async ([ratingRes, reviewsRes]) => {
        if (ratingRes.status === 401) { onSessionExpired(); return; }
        const rating  = ratingRes.ok ? await ratingRes.json() : null;
        const reviews = reviewsRes.ok ? await reviewsRes.json() : null;
        const review  = reviews?.viewer_review ?? null;
        const raw     = rating?.score ?? review?.score ?? null;
        setInitial({ score: raw != null ? parseFloat(raw) : 0, content: review?.content ?? '' });
      })
      // Couldn't read the current values (offline…): open empty, saving still works or shows its error.
      .catch((err) => { if (err?.name !== 'AbortError') setInitial({ score: 0, content: '' }); });

    return () => controller.abort();
  }, [gameId, onSessionExpired]);

  if (!initial) return null;

  return (
    <RatingModal
      gameId={Number(gameId)}
      initialScore={initial.score}
      initialContent={initial.content}
      onClose={onClose}
      onAchievementsUnlocked={(achievements) => fireAchievementToasts(achievements, addAchievementToast)}
      // Same signal the game page sends after saving (PersonalRating listens to it).
      onSubmit={(score) => window.dispatchEvent(new CustomEvent('personal-rating-updated', { detail: { gameId: Number(gameId), score } }))}
      onRemoved={() => window.dispatchEvent(new CustomEvent('personal-rating-updated', { detail: { gameId: Number(gameId), score: null } }))}
    />
  );
}
