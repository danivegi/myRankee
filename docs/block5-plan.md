# Block 5 — technical cleanup plan

Status: **plan only** (nothing changed, no SQL run). Written 2026-12-02 from read-only code inspection of
both projects, `npx expo install --check` (app), `npm audit` / `eslint` (web) and public lookups (DNS, response
headers). Production schema facts that can't be seen from the code are marked **verify** and come with a
read-only query.

Known facts used below:

- Database: Supabase `aws-1-eu-central-1` (Frankfurt), reached through the **transaction pooler (port 6543)**.
- Vercel functions run in **fra1** (Frankfurt) — `x-vercel-id: cdg1::fra1::…` — so app ↔ DB latency is low.
- `src/lib/db.js` parses `timestamp without time zone` (OID 1114) **as UTC**; `parseDbDate()` does the same on
  strings. The API therefore already emits ISO strings with `Z` for both column types.
- `db/schema.sql` was reconstructed from the code in the performance block: column types of the core tables
  are a best guess. Step 0 replaces guesses with production facts.

---

## Summary — ordered plan

| # | Item | Project | Effort | Risk | Your action |
|---|---|---|---|---|---|
| 0 | Schema inventory (read-only SQL) | DB | 15 min | none | **done 2026-12-02** (tables + full column dump reconciled) |
| 1 | Security updates: `next` 16.4.x + `npm audit fix` (web) | web | 1–2 h | low–medium | review & deploy |
| 2 | Real bugs found: `reset-password` components created during render, raw IGDB calls on profile tabs/notifications | web | 2–3 h | low | — |
| 3 | Shared rate limiter in Postgres | web + DB | 3–4 h | medium | run 1 SQL migration |
| 4 | Mobile: `npx expo install --fix` (16 patch/minor bumps) | app | 1 h + iPhone smoke test | low | test on iPhone |
| 5 | Lint: 56 → ~10 (trivial fixes + the real hook bugs) | web | 3–5 h | low | — |
| 6 | Dead code & duplication (unused deps, fonts ×42, icons ×4, module names) | web | 2–3 h | low | — |
| 7 | Legacy tables (`followers`, `notification_preferences`) and columns (`achievements.icon`, `reviews.likes_count`, `users.updated_at`, `review_comments.updated_at`): rename → drop | DB | 30 min + wait 4 weeks | low | **rename prepared 2026-12-02** (`db/migrations/003-deprecate-legacy.sql`); export + drop not before **2026-12-30** |
| 8 | `TIMESTAMP` → `TIMESTAMPTZ` (30 columns) | DB (+ tiny code cleanup) | 1–2 h | medium | **prepared 2026-12-02**: `db/migrations/004-timestamptz.sql` (run at a quiet moment), then `git apply docs/block5-step8-code-cleanup.patch` |
| 9 | Web console warnings (font/logo preloads), deprecated `priority` | web | 1 h | low | check console after deploy |

Suggested commits (one per line, in this order):

1. `Actualizado Next a 16.4 y dependencias con vulnerabilidades` (web)
2. `Corregidos componentes creados en render en restablecer contraseña y consultas IGDB sin caché en el perfil` (web)
3. `Límite de peticiones compartido en Postgres` (web, after the SQL)
4. `Dependencias de Expo SDK 58 actualizadas` (app)
5. `Limpieza de lint` (web)
6. `Eliminadas dependencias sin uso y fuentes/iconos duplicados` (web)
7. `Esquema: tablas antiguas renombradas` (web: `db/schema.sql` + `db/migrations/00X-…sql`), later `…eliminadas`
8. `Esquema: fechas con zona horaria (TIMESTAMPTZ)` (web: migration file + `schema.sql` + `db.js` cleanup)
9. `Precarga de fuentes y logo ajustada` (web)

---

## 0. Schema inventory (do this first, read-only)

Run in the Supabase SQL editor and paste the results back. Everything below assumes the results match.

```sql
-- 0a. Every table: approximate rows and size
SELECT c.relname AS table_name, c.reltuples::bigint AS approx_rows,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY pg_total_relation_size(c.oid) DESC;

-- 0b. Tables the code does NOT use (the 24 it uses are listed)
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  AND table_name NOT IN (
    'users','email_verifications','password_resets','email_changes','login_attempts','security_logs',
    'registration_attempts','ratings','reviews','review_likes','review_comments','backlog','favorite_games',
    'favorite_games_top','activity','game_translations','follows','user_blocks','user_social_links','lists',
    'list_games','list_followers','notifications','user_notification_preferences','achievements',
    'user_achievements','reports')
ORDER BY 1;

-- 0c. Every timestamp column and its real type + the timezone the DB/session/role use
SELECT table_name, column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND data_type LIKE 'timestamp%'
ORDER BY data_type, table_name, column_name;

SELECT current_setting('TimeZone') AS session_tz,
       (SELECT setting FROM pg_settings WHERE name = 'TimeZone') AS server_tz;
SELECT r.rolname, s.setconfig
FROM pg_db_role_setting s LEFT JOIN pg_roles r ON r.oid = s.setrole
WHERE s.setconfig::text ILIKE '%timezone%';
```

---

## 1. Legacy tables and columns

### Findings (code evidence + production, 2026-12-02)

Production has **29 public tables**: the 27 the code uses + the 2 legacy ones. The other tables in the size
listing (`audit_log_entries`, `buckets`, `objects`, `sessions`, `refresh_tokens`, `mfa_*`, `sso_*`, `saml_*`,
`schema_migrations`, `migrations`, `messages`, `subscription`, `secrets`, `vector_indexes`, a second `users` with 0
rows…) belong to Supabase's own schemas (auth, storage, realtime, vault): leave them alone. Storage holds the
avatars (`buckets` 1 row, `objects` 7); Supabase Auth is unused (its `users` is empty).

| Object | Production | Evidence it's unused |
|---|---|---|
| table `followers` | 0 rows; `follower_id`, `following_id`, `created_at` (timestamp) | No `FROM/JOIN/INTO/UPDATE followers` anywhere in web `src/` or the app (the app has no SQL). Follows live in `follows`; list follows in `list_followers`. Every `followers` hit in the code is a JSON field, a route segment (`/followers`) or a comment. |
| table `notification_preferences` | **6 rows**; `user_id`, `likes_enabled`, `comments_enabled`, `followers_enabled`, `updated_at` | The code reads/writes **`user_notification_preferences`** (JSONB `preferences`, 28 rows) only. The string `notification_preferences` only appears as a JSON **key** in the data export. The 6 rows are an older format: export them before dropping. |
| column `achievements.icon` | `character varying` **NOT NULL, no default** | Never written (the seed inserts code/title/description/tier/requirement_*/is_secret) and never selected; badge images come from `src/lib/achievement-images.js` (web) / `src/lib/achievements.ts` (app). **Latent bug:** the seed only inserts when the table has fewer rows than the code's list (23 = 23 today); adding a 24th achievement makes the insert fail on `icon`, and `checkAndUnlockAchievements` swallows the error, so no achievement would unlock for anyone. |

| column `reviews.likes_count` | integer, default 0 | Never written or read: every `likes_count` the API returns is counted from `review_likes` (game reviews, feed, profile Reseñas, the like toggle). The stored value is stale and would mislead anyone who reads it. |
| column `users.updated_at` | timestamp, default CURRENT_TIMESTAMP | Never written after the insert (no `UPDATE users SET … updated_at`) and never read: it's just the signup time. |
| column `review_comments.updated_at` | timestamp, default CURRENT_TIMESTAMP | Comments can't be edited; never written or read. |

Kept although unused: `user_social_links.created_at` (accurate, set on insert, cheap). Every other production column
is used by the code (whole dump checked, 2026-12-02). No `SELECT *` touches these tables, so dropping the legacy
columns can't change an API response.

### Per-object checks (read-only) — run for each candidate

```sql
-- replace followers with the candidate's name
SELECT to_regclass('public.followers') AS exists;                 -- NULL = already gone
SELECT count(*) FROM public.followers;                             -- exact rows
-- foreign keys from/to it
SELECT conname, conrelid::regclass AS from_table, confrelid::regclass AS to_table
FROM pg_constraint
WHERE contype = 'f' AND (conrelid = 'public.followers'::regclass OR confrelid = 'public.followers'::regclass);
-- views / materialized views depending on it
SELECT DISTINCT v.oid::regclass AS dependent_view
FROM pg_depend d JOIN pg_rewrite r ON r.oid = d.objid JOIN pg_class v ON v.oid = r.ev_class
WHERE d.refobjid = 'public.followers'::regclass AND v.oid <> 'public.followers'::regclass;
-- triggers, RLS policies, functions mentioning it
SELECT tgname FROM pg_trigger WHERE tgrelid = 'public.followers'::regclass AND NOT tgisinternal;
SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'followers';
SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prosrc ILIKE '%followers%';
-- last activity (if it has a timestamp column)
SELECT max(created_at) FROM public.followers;
```

For `achievements.icon`: `SELECT count(*) FILTER (WHERE icon IS NOT NULL) FROM achievements;` (expected 0).

### Two-step removal (with rollback)

**Step A — rename (prepared 2026-12-02): `db/migrations/003-deprecate-legacy.sql`.** It has, in order:
read-only pre-checks (row counts; foreign keys, constraints, indexes, views, triggers, RLS policies and
functions that reference the objects), the migration in one transaction (`achievements.icon` made nullable
first, then the two tables and four columns renamed to `_deprecated_*`), the rollback (commented out) and a
read-only verification. Instant (brief lock per table) and reversible. No web or app code reads or writes any of
these objects, and the data export doesn't include them. After it, `db/check-schema.sql` must return no rows
(it now reports any legacy object still under its old name).

Watch Vercel logs for `relation "followers" does not exist` / `column "icon" does not exist` (or `likes_count`,
`updated_at` on users/review_comments) until the drop date.

**Step B — drop: not before 2026-12-30** (4 weeks after the rename was prepared; count 4 weeks from the day you
actually ran step A if later), and only if the logs showed none of those errors.

1. **Export first** (the free plan has no point-in-time restore). In the Supabase SQL editor run each query and
   use "Export → CSV" on the result; keep the files with the project's backups:
   ```sql
   SELECT * FROM public._deprecated_notification_preferences;                     -- 6 rows
   SELECT * FROM public._deprecated_followers;                                     -- 0 rows (export anyway)
   SELECT id, code, _deprecated_icon FROM public.achievements ORDER BY id;         -- 23 rows
   SELECT id, _deprecated_likes_count FROM public.reviews ORDER BY id;
   SELECT id, created_at, _deprecated_updated_at FROM public.users ORDER BY id;
   SELECT id, created_at, _deprecated_updated_at FROM public.review_comments ORDER BY id;
   ```
2. **Drop** (one transaction):
   ```sql
   BEGIN;
   SET LOCAL lock_timeout = '5s';
   DROP TABLE public._deprecated_followers;
   DROP TABLE public._deprecated_notification_preferences;
   ALTER TABLE public.achievements    DROP COLUMN _deprecated_icon;
   ALTER TABLE public.reviews         DROP COLUMN _deprecated_likes_count;
   ALTER TABLE public.users           DROP COLUMN _deprecated_updated_at;
   ALTER TABLE public.review_comments DROP COLUMN _deprecated_updated_at;
   COMMIT;
   ```
3. **Afterwards:** remove the "Deprecated" section from `db/schema.sql` and the legacy check from
   `db/check-schema.sql`.

Rollback after B: recreate the tables/columns and re-import the CSV exports.

---

## 2. `TIMESTAMP` → `TIMESTAMPTZ`

### Columns (production dump, 2026-12-02 — complete)

**`timestamp without time zone` → migrate (30 columns):**

| Table | Columns |
|---|---|
| achievements | created_at |
| activity | created_at |
| backlog | created_at, updated_at |
| email_verifications | expires_at (NOT NULL), created_at |
| favorite_games | created_at |
| favorite_games_top | created_at |
| game_translations | translated_at |
| list_followers | created_at |
| list_games | added_at |
| lists | created_at, updated_at |
| login_attempts | attempted_at |
| notifications | created_at |
| password_resets | expires_at (NOT NULL), created_at |
| ratings | created_at, updated_at |
| registration_attempts | created_at |
| reports | created_at, reviewed_at |
| review_comments | created_at |
| reviews | created_at, updated_at |
| security_logs | created_at |
| user_achievements | unlocked_at |
| user_social_links | created_at |
| users | created_at, terms_accepted_at |

Every default is `CURRENT_TIMESTAMP` except `expires_at` (no default) and `reviewed_at` / `terms_accepted_at`
(nullable, no default).

**Already `timestamp with time zone` (5):** `email_changes.expires_at/used_at/created_at`, `follows.created_at`,
`user_blocks.created_at`, `user_notification_preferences.updated_at`.

**Excluded:** the legacy tables (`followers.created_at`, `notification_preferences.updated_at`) and the legacy
columns `users.updated_at` / `review_comments.updated_at`. All four go away in step 7. If step 8 runs first, they
simply stay `timestamp` until dropped.

**Corrections to the first version of this plan:** `achievements.created_at`, `list_followers.created_at`,
`notifications.created_at`, `review_comments.created_at` and `user_achievements.unlocked_at` are `timestamp` in
production, not `timestamptz` as the reconstructed schema assumed. `review_likes` has no timestamp at all. All of
this is now corrected in `db/schema.sql`.

### What zone the stored values are in

- Writes use `NOW()` / `CURRENT_TIMESTAMP` / column defaults, or JS `Date` parameters (node-pg sends them as
  timestamptz literals with an offset; Postgres converts them to the session zone when storing into a
  `timestamp`). Either way the stored wall-clock time is the **session TimeZone**.
- Supabase's default is **UTC**, and nothing in the code runs `SET TIME ZONE`. Through the transaction pooler a
  `SET` wouldn't persist anyway, so only a database/role-level setting could change it (query 0c shows it).
- Reads already assume UTC (`db.js` parser for OID 1114, `parseDbDate`). Sanity check after 0c:
  `SELECT max(updated_at) AS last_rating_utc, now() FROM ratings;` → the newest rating should be a few
  minutes/hours before `now()`, not offset by 1–2 h.

So `USING col AT TIME ZONE 'UTC'`. **Confirmed 2026-12-02: the production database timezone is UTC.**

### How the code uses them (all keep working)

- Comparisons: `NOW() - INTERVAL '7 days'`, `> $1` with JS `Date` params, `expires_at > NOW()` → with
  `timestamptz` they become exact instant comparisons (today they rely on the session being UTC).
- Keyset cursors (`reviews`, `activity` feed): `created_at::text` is base64'd into the cursor and compared as an
  untyped parameter. After the change the text gains `+00`; old cursors (without offset) are read in the session
  zone (UTC) → still correct. No code change.
- Output: node-pg returns `Date` for both types → JSON ISO with `Z` → web and app unchanged.
- Grouping: no SQL `date_trunc`/`EXTRACT`/`::date` on these columns. Diario (app and web) groups by month in
  the **device's** local time from the ISO string; profile `stats.perYear` and feed `time_ago` are computed in JS
  from `Date` objects. Unaffected.
- Date-only data (game release dates) comes from IGDB, not the DB: nothing should become `DATE`.

### Migration (one transaction per group; tables are small → each rewrite takes ms–s)

`ALTER COLUMN … TYPE` rewrites the table and its indexes under ACCESS EXCLUSIVE. Run at a quiet time. If a view
depends on a column, the ALTER fails cleanly and nothing changes. The biggest table here is `game_translations`
(354 rows, 456 kB); every lock lasts milliseconds.

All 30 columns, confirmed against production (the database timezone is UTC):

```sql
-- db/migrations/00X-timestamptz.sql — the 30 columns above (database timezone: UTC)
SET lock_timeout = '5s';

-- Feed, ratings and reviews
BEGIN;
ALTER TABLE ratings  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                     ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE reviews  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                     ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE review_comments ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE activity        ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE notifications   ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
COMMIT;

-- Library and lists
BEGIN;
ALTER TABLE backlog  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                     ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE favorite_games     ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE favorite_games_top ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE lists      ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
                       ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE list_games     ALTER COLUMN added_at   TYPE timestamptz USING added_at   AT TIME ZONE 'UTC';
ALTER TABLE list_followers ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
COMMIT;

-- Users, auth tokens, login/registration attempts, security log
BEGIN;
ALTER TABLE users ALTER COLUMN created_at        TYPE timestamptz USING created_at        AT TIME ZONE 'UTC',
                  ALTER COLUMN terms_accepted_at TYPE timestamptz USING terms_accepted_at AT TIME ZONE 'UTC';
ALTER TABLE email_verifications ALTER COLUMN expires_at TYPE timestamptz USING expires_at AT TIME ZONE 'UTC',
                                ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE password_resets     ALTER COLUMN expires_at TYPE timestamptz USING expires_at AT TIME ZONE 'UTC',
                                ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';
ALTER TABLE login_attempts        ALTER COLUMN attempted_at TYPE timestamptz USING attempted_at AT TIME ZONE 'UTC';
ALTER TABLE registration_attempts ALTER COLUMN created_at   TYPE timestamptz USING created_at   AT TIME ZONE 'UTC';
ALTER TABLE security_logs         ALTER COLUMN created_at   TYPE timestamptz USING created_at   AT TIME ZONE 'UTC';
COMMIT;

-- Moderation, profile extras, catalogue/caches
BEGIN;
ALTER TABLE reports ALTER COLUMN created_at  TYPE timestamptz USING created_at  AT TIME ZONE 'UTC',
                    ALTER COLUMN reviewed_at TYPE timestamptz USING reviewed_at AT TIME ZONE 'UTC';
ALTER TABLE user_achievements ALTER COLUMN unlocked_at   TYPE timestamptz USING unlocked_at   AT TIME ZONE 'UTC';
ALTER TABLE user_social_links ALTER COLUMN created_at    TYPE timestamptz USING created_at    AT TIME ZONE 'UTC';
ALTER TABLE achievements      ALTER COLUMN created_at    TYPE timestamptz USING created_at    AT TIME ZONE 'UTC';
ALTER TABLE game_translations ALTER COLUMN translated_at TYPE timestamptz USING translated_at AT TIME ZONE 'UTC';
COMMIT;

-- Verify (read-only): must return no rows, except the legacy columns if step 7 hasn't run yet.
SELECT table_name, column_name FROM information_schema.columns
WHERE table_schema = 'public' AND data_type = 'timestamp without time zone'
ORDER BY 1, 2;
```
Defaults (`CURRENT_TIMESTAMP`) need no change: they evaluate to a `timestamptz` either way. Rollback per column:
`ALTER COLUMN x TYPE timestamp USING x AT TIME ZONE 'UTC'`.

Order between steps: run step 7 (legacy rename/drop) before or after; the two don't touch the same objects.

### Status and code (prepared 2026-12-02)

- **Migration file:** `db/migrations/004-timestamptz.sql`, with the pre-check (`SHOW timezone`, the columns with
  each table's row count, dependent views, and a spot check of known timestamps as epochs), the four transactions,
  the rollback (commented out) and the verification. Run the spot check before and after: the epochs must match.
- **The current code works unchanged before, during (some tables converted, others not) and after.** Nothing to
  deploy first:
  - `src/lib/db.js` parses `timestamp` (OID 1114) as UTC; `timestamptz` (OID 1184) is parsed by pg with its offset.
    Both give the same `Date`, so the JSON (ISO with `Z`) the web and the app receive is identical.
  - `NOW()` / `INTERVAL` comparisons and JS `Date` parameters compare instants. Before, they relied on the session
    being UTC, which it is.
  - Keyset cursors (`created_at::text`) gain `+00`. Cursors issued before the migration, without an offset, are
    read in the session zone (UTC), so they point to the same row. Both fit `decodeCursor`'s 40-character limit.
  - "hace X" (`timeAgo`), Diario (month grouping in the client from the ISO string), profile stats per year, the
    data export and the cached values: all work on `Date`s or ISO strings, so they're the same.
  - The mobile app only sees the ISO strings: no change.
- **After the migration:** `git apply docs/block5-step8-code-cleanup.patch`. It removes the OID-1114 parser from
  `src/lib/db.js`, which nothing reads any more (only the `_deprecated_` columns are still `timestamp`). Keep
  `parseDbDate` as a harmless safety net. Then run lint and the build.
- `db/schema.sql` already shows `TIMESTAMPTZ` for all 30 columns. `db/check-schema.sql` reports any remaining
  `timestamp without time zone` column (outside `_deprecated_`) until the migration runs.

### Risks

- A column I missed (0c is the source of truth) keeps working as today.
- Lock waits if traffic is high: `lock_timeout` aborts the transaction instead of queueing requests.
- If 0c shows a non-UTC zone anywhere, **stop**: the `USING … AT TIME ZONE` must use that zone, and existing
  reads would currently be off by that offset.

---

## 3. Rate limiting

### Today

- `src/lib/rate-limit.js`: fixed window in a module-level `Map`, **per function instance**.
- Limits:
  - **auth** 10/min per IP: login, register, forgot-password, resend-verification, reset-password, verify-email,
    email-change confirm.
  - **write** 30/min per user (per IP when anonymous): ratings, reviews, comments, likes, backlog, lists, follow,
    profile, avatar, banner, password, email.
  - **read** 100/min per IP: lists, list detail, reviews, comments, banner-search, banner-images.
  - **Custom:** reports 10/h per IP, delete-account 5/min per IP, export-data 5/h per IP, email change 3/h per
    user, logout-all, block.
- Already reliable because they're DB-backed: login failures (`login_attempts`, captcha/lockout) and
  registrations (`registration_attempts`, 20/h per IP).

### Why it's unreliable on Vercel

Every concurrent instance has its own `Map`, instances are recycled (cold starts reset all counters), and
requests are spread across instances. A client gets roughly `limit × instances`, and a burst right after a deploy
is never limited. It mostly stops accidental loops, not abuse.

### Options

| | Postgres (Supabase, existing DB) | Upstash Redis (Vercel Marketplace) |
|---|---|---|
| New account/service | No | Yes (Upstash account via Marketplace; env vars injected) |
| Cost | Free (existing DB) | Free tier (limited monthly commands; check the current quota) |
| Latency | 1 round trip to Frankfurt DB from fra1 (~2–5 ms), atomic upsert | ~1–5 ms if the Upstash DB is in eu-central-1 |
| Load | One write per limited request → don't use it for the `read` limits | Built for it |
| Library | ~40 lines, no dependency | `@upstash/ratelimit` + `@upstash/redis` |
| Cleanup | periodic `DELETE` of old windows (pg_cron or opportunistic) | TTL automatic |

**Recommendation: Postgres** for `auth`, `write` and the custom limits (low volume, no new service, same pattern
as `login_attempts`). Keep the in-memory limiter for the high-volume `read` limits (best effort is fine there).
Switch to Upstash only if write volume grows a lot.

### Change (needs one SQL migration first)

```sql
-- db/migrations/00X-rate-limits.sql
CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER     NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits (window_start);
```
- Code: `checkRateLimit` becomes `async`:
  ```sql
  INSERT INTO rate_limits (key, window_start)
  VALUES ($1, to_timestamp(floor(extract(epoch FROM now()) / $2) * $2))
  ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
  RETURNING count, window_start
  ```
  Limited when `count > limit`; `retryAfter` comes from `window_start + window`.
- Fail open: if the DB call errors, log it and allow the request. A DB outage shouldn't lock everyone out.
- About 30 call sites need an `await` added (mechanical); read routes keep using the in-memory version.
- Cleanup: `DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`, run 1% of the time from
  the limiter itself, or via pg_cron.
- `db/schema.sql` + `check-schema.sql` get the new table.

---

## 4. Mobile dependencies (`npx expo install --check`, read-only)

The app is on Expo SDK **58** (`expo@58.0.23`, `react-native@0.88.1`, `react@19.3.0`). These packages are
behind the versions SDK 58 expects:

| Package | Installed | Expected |
|---|---|---|
| expo | 58.0.23 | ~58.1.0 |
| expo-router | 58.0.30 | ~58.0.33 |
| expo-web-browser | 58.0.7 | ~58.1.0 |
| @expo/ui | 58.0.27 | ~58.0.30 |
| expo-constants / file-system / font / image / linear-gradient / linking / secure-store / sharing / splash-screen / status-bar / symbols | patch behind | patch |
| jest-expo | 58.0.14 | ~58.0.16 |

- `--fix` would run `npx expo install` for exactly these 16 packages: patch bumps, plus minor bumps for `expo`
  and `expo-web-browser`. Nothing changes SDK or React Native version, so it stays Expo Go–compatible.
- Higher-risk packages:
  - `expo-router`: navigation and auth guards. The auth navigation tests cover the guards.
  - `expo` minor: pulls in its own sub-packages.
  - `jest-expo`: the test runner itself.
- After the fix:
  - Run the full test suite, `tsc` and lint.
  - Smoke-test on the iPhone: login/logout, deep link to a game, share sheet (`expo-sharing`), banner picker
    (`expo-image`), splash.

---

## 5. Web warnings, deprecations, audit, lint

### Console "preloaded but not used" warnings

- With `experimental.inlineCss`, built pages no longer have any `<link rel="preload" as="style">`. The old CSS
  preload warnings should be gone after the last deploy (**verify** in the console).
- Remaining preloads on every page:
  - **Geist Mono:** `next/font` preloads it everywhere, but `font-mono` text is often not in the first
    viewport (it's in the footer and in Navbar dropdowns), so Chrome can warn. Fix: `preload: false` on Geist_Mono.
  - **Anton and Inter:** used above the fold, so they're fine.
  - **Logo:** preloaded through the deprecated `priority` prop at `q=100` on every page. Use `loading="eager"`
    instead (it's small and above the fold, but not the LCP).

### Deprecated APIs

- `next/image` `priority` (deprecated in Next 16 in favour of `preload`): 6 uses — Navbar logo, and the
  login/register/forgot/reset background image. Replace it with `preload` where the image is the LCP (the auth
  backgrounds on desktop) and with `loading="eager"` for the logo.
- `unstable_cache` (3 uses, `src/lib/cache.js`): legacy but supported. Its replacement, `'use cache'`, needs
  `cacheComponents`, which changes how every route renders, so keep it for now.
- No `forwardRef`, `defaultProps`, `useFormState`, `onLoadingComplete`, `next/legacy/image` or `legacyBehavior`.

### `npm audit` (28: 2 critical, 14 high, 11 moderate, 1 low)

- **next** (critical; DoS in Server Components and proxy redirect issues): fixed in `next@16.4.6`, which also
  clears the `postcss` and `sharp` findings that come through Next. Bump `eslint-config-next` with it.
  **Do this first.**
- **deepl-node** (high, via `adm-zip`, `axios`, `form-data`, `follow-redirects`): update `deepl-node`.
- **zod** (high, memory exhaustion validating oversized collections): update. Request bodies are already small.
- **resend** (moderate, via `svix`/`uuid`): update.
- **The rest** (`cross-spawn`, `brace-expansion`, `minimatch`, `js-yaml`, `ws`, `nanoid`, `@babel/core`,
  `typescript-eslint`…): build and dev tooling. `npm audit fix` without `--force` covers them; all report a
  fix as available.

### Lint: the 56 problems

| Count | Rule | Where | Worth it? |
|---|---|---|---|
| 32 err | `react-hooks/set-state-in-effect` | search 6, feed 4, ProfileClient 4, admin 2, ShareModal 2, lists 2, settings 2, StatsTab 2, others 1 each | Mostly "set loading/mounted at effect start" (an extra render, not a bug). Fix gradually as files are touched; worthwhile in `search` and `feed`. |
| 9 warn | `react-hooks/exhaustive-deps` | ShareModal 2, GameInteractions, ReviewCommentsSection, ToastProvider, feed, settings, ProfileClient, user/edit | **Review each one.** Three are a missing `router` (harmless). GameInteractions' loaders and ReviewCommentsSection's `fetchPage`/`onCount` can read stale props. |
| 8 err | `react/no-unescaped-entities` | terms 4, admin 2, cookies 2 | Trivial: use `&quot;`. |
| 3 warn | `@next/next/no-img-element` | ShareModal | Legitimate (`html-to-image` needs plain `<img>` with data URLs): add a disable comment with the reason. |
| 2 err | `react-hooks/static-components` | reset-password | **Real bug:** components defined inside render remount on every keystroke (focus/state loss risk). Fix in item 2. |
| 2 warn | unused `eslint-disable` | search, sanitize | Trivial. |

Fixing everything except the gradual `set-state-in-effect` ones takes it from 56 to about 30. Doing the search,
feed and ProfileClient effects too brings it to about 15.

---

## 6. Dead code, duplication, latent bugs

| Finding | Where | Action | Risk |
|---|---|---|---|
| **Raw IGDB calls per request** (no shared cache): profile reviews/favorites/backlog/diary/stats, notifications, companies search | `src/app/api/users/[username]/*`, `notifications/route.js` | `queryIGDBCached`, as ratings/top-games already do. IGDB allows ~4 req/s per client: several profiles opening at once can hit 429 → missing covers. | low |
| `reset-password` components created during render | `src/app/reset-password/page.js` | Move them to module level (lint item). | low |
| Unused dependencies: `framer-motion`, `cors`, `dotenv` (0 imports) | `package.json` | Remove. | none |
| `next/font` declared 42× (Anton + Inter in 23 files) | pages/components | One `src/lib/fonts.js`. Next dedupes the files, but every module repeats the config. | low |
| `IconStar` defined 4× (+ half-star variants) | RatingModal (GameInteractions imports it), PersonalRating, search page, ProfileClient | Shared `components/icons.jsx`. | low |
| Misleading module names: `lib/init-auth.js` (only `logSecurityEvent` now), `lib/init-notifications.js` | lib | Rename to `security-log.js` / `notifications.js`. | low |
| Login deletes old `login_attempts` on **every** login request | `auth/login/route.js:32` | Move to occasional cleanup (same as the rate limiter). | low |
| `/user/edit` page duplicates Ajustes → Perfil (1 link left) | `src/app/user/edit` | Check whether it's still reachable/needed; redirect to `/settings` if not. | low |
| Mobile `CLAUDE.md` says game stats are `no-store` | app docs | Now `private, no-cache`; doc only. | none |
| `db/schema.sql` types are reconstructed | db | After step 0, check them against production (or `pg_dump --schema-only`, your action). | none |
| The transaction pooler (6543) doesn't keep session settings | db | Never rely on `SET` (timezone, search_path) per connection; use DB/role-level settings. | — |

---

## What needs your action

1. **Supabase SQL editor:** step 0 queries (read-only); later the migration files from items 3, 7 and 8 (with
   the export before item 7's drop).
2. **Vercel:** nothing new (Postgres limiter recommended). Only if you pick Upstash: add it from the
   Marketplace (creates the account and env vars).
3. **iPhone:** smoke test after item 4.
4. **Browser console after deploy:** confirm which preload warnings remain (item 9).
