import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  actorWithOthers,
  buildExpoMessages,
  buildPushContent,
  CHANNELS,
  chunk,
  isExpoPushToken,
  isPushType,
  MAX_BODY_LENGTH,
  pushThrottles,
  readReceipts,
  readTickets,
  shouldRetry,
} from '../push-content.js';

const ana = { username: 'ana_gamer', nombre: 'Ana' };

test('isExpoPushToken: only Expo push tokens', () => {
  assert.ok(isExpoPushToken('ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]'));
  assert.ok(isExpoPushToken('ExpoPushToken[abc-DEF_123]'));
  assert.ok(!isExpoPushToken('ExponentPushToken[]'));
  assert.ok(!isExpoPushToken('fcm-device-token'));
  assert.ok(!isExpoPushToken('ExponentPushToken[a b]'));
  assert.ok(!isExpoPushToken(`ExponentPushToken[${'a'.repeat(300)}]`));
  assert.ok(!isExpoPushToken(null));
});

test('which types are pushed: social, achievements and moderation notices — never "suspended"', () => {
  for (const t of ['follow', 'like', 'comment', 'list_follow', 'achievement', 'warning', 'content_deleted', 'report_reviewed']) {
    assert.ok(isPushType(t), t);
  }
  assert.ok(!isPushType('suspended'));
  assert.ok(!isPushType('unknown'));
  assert.equal(buildPushContent({ n: { type: 'suspended', entity_name: 'x' } }), null);
});

test('texts, destinations and channels mirror the in-app notifications', () => {
  assert.deepEqual(buildPushContent({ n: { type: 'follow' }, from: ana }), {
    title: 'Nuevo seguidor',
    body: 'Ana ha empezado a seguirte',
    url: '/user/ana_gamer',
    channelId: CHANNELS.social,
  });

  const like = buildPushContent({ n: { type: 'like', entity_id: 1942 }, from: ana, reviewId: 77, gameName: 'The Witcher 3' });
  assert.equal(like.body, 'Ana le ha dado me gusta a tu reseña de The Witcher 3');
  assert.equal(like.url, '/review/77');

  // Review deleted / unknown → the game; no game name → no "de …".
  const comment = buildPushContent({ n: { type: 'comment', entity_id: 1942 }, from: ana });
  assert.equal(comment.body, 'Ana ha comentado en tu reseña');
  assert.equal(comment.url, '/game/1942');

  const list = buildPushContent({ n: { type: 'list_follow', entity_id: 5, entity_name: 'RPGs' }, from: ana });
  assert.equal(list.body, 'Ana ha seguido tu lista "RPGs"');
  assert.equal(list.url, '/lists/5');

  const achievement = buildPushContent({ n: { type: 'achievement', entity_name: 'Le gustas' }, recipientUsername: 'dani' });
  assert.deepEqual(achievement, {
    title: '¡Logro desbloqueado!',
    body: 'Le gustas',
    url: '/user/dani?tab=logros',
    channelId: CHANNELS.logros,
  });

  const warning = buildPushContent({ n: { type: 'warning', entity_name: 'Has recibido un aviso.' } });
  assert.equal(warning.title, 'Aviso de moderación');
  assert.equal(warning.url, '/notifications');
  assert.equal(warning.channelId, CHANNELS.cuenta);
});

test('sender without a first name → @username; no sender on a follow → no push', () => {
  const like = buildPushContent({ n: { type: 'like', entity_id: 1 }, from: { username: 'x', nombre: '  ' } });
  assert.match(like.body, /^@x le ha dado/);
  assert.equal(buildPushContent({ n: { type: 'follow' }, from: null }), null);
});

test('grouped likes: "y N personas más"', () => {
  assert.equal(actorWithOthers(ana, 0), 'Ana');
  assert.equal(actorWithOthers(ana, 1), 'Ana y 1 persona más');
  assert.equal(actorWithOthers(ana, 3), 'Ana y 3 personas más');
  const like = buildPushContent({ n: { type: 'like', entity_id: 1 }, from: ana, gameName: 'Hades', othersLiked: 2 });
  assert.equal(like.body, 'Ana y 2 personas más le han dado me gusta a tu reseña de Hades');
});

test('long moderation texts are cut', () => {
  const long = 'a'.repeat(400);
  const push = buildPushContent({ n: { type: 'content_deleted', entity_name: long } });
  assert.equal(push.body.length, MAX_BODY_LENGTH);
  assert.ok(push.body.endsWith('…'));
});

test('throttles: likes 1/15 min per review, comments 1/5 min, toggles 1/h per sender, 20/h per user; moderation none', () => {
  const like = pushThrottles({ type: 'like', user_id: 3, from_user_id: 9, entity_id: 1942 });
  assert.deepEqual(like.map((t) => [t.key, t.limit, t.windowMs]), [
    ['push:like:3:1942', 1, 15 * 60_000],
    ['push:toggle:like:3:9:1942', 1, 60 * 60_000],
    ['push:user:3', 20, 60 * 60_000],
  ]);
  const comment = pushThrottles({ type: 'comment', user_id: 3, from_user_id: 9, entity_id: 1942 });
  assert.deepEqual(comment.map((t) => t.key), ['push:comment:3:1942', 'push:user:3']);
  const follow = pushThrottles({ type: 'follow', user_id: 3, from_user_id: 9, entity_id: null });
  assert.deepEqual(follow.map((t) => t.key), ['push:toggle:follow:3:9:', 'push:user:3']);
  assert.deepEqual(pushThrottles({ type: 'achievement', user_id: 3 }).map((t) => t.key), ['push:user:3']);
  assert.deepEqual(pushThrottles({ type: 'warning', user_id: 3 }), []);
});

test('one Expo message per device, with the data the app needs to open it', () => {
  const content = { title: 'T', body: 'B', url: '/review/1', channelId: 'social' };
  const messages = buildExpoMessages(['ExponentPushToken[a]', 'ExponentPushToken[b]'], content, {
    notificationId: 10, userId: 3, type: 'like',
  });
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0], {
    to: 'ExponentPushToken[a]',
    title: 'T',
    body: 'B',
    data: { url: '/review/1', notificationId: 10, userId: 3, type: 'like' },
    channelId: 'social',
    priority: 'high',
    sound: 'default',
    ttl: 259200,
  });
});

test('chunk and retry rules', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.ok(shouldRetry(429));
  assert.ok(shouldRetry(503));
  assert.ok(!shouldRetry(400));
  assert.ok(!shouldRetry(401));
});

test('tickets: ok → checked later; DeviceNotRegistered → token deleted now; other errors logged', () => {
  const messages = [{ to: 'A' }, { to: 'B' }, { to: 'C' }];
  const result = readTickets(messages, [
    { status: 'ok', id: 't1' },
    { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } },
    { status: 'error', message: 'too big', details: { error: 'MessageTooBig' } },
  ]);
  assert.deepEqual(result.tickets, [{ ticketId: 't1', token: 'A' }]);
  assert.deepEqual(result.deadTokens, ['B']);
  assert.deepEqual(result.errors, ['MessageTooBig: too big']);
  assert.deepEqual(readTickets(messages, undefined), { tickets: [], deadTokens: [], errors: [] });
});

test('receipts: only DeviceNotRegistered drops the token (credential errors are ours)', () => {
  const tickets = [
    { ticketId: 't1', token: 'A' },
    { ticketId: 't2', token: 'B' },
    { ticketId: 't3', token: 'C' },
    { ticketId: 't4', token: 'D' },
  ];
  const result = readReceipts(tickets, {
    t1: { status: 'ok' },
    t2: { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
    t3: { status: 'error', message: 'bad key', details: { error: 'InvalidCredentials' } },
    // t4: no receipt yet / expired → nothing
  });
  assert.deepEqual(result.deadTokens, ['B']);
  assert.deepEqual(result.errors, ['InvalidCredentials: bad key']);
});
