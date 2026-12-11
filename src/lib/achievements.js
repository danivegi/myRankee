import pool from './db';
import { unlockAchievements } from './achievement-unlock';

// Catalogue and logic: src/lib/achievement-unlock.js (tested with `npm test`).

/**
 * Unlocks what `userId` has earned (+ notifications) → `[{key, title, tier}]`, the response's `new_achievements`.
 * Never throws (failures are logged): call it after the action's own writes. When the achievements belong to
 * someone else (follows, likes), run it with `after()` from next/server instead of leaving a floating promise.
 */
export function checkAndUnlockAchievements(userId) {
  return unlockAchievements(pool, userId);
}
