import pool from './db';
import { unlockAchievements } from './achievement-unlock';
import { schedulePush } from './push';

// Catalogue and logic: src/lib/achievement-unlock.js (tested with `npm test`).

/**
 * Unlocks what `userId` has earned (+ notifications) → `[{key, title, tier}]`, the response's `new_achievements`.
 * Never throws (failures are logged): call it after the action's own writes. When the achievements belong to
 * someone else (follows, likes), run it with `after()` from next/server instead of leaving a floating promise, and
 * pass `{push: true}`: that user isn't looking at the app, so the achievement also goes to their phone. Your own
 * actions don't push (the response's toast already tells you).
 */
export function checkAndUnlockAchievements(userId, { push = false } = {}) {
  return unlockAchievements(pool, userId, push ? { onNotified: schedulePush } : undefined);
}
