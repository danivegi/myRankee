// Notification preferences: which preference controls each notification type. No imports, so it runs under
// `node --test` (src/lib/__tests__/notification-rules.test.mjs). Used by src/lib/notifications.js (in-app
// notifications), src/lib/achievement-unlock.js, the preferences route and, through the notification rows they
// create, the app's push notifications (src/lib/push.js): one preference turns off both.

/**
 * Every preference and its default (on). Stored in user_notification_preferences.preferences (JSONB); a key that
 * isn't stored means its default, so a new key (e.g. `achievements`) needs no backfill.
 *
 * - list_likes: "Seguidores de tus listas" — when someone follows one of your lists (the key keeps its old name:
 *   lists have no likes, and existing rows already store it).
 * - follows_back: when someone you already follow follows you; new_followers covers everyone else.
 */
export const DEFAULT_PREFERENCES = Object.freeze({
  review_likes:        true,
  comments_on_reviews: true,
  new_followers:       true,
  follows_back:        true,
  list_likes:          true,
  achievements:        true,
});

export const PREFERENCE_KEYS = Object.freeze(Object.keys(DEFAULT_PREFERENCES));

/** The stored value (JSONB object, JSON text or nothing) merged over the defaults; unknown/non-boolean values dropped. */
export function parsePreferences(stored) {
  let raw = stored;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  const prefs = { ...DEFAULT_PREFERENCES };
  if (raw && typeof raw === 'object') {
    for (const key of PREFERENCE_KEYS) {
      if (typeof raw[key] === 'boolean') prefs[key] = raw[key];
    }
  }
  return prefs;
}

/** Only the known boolean keys of a request body (a PUT can send some or all of them). */
export function pickPreferenceUpdates(body) {
  const updates = {};
  if (!body || typeof body !== 'object') return updates;
  for (const key of PREFERENCE_KEYS) {
    if (typeof body[key] === 'boolean') updates[key] = body[key];
  }
  return updates;
}

/**
 * The preference that controls a notification type, or null when none does (moderation notices always arrive).
 * `followBack`: for a follow, the recipient already follows the sender.
 */
export function preferenceKeyFor(type, { followBack = false } = {}) {
  switch (type) {
    case 'like':        return 'review_likes';
    case 'comment':     return 'comments_on_reviews';
    case 'follow':      return followBack ? 'follows_back' : 'new_followers';
    case 'list_follow': return 'list_likes';
    case 'achievement': return 'achievements';
    default:            return null;
  }
}

/** Whether the stored preferences allow this notification. */
export function allowsNotification(stored, type, options) {
  const key = preferenceKeyFor(type, options);
  if (!key) return true;
  return parsePreferences(stored)[key] !== false;
}
