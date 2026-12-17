import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ACHIEVEMENTS,
  achievementsToUnlock,
  COUNT_QUERIES,
  NOTIFY_SQL,
  PREFERENCES_SQL,
  resetSeedFlag,
  UNLOCK_SQL,
  UNLOCKED_CODES_SQL,
  unlockAchievements,
} from '../achievement-unlock.js';

// ── The real columns (db/schema.sql = production's, reconciled 2026-12-02) ─────────────────────────────

const SCHEMA = readFileSync(new URL('../../../db/schema.sql', import.meta.url), 'utf8');

/** Column names of `CREATE TABLE IF NOT EXISTS <table> (…);` in db/schema.sql. */
function schemaColumns(table) {
  const match = SCHEMA.match(new RegExp(`CREATE TABLE IF NOT EXISTS ${table} \\(([\\s\\S]*?)\\n\\);`));
  assert.ok(match, `${table} is in db/schema.sql`);
  return new Set(
    match[1]
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !/^(--|PRIMARY|UNIQUE|CONSTRAINT|FOREIGN|CHECK)/i.test(line))
      .map((line) => line.split(/\s+/)[0])
  );
}

/** `INSERT INTO t (a, b) … RETURNING c, d` → {table, columns: [a, b], returning: [c, d]}. */
function parseInsert(sql) {
  const m = sql.match(/INSERT INTO (\w+) \(([^)]*)\)[\s\S]*?(?:RETURNING ([\w, ]+))?\s*$/);
  return {
    table: m[1],
    columns: m[2].split(',').map((c) => c.trim()),
    returning: m[3] ? m[3].split(',').map((c) => c.trim()) : [],
  };
}

test('the unlock and notification inserts only use columns that exist (the 2026-11-23 bug: RETURNING id)', () => {
  const ua = schemaColumns('user_achievements');
  assert.deepEqual([...ua].sort(), ['achievement_id', 'unlocked_at', 'user_id']); // no id column
  for (const sql of [UNLOCK_SQL, NOTIFY_SQL]) {
    const { table, columns, returning } = parseInsert(sql);
    const real = schemaColumns(table);
    for (const c of [...columns, ...returning]) assert.ok(real.has(c), `${table}.${c} exists in db/schema.sql`);
  }
  // The broken statement would fail this check.
  assert.ok(!ua.has('id'));
});

// ── Pure selection ────────────────────────────────────────────────────────────────────────────────────

const ZERO = Object.fromEntries(Object.keys(COUNT_QUERIES).map((t) => [t, 0]));

test('achievementsToUnlock: every threshold reached and not yet unlocked, for every requirement type', () => {
  const codes = (counts, unlocked = []) =>
    achievementsToUnlock({ ...ZERO, ...counts }, new Set(unlocked)).map((a) => a.code);

  assert.deepEqual(codes({}), []);
  assert.deepEqual(codes({ ratings_count: 22 }, ['first_rating']), ['rating_10']);
  assert.deepEqual(codes({ ratings_count: 9 }, ['first_rating']), []);
  assert.deepEqual(codes({ reviews_count: 15, received_likes: 4 }, ['first_review']), ['review_10', 'first_like']);
  assert.deepEqual(codes({ followers_count: 1 }), ['first_follower']);
  assert.deepEqual(codes({ lists_count: 5 }), ['first_list', 'lists_5']);
  assert.deepEqual(codes({ backlog_count: 10 }), ['backlog_10']);
  // Every type of the catalogue has a count query.
  for (const a of ACHIEVEMENTS) assert.ok(COUNT_QUERIES[a.requirement_type], a.requirement_type);
});

// ── unlockAchievements with a fake database ───────────────────────────────────────────────────────────

const UA_COLUMNS = schemaColumns('user_achievements');
const idOf = (code) => ACHIEVEMENTS.findIndex((a) => a.code === code) + 1;

/**
 * A pg-like fake for one user: answers the count / unlocked / catalogue queries, keeps user_achievements and
 * notifications, and — like Postgres — rejects a RETURNING column user_achievements doesn't have.
 */
function fakeDb({
  counts = {}, unlocked = [], failInsert = [], failNotify = false, failCounts = false, preferences = null, failPrefs = false,
} = {}) {
  const state = { unlocked: new Set(unlocked), notifications: [], unlockInserts: 0 };
  const query = async (sql, params = []) => {
    if (sql.startsWith('SELECT COUNT(*)::int AS cnt FROM achievements')) return { rows: [{ cnt: ACHIEVEMENTS.length }] };
    const type = Object.keys(COUNT_QUERIES).find((t) => COUNT_QUERIES[t] === sql);
    if (type) {
      if (failCounts) throw new Error('connection terminated');
      return { rows: [{ cnt: counts[type] ?? 0 }] };
    }
    if (sql === PREFERENCES_SQL) {
      if (failPrefs) throw new Error('preferences unavailable');
      return { rows: preferences ? [{ preferences }] : [] };
    }
    if (sql === UNLOCKED_CODES_SQL) return { rows: [...state.unlocked].map((code) => ({ code })) };
    if (sql.startsWith('SELECT id, code, title, tier FROM achievements')) {
      return {
        rows: ACHIEVEMENTS.filter((a) => params[0].includes(a.code)).map((a) => ({
          id: idOf(a.code), code: a.code, title: a.title, tier: a.tier,
        })),
      };
    }
    if (sql.startsWith('INSERT INTO user_achievements')) {
      for (const c of parseInsert(sql).returning) {
        if (!UA_COLUMNS.has(c)) throw new Error(`column "${c}" does not exist`);
      }
      state.unlockInserts++;
      const code = ACHIEVEMENTS[params[1] - 1].code;
      if (failInsert.includes(code)) throw new Error('deadlock detected');
      if (state.unlocked.has(code)) return { rowCount: 0, rows: [] };
      state.unlocked.add(code);
      return { rowCount: 1, rows: [{ achievement_id: params[1] }] };
    }
    if (sql.startsWith('INSERT INTO notifications')) {
      if (failNotify) throw new Error('notifications is down');
      state.notifications.push({ userId: params[0], entityId: params[1], title: params[2] });
      return { rowCount: 1, rows: [{ id: 100 + state.notifications.length }] };
    }
    throw new Error(`unexpected query: ${sql}`);
  };
  return { query, state };
}

function logger() {
  const lines = [];
  const log = (...args) => lines.push(args.join(' '));
  return { log, lines };
}

beforeEach(() => resetSeedFlag());

test('unlocks what was earned (the @Cambio5 case): returns them for the toast and notifies each one', async () => {
  const db = fakeDb({
    counts: { ratings_count: 22, reviews_count: 15, received_likes: 4, lists_count: 1, followers_count: 1 },
    unlocked: ['first_rating', 'first_review', 'first_list', 'first_follower'],
  });
  const { log, lines } = logger();
  const result = await unlockAchievements(db, 28, { log });

  assert.deepEqual(result, [
    { key: 'rating_10', title: 'Crítico novato', tier: 'bronce' },
    { key: 'review_10', title: 'Escritor casual', tier: 'bronce' },
    { key: 'first_like', title: 'Le gustas', tier: 'bronce' },
  ]);
  assert.deepEqual(db.state.notifications.map((n) => n.title), ['Crítico novato', 'Escritor casual', 'Le gustas']);
  assert.ok(db.state.unlocked.has('rating_10'));
  assert.deepEqual(lines, []);

  // Nothing new the second time: no insert, no notification.
  assert.deepEqual(await unlockAchievements(db, 28, { log }), []);
  assert.equal(db.state.notifications.length, 3);
});

test('a concurrent unlock (ON CONFLICT → 0 rows) gives no toast and no second notification', async () => {
  const db = fakeDb({ counts: { ratings_count: 1 } });
  const realQuery = db.query;
  // Another request inserts it between our "already unlocked?" read and our insert.
  db.query = async (sql, params) => {
    if (sql.startsWith('INSERT INTO user_achievements')) db.state.unlocked.add('first_rating');
    return realQuery(sql, params);
  };
  assert.deepEqual(await unlockAchievements(db, 1, { log: () => {} }), []);
  assert.equal(db.state.notifications.length, 0);
});

test('a failed insert is logged (not swallowed) and the others still unlock', async () => {
  const db = fakeDb({ counts: { ratings_count: 10 }, failInsert: ['first_rating'] });
  const { log, lines } = logger();
  const result = await unlockAchievements(db, 7, { log });
  assert.deepEqual(result.map((a) => a.key), ['rating_10']);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /\[achievements\] could not unlock first_rating for user 7: deadlock detected/);
});

test('a failed notification is logged; the achievement is still unlocked and returned', async () => {
  const db = fakeDb({ counts: { lists_count: 1 }, failNotify: true });
  const { log, lines } = logger();
  const result = await unlockAchievements(db, 3, { log });
  assert.deepEqual(result.map((a) => a.key), ['first_list']);
  assert.ok(db.state.unlocked.has('first_list'));
  assert.match(lines[0], /first_list unlocked for user 3, notification failed: notifications is down/);
});

test('never throws: a failing check is logged and returns [] (the rating / list / follow still succeeds)', async () => {
  const db = fakeDb({ counts: { ratings_count: 5 }, failCounts: true });
  const { log, lines } = logger();
  assert.deepEqual(await unlockAchievements(db, 9, { log }), []);
  assert.match(lines[0], /\[achievements\] check failed for user 9: connection terminated/);
});

test('notifies through onNotified (the push) with each new notification id', async () => {
  const db = fakeDb({ counts: { followers_count: 10 } });
  const pushed = [];
  const result = await unlockAchievements(db, 4, { log: () => {}, onNotified: (id) => pushed.push(id) });
  assert.deepEqual(result.map((a) => a.key), ['first_follower', 'followers_10']);
  assert.deepEqual(pushed, [101, 102]);
});

test('"Logros desbloqueados" off: unlocks and returns them (toast) without a notification or push', async () => {
  const db = fakeDb({ counts: { ratings_count: 1 }, preferences: { achievements: false, review_likes: true } });
  const pushed = [];
  const { log, lines } = logger();
  const result = await unlockAchievements(db, 5, { log, onNotified: (id) => pushed.push(id) });
  assert.deepEqual(result.map((a) => a.key), ['first_rating']);
  assert.ok(db.state.unlocked.has('first_rating'));
  assert.equal(db.state.notifications.length, 0);
  assert.deepEqual(pushed, []);
  assert.deepEqual(lines, []);
});

test('preferences stored as JSON text, or other keys off, still notify achievements', async () => {
  const db = fakeDb({ counts: { ratings_count: 1 }, preferences: JSON.stringify({ review_likes: false }) });
  await unlockAchievements(db, 6, { log: () => {} });
  assert.equal(db.state.notifications.length, 1);
});

test('unreadable preferences are logged and the notification is still created (default on)', async () => {
  const db = fakeDb({ counts: { lists_count: 1 }, failPrefs: true });
  const { log, lines } = logger();
  await unlockAchievements(db, 8, { log });
  assert.equal(db.state.notifications.length, 1);
  assert.match(lines[0], /could not read the preferences of user 8: preferences unavailable/);
});
