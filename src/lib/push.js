import { after } from 'next/server';
import pool from './db';
import { queryIGDBCached } from './cache';
import {
  buildExpoMessages,
  buildPushContent,
  chunk,
  EXPO_RECEIPTS_URL,
  EXPO_SEND_URL,
  isPushType,
  pushThrottles,
  readReceipts,
  readTickets,
  RECEIPTS_CHUNK,
  SEND_CHUNK,
  shouldRetry,
} from './push-content.js';

/*
 * Push notifications for the Android app, through the Expo Push Service (which delivers through FCM v1 with the
 * project's service account key, uploaded to EAS). Only the phone app gets them: the website has no browser push.
 *
 * Every in-app notification row can become a push (src/lib/notifications.js and the achievement unlock call
 * schedulePush with its id): the user's preferences already decided whether the row exists, so they control both.
 * The push is sent after the response (`after()`), never delays or fails the action, and every failure is logged.
 *
 * Env: EXPO_ACCESS_TOKEN (server only, never EXPO_PUBLIC_): with Expo's "enhanced security for push notifications"
 * on, Expo only accepts sends that carry it. Without it the request goes out unauthenticated (fine until that
 * setting is enabled).
 */

const RETRY_DELAYS_MS = [1_000, 3_000];
const REQUEST_TIMEOUT_MS = 10_000;
// Receipts are ready ~15 minutes after sending (Expo keeps them for 24 hours).
const RECEIPT_DELAY = '15 minutes';
// Tokens of devices that haven't opened the app (signed in) for this long are dropped.
const STALE_TOKEN_AGE = '60 days';
// Receipt checks + stale-token cleanup run after a send, at most this often per server instance.
const MAINTENANCE_EVERY_MS = 5 * 60_000;

const log = (...args) => console.error('[push]', ...args);
const errorText = (err) => err?.message ?? String(err);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends the push for notification `notificationId` after the response. Safe to call anywhere (also inside another
 * `after()` callback); never throws.
 */
export function schedulePush(notificationId) {
  if (notificationId == null) return;
  try {
    after(() => sendPushForNotification(notificationId));
  } catch {
    // Outside a request (scripts): run it now, unawaited.
    sendPushForNotification(notificationId).catch(() => {});
  }
}

async function postToExpo(url, payload) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;

  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw err;
    }
    if (res.ok) return res.json();
    if (shouldRetry(res.status) && attempt < RETRY_DELAYS_MS.length) {
      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 10_000) : RETRY_DELAYS_MS[attempt]);
      continue;
    }
    const text = await res.text().catch(() => '');
    throw new Error(`Expo answered ${res.status}: ${text.slice(0, 300)}`);
  }
}

/** Fixed-window counter in the shared `rate_limits` table (its cleanup removes old rows) → whether there's room. */
async function claimSlot({ key, limit, windowMs }) {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const { rows } = await pool.query(
    `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, $2, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
     RETURNING count`,
    [key, windowStart]
  );
  return rows[0].count <= limit;
}

async function gameName(gameId) {
  if (gameId == null) return null;
  try {
    const games = await queryIGDBCached('games', `fields id,name; where id = ${Number(gameId)}; limit 1;`);
    return games?.[0]?.name ?? null;
  } catch {
    return null; // the text goes without the game's name
  }
}

async function deleteTokens(tokens) {
  if (tokens.length === 0) return;
  await pool.query('DELETE FROM push_tokens WHERE token = ANY($1::text[])', [tokens]);
}

/** Loads the notification, applies the throttles, sends it to every device of its recipient. Never throws. */
export async function sendPushForNotification(notificationId) {
  try {
    const { rows } = await pool.query(
      `SELECT n.id, n.user_id, n.from_user_id, n.type, n.entity_id, n.entity_name,
              r.username AS recipient_username, r.is_suspended AS recipient_suspended,
              s.username AS from_username, s.nombre AS from_nombre,
              rv.id AS review_id
       FROM notifications n
       JOIN users r ON r.id = n.user_id
       LEFT JOIN users s ON s.id = n.from_user_id
       LEFT JOIN reviews rv ON n.type IN ('like', 'comment') AND rv.user_id = n.user_id AND rv.igdb_game_id = n.entity_id
       WHERE n.id = $1`,
      [notificationId]
    );
    const n = rows[0];
    // Gone already (e.g. unliked right away), not a pushed type, or a suspended recipient.
    if (!n || !isPushType(n.type) || n.recipient_suspended) return;

    const tokenRes = await pool.query(
      'SELECT token FROM push_tokens WHERE user_id = $1 ORDER BY last_seen_at DESC LIMIT 10',
      [n.user_id]
    );
    const tokens = tokenRes.rows.map((r) => r.token);
    if (tokens.length === 0) return;

    for (const throttle of pushThrottles(n)) {
      if (!(await claimSlot(throttle))) return;
    }

    let othersLiked = 0;
    if (n.type === 'like' && n.from_user_id != null) {
      const others = await pool.query(
        `SELECT COUNT(DISTINCT from_user_id)::int AS cnt FROM notifications
         WHERE user_id = $1 AND type = 'like' AND entity_id = $2 AND from_user_id <> $3
           AND created_at > NOW() - INTERVAL '30 minutes'`,
        [n.user_id, n.entity_id, n.from_user_id]
      );
      othersLiked = others.rows[0]?.cnt ?? 0;
    }

    const isGameNotice = n.type === 'like' || n.type === 'comment';
    const content = buildPushContent({
      n,
      from: n.from_username ? { username: n.from_username, nombre: n.from_nombre } : null,
      recipientUsername: n.recipient_username,
      reviewId: n.review_id ?? null,
      gameName: isGameNotice ? (n.entity_name || (await gameName(n.entity_id))) : null,
      othersLiked,
    });
    if (!content) return;

    const messages = buildExpoMessages(tokens, content, { notificationId: n.id, userId: n.user_id, type: n.type });
    for (const batch of chunk(messages, SEND_CHUNK)) {
      const response = await postToExpo(EXPO_SEND_URL, batch);
      if (Array.isArray(response?.errors) && response.errors.length > 0) {
        log('send rejected:', JSON.stringify(response.errors).slice(0, 300));
      }
      const { tickets, deadTokens, errors } = readTickets(batch, response?.data);
      if (tickets.length > 0) {
        await pool.query(
          `INSERT INTO push_tickets (ticket_id, token)
           SELECT * FROM unnest($1::text[], $2::text[])
           ON CONFLICT (ticket_id) DO NOTHING`,
          [tickets.map((t) => t.ticketId), tickets.map((t) => t.token)]
        );
      }
      await deleteTokens(deadTokens);
      for (const error of errors) log(`notification ${n.id}:`, error);
    }
  } catch (err) {
    log(`notification ${notificationId} not pushed:`, errorText(err));
  }

  await runMaintenance();
}

let lastMaintenance = 0;

/**
 * Checks the receipts of tickets sent ≥ 15 minutes ago (each ticket is claimed by deleting it, so two instances
 * never check the same one; tickets past Expo's 24 h go the same way) and drops tokens unseen for 60 days.
 * Best effort, never throws.
 */
async function runMaintenance() {
  const now = Date.now();
  if (now - lastMaintenance < MAINTENANCE_EVERY_MS) return;
  lastMaintenance = now;
  try {
    const { rows } = await pool.query(
      `DELETE FROM push_tickets
       WHERE ticket_id IN (
         SELECT ticket_id FROM push_tickets
         WHERE created_at < NOW() - INTERVAL '${RECEIPT_DELAY}'
         ORDER BY created_at
         LIMIT ${RECEIPTS_CHUNK}
         FOR UPDATE SKIP LOCKED
       )
       RETURNING ticket_id, token`
    );
    if (rows.length > 0) {
      const tickets = rows.map((r) => ({ ticketId: r.ticket_id, token: r.token }));
      const response = await postToExpo(EXPO_RECEIPTS_URL, { ids: tickets.map((t) => t.ticketId) });
      const { deadTokens, errors } = readReceipts(tickets, response?.data);
      await deleteTokens(deadTokens);
      for (const error of errors.slice(0, 10)) log('receipt:', error);
    }
    await pool.query(`DELETE FROM push_tokens WHERE last_seen_at < NOW() - INTERVAL '${STALE_TOKEN_AGE}'`);
  } catch (err) {
    log('maintenance failed:', errorText(err));
  }
}
