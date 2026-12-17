// Push notifications for the Android app (Expo Push Service → FCM v1): what each notification says, where it opens,
// its Android channel, its throttling, and how Expo's tickets/receipts are read. No imports, so it runs under
// `node --test` (src/lib/__tests__/push-content.test.mjs). The sending itself (database + HTTP) is src/lib/push.js.
//
// The texts mirror the in-app notifications (app src/lib/notifications.ts, web Navbar dropdown). The app's channels
// (app src/lib/push.ts) must have these ids: a message for a channel the device doesn't have is not displayed.

export const EXPO_SEND_URL = 'https://exp.host/--/api/v2/push/send';
export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

/** Expo's limits: 100 messages per send request, 1000 ids per receipts request. */
export const SEND_CHUNK = 100;
export const RECEIPTS_CHUNK = 1000;

/** Devices kept per user (the most recently seen); older ones are dropped on register. */
export const MAX_TOKENS_PER_USER = 10;

/** A message older than this is dropped by FCM instead of arriving late (3 days). */
export const PUSH_TTL_SECONDS = 3 * 24 * 60 * 60;

/** Android shows ~2 lines collapsed; longer bodies (moderation messages) are cut here. */
export const MAX_BODY_LENGTH = 180;

/** Android notification channels (created by the app; Spanish names live there). */
export const CHANNELS = Object.freeze({ social: 'social', logros: 'logros', cuenta: 'cuenta' });

const MODERATION_TITLES = {
  warning: 'Aviso de moderación',
  content_deleted: 'Contenido eliminado',
  report_reviewed: 'Reporte revisado',
};

const SOCIAL_TYPES = new Set(['follow', 'like', 'comment', 'list_follow']);
const TOGGLE_TYPES = new Set(['follow', 'like', 'list_follow']);

/** Whether a notification type is ever pushed. `suspended` never is: the account is signed out anyway. */
export function isPushType(type) {
  return SOCIAL_TYPES.has(type) || type === 'achievement' || Object.hasOwn(MODERATION_TITLES, type);
}

/** `ExponentPushToken[…]` / `ExpoPushToken[…]`, as returned by expo-notifications' getExpoPushTokenAsync. */
export function isExpoPushToken(token) {
  return typeof token === 'string' && token.length <= 200 && /^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/.test(token);
}

function truncate(text, max = MAX_BODY_LENGTH) {
  const s = String(text ?? '').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** Who did it: their first name (like the in-app row), else @username, else "Alguien". */
export function actorName(from) {
  const nombre = typeof from?.nombre === 'string' ? from.nombre.trim() : '';
  if (nombre) return nombre;
  return from?.username ? `@${from.username}` : 'Alguien';
}

/** "Ana", "Ana y 1 persona más", "Ana y 3 personas más". */
export function actorWithOthers(from, others = 0) {
  const name = actorName(from);
  if (!(others > 0)) return name;
  return `${name} y ${others} ${others === 1 ? 'persona más' : 'personas más'}`;
}

/**
 * The push for one notification row → `{title, body, url, channelId}`, or null when it isn't pushed.
 *
 * `n`: `{type, entity_id, entity_name}`; `from`: the sender `{username, nombre}` (null for system types);
 * `recipientUsername` (achievements open your Logros tab); `reviewId` (like/comment: the recipient's review of
 * that game, or null → the game); `gameName` (like/comment: entity_name is null for them, the caller looks it up);
 * `othersLiked`: other people who liked the same review in the last minutes (the grouped text).
 *
 * `url` is an app path, handled by the app like an in-app link (it opens in the current tab, or in Inicio on a cold
 * start).
 */
export function buildPushContent({ n, from = null, recipientUsername = null, reviewId = null, gameName = null, othersLiked = 0 }) {
  if (!n || !isPushType(n.type)) return null;
  const of = gameName ? ` de ${gameName}` : '';
  const reviewUrl = reviewId != null ? `/review/${reviewId}` : n.entity_id != null ? `/game/${n.entity_id}` : '/notifications';

  switch (n.type) {
    case 'follow':
      if (!from?.username) return null;
      return {
        title: 'Nuevo seguidor',
        body: `${actorName(from)} ha empezado a seguirte`,
        url: `/user/${from.username}`,
        channelId: CHANNELS.social,
      };
    case 'like':
      return {
        title: 'Me gusta en tu reseña',
        body: othersLiked > 0
          ? `${actorWithOthers(from, othersLiked)} le han dado me gusta a tu reseña${of}`
          : `${actorName(from)} le ha dado me gusta a tu reseña${of}`,
        url: reviewUrl,
        channelId: CHANNELS.social,
      };
    case 'comment':
      return {
        title: 'Nuevo comentario',
        body: `${actorName(from)} ha comentado en tu reseña${of}`,
        url: reviewUrl,
        channelId: CHANNELS.social,
      };
    case 'list_follow':
      if (n.entity_id == null) return null;
      return {
        title: 'Nuevo seguidor de tu lista',
        body: truncate(`${actorName(from)} ha seguido tu lista${n.entity_name ? ` "${n.entity_name}"` : ''}`),
        url: `/lists/${n.entity_id}`,
        channelId: CHANNELS.social,
      };
    case 'achievement':
      return {
        title: '¡Logro desbloqueado!',
        body: truncate(n.entity_name || 'Has desbloqueado un logro nuevo'),
        url: recipientUsername ? `/user/${recipientUsername}?tab=logros` : '/notifications',
        channelId: CHANNELS.logros,
      };
    default:
      // Moderation notices (warning / content_deleted / report_reviewed): the text is the notification's.
      return {
        title: MODERATION_TITLES[n.type],
        body: truncate(n.entity_name || 'Tienes una notificación nueva'),
        url: '/notifications',
        channelId: CHANNELS.cuenta,
      };
  }
}

/**
 * Anti-spam limits a push must pass, as fixed windows `{key, limit, windowMs}` (all must have room):
 * likes → one push per review every 15 min (later ones are grouped: "y N personas más"); comments → one per review
 * every 5 min; a toggle (like, follow, list follow) undone and redone → one push per sender and target per hour;
 * every social/achievement push → at most 20 per user per hour. Moderation notices: none.
 * The in-app notification is always created; only the push is skipped.
 */
export function pushThrottles(n) {
  if (!n || !isPushType(n.type) || Object.hasOwn(MODERATION_TITLES, n.type)) return [];
  const limits = [];
  if (n.type === 'like') limits.push({ key: `push:like:${n.user_id}:${n.entity_id}`, limit: 1, windowMs: 15 * 60_000 });
  if (n.type === 'comment') limits.push({ key: `push:comment:${n.user_id}:${n.entity_id}`, limit: 1, windowMs: 5 * 60_000 });
  if (TOGGLE_TYPES.has(n.type)) {
    limits.push({
      key: `push:toggle:${n.type}:${n.user_id}:${n.from_user_id}:${n.entity_id ?? ''}`,
      limit: 1,
      windowMs: 60 * 60_000,
    });
  }
  limits.push({ key: `push:user:${n.user_id}`, limit: 20, windowMs: 60 * 60_000 });
  return limits;
}

/** One Expo message per device. `data` lets the app open `url` and ignore a push meant for another account. */
export function buildExpoMessages(tokens, content, { notificationId, userId, type }) {
  return tokens.map((to) => ({
    to,
    title: content.title,
    body: content.body,
    data: { url: content.url, notificationId, userId, type },
    channelId: content.channelId,
    priority: 'high',
    sound: 'default',
    ttl: PUSH_TTL_SECONDS,
  }));
}

export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Retry the whole request on 429 and 5xx (never on 4xx: the request itself is wrong). */
export function shouldRetry(status) {
  return status === 429 || status >= 500;
}

const errorCode = (item) => item?.details?.error ?? null;

/**
 * Send response (`data`: one ticket per message, same order) → tickets to check later (`{ticketId, token}`), tokens
 * to delete right away (DeviceNotRegistered) and other errors to log.
 */
export function readTickets(messages, data) {
  const tickets = [];
  const deadTokens = [];
  const errors = [];
  if (!Array.isArray(data)) return { tickets, deadTokens, errors };
  data.forEach((ticket, i) => {
    const token = messages[i]?.to;
    if (!token || !ticket) return;
    if (ticket.status === 'ok' && ticket.id) tickets.push({ ticketId: ticket.id, token });
    else if (ticket.status === 'error') {
      if (errorCode(ticket) === 'DeviceNotRegistered') deadTokens.push(token);
      else errors.push(`${errorCode(ticket) ?? 'error'}: ${ticket.message ?? ''}`.trim());
    }
  });
  return { tickets, deadTokens, errors };
}

/**
 * Receipts response (`data`: `{[ticketId]: {status, details}}`) for the checked tickets → tokens to delete
 * (DeviceNotRegistered) and other errors to log (MessageTooBig, MessageRateExceeded, InvalidCredentials…: those
 * are our problem, not the device's, so its token stays).
 */
export function readReceipts(tickets, data) {
  const deadTokens = new Set();
  const errors = [];
  if (!data || typeof data !== 'object') return { deadTokens: [], errors };
  for (const { ticketId, token } of tickets) {
    const receipt = data[ticketId];
    if (!receipt || receipt.status !== 'error') continue;
    if (errorCode(receipt) === 'DeviceNotRegistered') deadTokens.add(token);
    else errors.push(`${errorCode(receipt) ?? 'error'}: ${receipt.message ?? ''}`.trim());
  }
  return { deadTokens: [...deadTokens], errors };
}
