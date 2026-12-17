// Achievement catalogue and unlock logic. Only pure imports: the database (`db`, anything with pg's `query`) and the
// logger are passed in, so it runs under `node --test` (src/lib/__tests__/achievement-unlock.test.mjs).
// The app routes call it through src/lib/achievements.js (`checkAndUnlockAchievements`).

import { allowsNotification } from './notification-rules.js';

export const ACHIEVEMENTS = [
  // ratings_count
  { code: 'first_rating',  title: '¡Primer premio!',                     description: 'Puntúa tu primer juego',                      tier: 'bronce',    requirement_type: 'ratings_count',   is_secret: false, requirement_value: 1    },
  { code: 'rating_10',     title: 'Crítico novato',                       description: 'Puntúa 10 juegos',                            tier: 'bronce',    requirement_type: 'ratings_count',   is_secret: false, requirement_value: 10   },
  { code: 'rating_50',     title: 'Crítico experimentado',                description: 'Puntúa 50 juegos',                            tier: 'plata',     requirement_type: 'ratings_count',   is_secret: false, requirement_value: 50   },
  { code: 'rating_100',    title: 'Crítico veterano',                     description: 'Puntúa 100 juegos',                           tier: 'oro',       requirement_type: 'ratings_count',   is_secret: false, requirement_value: 100  },
  { code: 'rating_500',    title: 'Leyenda del rating',                   description: 'Puntúa 500 juegos',                           tier: 'platino',   requirement_type: 'ratings_count',   is_secret: false, requirement_value: 500  },
  { code: 'rating_1000',   title: 'Ya toca una ducha, ¿no?',             description: 'Puntúa 1000 juegos',                          tier: 'legendario',requirement_type: 'ratings_count',   is_secret: false, requirement_value: 1000 },
  // reviews_count
  { code: 'first_review',  title: 'Primera reseña',                      description: 'Escribe tu primera reseña',                   tier: 'bronce',    requirement_type: 'reviews_count',   is_secret: false, requirement_value: 1    },
  { code: 'review_10',     title: 'Escritor casual',                     description: 'Escribe 10 reseñas',                          tier: 'bronce',    requirement_type: 'reviews_count',   is_secret: false, requirement_value: 10   },
  { code: 'review_50',     title: 'Escritor frecuente',                  description: 'Escribe 50 reseñas',                          tier: 'plata',     requirement_type: 'reviews_count',   is_secret: false, requirement_value: 50   },
  { code: 'review_100',    title: 'Escritor prolífico',                  description: 'Escribe 100 reseñas',                         tier: 'oro',       requirement_type: 'reviews_count',   is_secret: false, requirement_value: 100  },
  { code: 'review_200',    title: 'Escritor de culto',                   description: 'Escribe 200 reseñas',                         tier: 'diamante',  requirement_type: 'reviews_count',   is_secret: false, requirement_value: 200  },
  // followers_count
  { code: 'first_follower', title: 'No estás solo',                      description: 'Consigue tu primer seguidor',                 tier: 'bronce',    requirement_type: 'followers_count', is_secret: false, requirement_value: 1    },
  { code: 'followers_10',  title: 'Tu propio equipo gamer',              description: 'Consigue 10 seguidores',                      tier: 'plata',     requirement_type: 'followers_count', is_secret: false, requirement_value: 10   },
  { code: 'followers_50',  title: 'Lo mismo es hora de abrir directo...', description: 'Consigue 50 seguidores',                     tier: 'oro',       requirement_type: 'followers_count', is_secret: true,  requirement_value: 50   },
  { code: 'followers_100', title: 'Influencer gamer',                    description: 'Consigue 100 seguidores',                     tier: 'platino',   requirement_type: 'followers_count', is_secret: true,  requirement_value: 100  },
  // lists_count
  { code: 'first_list',    title: 'Coleccionista',                       description: 'Crea tu primera lista',                       tier: 'bronce',    requirement_type: 'lists_count',     is_secret: false, requirement_value: 1    },
  { code: 'lists_5',       title: '¡Listado!',                           description: 'Crea 5 listas',                               tier: 'plata',     requirement_type: 'lists_count',     is_secret: false, requirement_value: 5    },
  { code: 'lists_10',      title: '¿Tienes TOC?',                        description: 'Crea 10 listas',                              tier: 'oro',       requirement_type: 'lists_count',     is_secret: false, requirement_value: 10   },
  // received_likes
  { code: 'first_like',    title: 'Le gustas',                           description: 'Recibe tu primer me gusta en una reseña',     tier: 'bronce',    requirement_type: 'received_likes',  is_secret: false, requirement_value: 1    },
  { code: 'likes_50',      title: 'Tu opinión importa',                  description: 'Recibe 50 me gustas en tus reseñas',          tier: 'plata',     requirement_type: 'received_likes',  is_secret: false, requirement_value: 50   },
  { code: 'likes_200',     title: 'La voz del pueblo',                   description: 'Recibe 200 me gustas en tus reseñas',         tier: 'oro',       requirement_type: 'received_likes',  is_secret: false, requirement_value: 200  },
  // backlog_count
  { code: 'backlog_10',    title: 'Cazador de juegos',                   description: 'Añade 10 juegos al backlog',                  tier: 'bronce',    requirement_type: 'backlog_count',   is_secret: false, requirement_value: 10   },
  { code: 'backlog_50',    title: 'Coleccionista obsesivo',              description: 'Añade 50 juegos al backlog',                  tier: 'plata',     requirement_type: 'backlog_count',   is_secret: false, requirement_value: 50   },
];

/** One count query per requirement type (`$1` = the user id). */
export const COUNT_QUERIES = {
  ratings_count:   'SELECT COUNT(*)::int AS cnt FROM ratings WHERE user_id = $1',
  reviews_count:   'SELECT COUNT(*)::int AS cnt FROM reviews WHERE user_id = $1',
  followers_count: 'SELECT COUNT(*)::int AS cnt FROM follows WHERE followed_id = $1',
  lists_count:     'SELECT COUNT(*)::int AS cnt FROM lists WHERE user_id = $1',
  received_likes:  `SELECT COUNT(*)::int AS cnt FROM review_likes rl
                    JOIN reviews r ON r.id = rl.review_id WHERE r.user_id = $1`,
  backlog_count:   'SELECT COUNT(*)::int AS cnt FROM backlog WHERE user_id = $1',
};

export const SEED_SQL = `INSERT INTO achievements (code, title, description, tier, requirement_type, requirement_value, is_secret)
  VALUES ($1, $2, $3, $4, $5, $6, $7)
  ON CONFLICT (code) DO NOTHING`;

export const UNLOCKED_CODES_SQL = `SELECT a.code FROM user_achievements ua
  JOIN achievements a ON a.id = ua.achievement_id
  WHERE ua.user_id = $1`;

export const CATALOGUE_ROWS_SQL = 'SELECT id, code, title, tier FROM achievements WHERE code = ANY($1)';

// user_achievements has NO id column (primary key = user_id + achievement_id, db/schema.sql): RETURNING a column
// that doesn't exist fails every insert. That's what broke every unlock from 2026-11-23 (`RETURNING id`, swallowed
// by a catch that assumed a conflict). The row comes back only when this request inserted it.
export const UNLOCK_SQL = `INSERT INTO user_achievements (user_id, achievement_id)
  VALUES ($1, $2) ON CONFLICT (user_id, achievement_id) DO NOTHING
  RETURNING achievement_id`;

export const NOTIFY_SQL = `INSERT INTO notifications (user_id, from_user_id, type, entity_id, entity_name)
  VALUES ($1, NULL, 'achievement', $2, $3)
  RETURNING id`;

// The "Logros desbloqueados" preference (achievements): off → the achievement unlocks (and toasts in the response),
// without an in-app notification (or push).
export const PREFERENCES_SQL = 'SELECT preferences FROM user_notification_preferences WHERE user_id = $1';

/** Pure: the catalogue entries `counts` earn that aren't in `unlockedCodes` (a Set of codes). */
export function achievementsToUnlock(counts, unlockedCodes, catalogue = ACHIEVEMENTS) {
  return catalogue.filter(
    (a) => !unlockedCodes.has(a.code) && (counts[a.requirement_type] ?? 0) >= a.requirement_value
  );
}

const errorText = (err) => err?.message ?? String(err);

// The catalogue is data, not schema: it's inserted the first time it's missing (new codes are added on the next
// unlock check after a deploy). Checked once per server instance.
let seeded = false;

/** Test hook: forget the "already seeded" flag. */
export function resetSeedFlag() {
  seeded = false;
}

async function seedAchievements(db) {
  if (seeded) return;
  const { rows } = await db.query('SELECT COUNT(*)::int AS cnt FROM achievements');
  if (rows[0].cnt < ACHIEVEMENTS.length) {
    for (const a of ACHIEVEMENTS) {
      await db.query(SEED_SQL, [a.code, a.title, a.description, a.tier, a.requirement_type, a.requirement_value, a.is_secret]);
    }
  }
  seeded = true;
}

/**
 * Unlocks every achievement `userId` has earned and doesn't have yet; for each one actually inserted here, adds an
 * "achievement" notification (unless the user turned the `achievements` preference off) and calls
 * `onNotified(notificationId)` (the push, when it was unlocked by someone else's action).
 * → the new ones as `[{key, title, tier}]` (the clients' "¡Logro desbloqueado!").
 *
 * Never throws: the action that triggered it (rating, review, list, follow…) must succeed anyway. Every failure is
 * logged (`log`, console.error by default → the server logs) instead of being swallowed: a failed insert is skipped
 * and the others still unlock; a failed notification still returns the achievement.
 */
export async function unlockAchievements(db, userId, { log = console.error, onNotified = null } = {}) {
  try {
    await seedAchievements(db);

    const types = Object.keys(COUNT_QUERIES);
    const results = await Promise.all(types.map((t) => db.query(COUNT_QUERIES[t], [userId])));
    const counts = Object.fromEntries(types.map((t, i) => [t, results[i].rows[0]?.cnt ?? 0]));

    const unlockedRes = await db.query(UNLOCKED_CODES_SQL, [userId]);
    const toUnlock = achievementsToUnlock(counts, new Set(unlockedRes.rows.map((r) => r.code)));
    if (toUnlock.length === 0) return [];

    const achRows = await db.query(CATALOGUE_ROWS_SQL, [toUnlock.map((a) => a.code)]);

    let notify = true;
    try {
      const prefs = await db.query(PREFERENCES_SQL, [userId]);
      notify = allowsNotification(prefs.rows[0]?.preferences ?? null, 'achievement');
    } catch (err) {
      log(`[achievements] could not read the preferences of user ${userId}:`, errorText(err));
    }

    const unlocked = [];
    for (const ach of achRows.rows) {
      let inserted;
      try {
        inserted = await db.query(UNLOCK_SQL, [userId, ach.id]);
      } catch (err) {
        log(`[achievements] could not unlock ${ach.code} for user ${userId}:`, errorText(err));
        continue;
      }
      // A concurrent action already unlocked it: no second notification or toast.
      if (inserted.rowCount === 0) continue;
      if (notify) {
        try {
          const notified = await db.query(NOTIFY_SQL, [userId, ach.id, ach.title]);
          const notificationId = notified.rows?.[0]?.id;
          if (onNotified && notificationId != null) onNotified(notificationId);
        } catch (err) {
          log(`[achievements] ${ach.code} unlocked for user ${userId}, notification failed:`, errorText(err));
        }
      }
      unlocked.push({ key: ach.code, title: ach.title, tier: ach.tier });
    }
    return unlocked;
  } catch (err) {
    log(`[achievements] check failed for user ${userId}:`, errorText(err));
    return [];
  }
}
