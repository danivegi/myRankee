@AGENTS.md

## Profile banner position (shared with the mobile app)

- `users.banner_position` is an integer 0–100 with ONE meaning: CSS `object-position` Y (X centered) of an
  `object-fit: cover` image — 0 = show the top of the image, 50 = the centre, 100 = the bottom.
- Render: `objectPosition: \`50% ${banner_position}%\`` (profile, Ajustes previews). Editor: `BannerPositioner`
  (drag down = show more of the top = smaller value; pixels → % via the image's real size).
- Always position/render the UNCROPPED image: the profile uses `t_720p`/`t_1080p` by width (`IgdbImage kind="fit"`),
  the Ajustes previews `t_original`, the app `t_1080p` — all "Fit" sizes, same aspect.
  Never a `t_screenshot_*` size for banners: IGDB makes those by cropping to 16:9, so the same value would show
  other rows (this was the "inverted banner" bug between app and web).
- `PUT /api/users/banner` clamps to 0–100; 0 is valid (don't use `|| 50`).
- Look (`src/lib/banner-style.js`): phones 4:1 (like the app), desktop 9:2 capped at 360px; fade `BANNER_FADE` keeps the
  top half clear and fades only the lower part. The profile, the Ajustes preview and `BannerPositioner` all use them,
  so previews match the profile.

## Database schema

- **No DDL at request time** (no `ensureTable`/`CREATE … IF NOT EXISTS` in routes or libs). The schema lives in
  `db/schema.sql` (idempotent); a change goes in a new `db/migrations/NNN-name.sql` (and `schema.sql`), run by hand
  in the Supabase SQL editor BEFORE deploying the code that needs it. `db/check-schema.sql` is a read-only check
  (empty result = OK): keep its lists in sync.
- Supabase is used only through `pg` (DATABASE_URL) and, server-side, `@supabase/supabase-js` with the service
  role key for Storage (avatars bucket). Nothing uses the Data API (`/rest/v1`) or the anon key.

## Performance rules

- IGDB images: `IgdbImage` (`src/app/components/IgdbImage.jsx`) — next/image with a loader that picks IGDB's own
  sizes (`kind`: `cover` | `screenshot` | `fit`), never Vercel Image Optimization (Hobby quota). Give it a real
  `sizes`: it's rewritten to cap density at 2x. WebP only for t_screenshot_big and larger (IGDB's WebP is bigger
  than its JPEG for covers). `images.deviceSizes/imageSizes` include IGDB's widths (569/889/1280, 90/180/264/528):
  keep them. Avatars / local images keep plain next/image. Only the LCP image gets `preload` (+ `fetchPriority="high"`).
- Home (`page.js` server, ISR 5 min) renders the first featured slide in the HTML; `HomeClient` only loads the
  carousel image that's showing (+ the next one once the first has loaded). The build never queries the DB
  (`NEXT_PHASE` guard). At runtime a featured failure THROWS (`loadFeatured` never returns/caches `[]`), so ISR keeps
  the last good page. All slides' text is stacked in one grid cell: the hero's height must not depend on the active
  slide, or autoplay makes a later (taller) slide's image the LCP element. Autoplay (5 s) pauses while the rating
  modal is open/loading, the mouse is over the hero, keyboard focus (focus-visible) is inside it, and never runs
  with prefers-reduced-motion; it resumes on the same slide.
- Profile (`user/[username]/page.js`): ISR (`revalidate = 60`, rendered on first visit, nothing at build). The public
  header, Top 5 and Juegos tab are in the HTML, from the same route handlers (anonymous); `ProfileClient` then
  refetches everything (fresh data + the viewer's own state). The page must not read the request (searchParams,
  headers, cookies, useSearchParams): `?tab=` is read in the browser (`useSyncExternalStore`) and changed with
  `history.replaceState`. Estadísticas (recharts) and the share/report modals are `next/dynamic` chunks.
- Back/forward cache: Next sends `no-store` for DYNAMIC pages and Vercel gives the function's Cache-Control priority
  over next.config / vercel.json / proxy headers — the only fix is making a page static/ISR. `/game/[id]` stays
  dynamic because `?ref=` changes its share metadata. API responses must not use `no-store` (a page that fetched one
  is excluded too): personal/live responses use `NO_CACHE_HEADERS` from `src/lib/cache.js` (`private, no-cache`).
- **Never fade a whole page (or the LCP image's ancestors) in from `opacity: 0`**: Chrome doesn't count images painted
  inside an opacity-0 subtree as LCP candidates, so the preloaded hero/banner was skipped and a later lazy cover became
  the LCP. Loading per image: the LCP image `preload` + `fetchPriority="high"` (home hero slide 1, game hero, profile
  banner); other images in the first phone viewport `loading="eager"` with normal priority (game cover, profile avatar
  and Top 5, the first 3 covers of the home's first row); everything else lazy (next/image default).
- CSS is inlined (`experimental.inlineCss`). Fonts: Inter (body), Anton (titles), Geist Mono (`font-mono`).
  Anton and Inter are declared once in `src/lib/fonts.js` (`import { anton, inter } from '@/lib/fonts'`); never call
  `Anton()`/`Inter()` in a page. Geist Mono is set up in the root layout.

## Shared code

- Star icons: `IconStar` / `IconStarHalf` in `src/app/components/icons.jsx` (pass size and colours explicitly).
- **Avatars: always `src/app/components/Avatar.jsx`** (`user` = `{nombre, apellido, username, avatar_url}`). Without a
  photo: solid `#A855F7` circle, white Inter bold initials at 0.4× the size, never Anton. Initials =
  `avatarInitials` (`src/lib/avatar-initials.js`): nombre + apellido initials, else nombre's first two letters, else
  the username's, else "?"; only letters/digits count (emojis and symbols skipped, accents kept via NFC). **The mobile
  app has the same function and look (`src/lib/avatar-initials.ts`, `Avatar.tsx`): change both.** APIs that return a
  user for an avatar send `apellido` too (comments, `latest_comments` included); the feed's `initials` field uses it.
- `src/lib/security-log.js` (`logSecurityEvent`), `src/lib/notifications.js` (create/delete notifications; every
  created row is pushed to the app, see "Push notifications"). Preferences: `src/lib/notification-rules.js` (pure,
  `npm test`): keys + defaults (all on; a missing key = its default, no backfill), and which one controls each type —
  like → `review_likes`, comment → `comments_on_reviews`, follow → `new_followers`, or `follows_back` when the recipient
  already follows the sender, list_follow → `list_likes` (labelled "Seguidores de tus listas": lists have no likes; key
  kept), achievement → `achievements` ("Logros desbloqueados"); moderation types have none. A preference off = no
  in-app notification **and** no push. `PUT /api/users/notification-preferences` merges only the keys sent (an older
  client doesn't reset a newer key). Same labels in the app's Ajustes → Notificaciones: change both. `/user/edit` is a redirect to Ajustes → Perfil (`next.config.mjs`).
- **Achievements** (`src/lib/achievement-unlock.js` = catalogue + logic, db and logger injected, `npm test`;
  `src/lib/achievements.js` `checkAndUnlockAchievements(userId)` = the same on the real pool): counts per requirement
  type → inserts the earned ones into `user_achievements` + an `achievement` notification each →
  `[{key, title, tier}]` = the response's `new_achievements` (ratings, reviews, backlog, **list creation**) → the
  "¡Logro desbloqueado!" toasts (`fireAchievementToasts` in `ToastProvider.jsx`; the app's `showAchievements`). Follows
  and likes unlock the *other* user's (notification + push: `checkAndUnlockAchievements(id, {push: true})`) inside
  `after()` from `next/server` — never a floating promise, which serverless can cut off after the response. The
  `achievements` preference off → still unlocked and toasted, no notification. **It never throws, but logs every failure**
  (`console.error('[achievements] …')`): don't wrap it in empty catches. `user_achievements` has **no `id` column**
  (PK user_id + achievement_id): `RETURNING id` failed every unlock from 2026-11-23 to the fix, silently; a test now
  checks the inserts against `db/schema.sql`. Backfill for that window: `db/migrations/005-achievements-backfill.sql`.
- Search page year filter (`search/page.js` `YearRangeSlider`): the rc-slider plus two editable boxes ("Año desde" /
  "Año hasta", numeric keyboard, 4 digits), checked on blur / Enter by `commitTypedYear` (`src/lib/year-range.js`):
  4 digits or the box goes back, clamped to 1970–current year, crossing years swap; applied at once (no slider
  debounce). The mobile app has the same rule (`src/lib/search-filters.ts`): change both.
- Reserved usernames (`BANNED_USERNAMES`, `api/auth/register/route.js`) include every fixed route under `/user/` and
  `/api/users/` without a hyphen: a new fixed route there must be added to the list.
- Effects that must run only on their trigger but read other props/functions use `useEffectEvent` (React 19.2), not
  missing dependencies.

## Push notifications (mobile app only — Android; no browser push)

- Expo Push Service → FCM v1 (the FCM service account key is uploaded to EAS, never in a repo; `.gitignore` blocks
  `*firebase-adminsdk*.json` / `*service-account*.json`). The website never asks for browser notifications.
- Tables (`db/migrations/006-push-tokens.sql`, RLS on, no policies): `push_tokens` (one row per device, `token` unique:
  a device signing in with another account moves to it; ≤ 10 per user, most recently seen) and `push_tickets` (Expo
  ticket ids waiting for their receipt).
- `POST /api/push-tokens {token, platform}` (auth; upsert, refreshes `last_seen_at`) · `DELETE /api/push-tokens {token}`
  (signed in: own token only; with an expired/revoked session, by token alone). 30/hour per user or IP.
- Sending (`src/lib/push.js`, pure parts in `src/lib/push-content.js`, `npm test`): `createNotification` and the
  achievement unlock return the new row's id (`RETURNING id`) → `schedulePush(id)` → `after()` (nesting inside
  another `after()` is allowed) → loads the row + recipient + sender, skips suspended recipients and the `suspended`
  type, throttles (fixed windows in `rate_limits`, keys `push:…`: likes 1 per review / 15 min with the grouped text
  "Ana y N personas más…", comments 1 per review / 5 min, an undone-and-redone toggle 1 per sender / hour, 20 per user /
  hour; moderation notices unthrottled), builds the Spanish text (mirrors the in-app rows) + `data.url` (an app path:
  `/review/<id>`, `/game/<id>`, `/user/<u>`, `/lists/<id>`, `/user/<me>?tab=logros`, `/notifications`) + Android
  `channelId` (`social` / `logros` / `cuenta` — the app creates them; a missing channel = not displayed), and posts to
  Expo in chunks of 100, retrying 429/5xx. Own actions' achievements aren't pushed (the response toasts them).
  Toggles push only when the row was really inserted.
- Tickets: `DeviceNotRegistered` deletes the token at once; ok tickets go to `push_tickets`. After a send (≤ once per
  5 min per instance) tickets ≥ 15 min old are claimed (DELETE … RETURNING, `SKIP LOCKED`) and their receipts checked;
  tokens unseen for 60 days are deleted. All best effort, never throws, logs `[push] …`.
- `EXPO_ACCESS_TOKEN` (Vercel, **server only, never `EXPO_PUBLIC_`**): sent as `Authorization: Bearer` when set —
  required once Expo's "enhanced security for push notifications" is on.
- Tokens are deleted by `bumpTokenVersion` (password change/reset, "cerrar sesión en todos": the device that stays
  signed in re-registers with its rotated token), account deletion, the app's logout and the cleanups above. The data
  export lists the devices (platform + dates, never the token).

## Adult content filter (web + mobile app; Google Play content rating)

- myRankee never lists or opens erotic / adults-only games. Rules in `src/lib/adult-content.js` (pure, `npm test`),
  checked against IGDB in 2026-12: IGDB theme **Erotic (42)** (~10.8k games, no mainstream game has it); **ESRB "AO"**
  (`age_rating_categories` 7, ~60 games: Lula, Riana Rouge, Playboy: The Mansion - Private Party, Hatred, Manhunt 2
  Uncut…); **"hentai" in the title** (~1k untagged shovelware games). Together ~11k of ~386k games.
- **Lists of games** AND their IGDB where clause with `await adultContentFilter()` (`src/lib/adult-content-filter.js`)
  = `themes != (42) & name !~ *"hentai"* & id != (AO ids)`: search (in `baseClauses`, so every sort / case / tier /
  count), Inicio rows (new releases, coming soon, top-rated and genre rows — both the community step and the IGDB
  fill), the carousel (`discover-featured.js`, pool + community games), the banner search and feed Tendencias (10
  candidates → first 5 allowed). The add-games, Top 5 and add-to-list pickers use the search endpoint.
- **One game** (`GET /api/games/:id`, `/game/[id]`, `/api/games/:id/banner-images`) requests `ADULT_CHECK_FIELDS` and
  checks `isAdultGame()`: API → **404** `{error: 'Este juego no está disponible en myRankee.'}`; the page shows "Juego
  no encontrado." with no metadata.
- IGDB traps (why it's built this way): `themes != (42)` keeps games without themes (fine), but on a nested field
  `age_ratings.rating_category != (7)` means "has SOME rating that isn't AO" — it keeps AO games that also have a PEGI
  rating and drops every unrated game — and `!(…)` / `= ![…]` are syntax errors. Hence the AO games are excluded by id
  (ids loaded once a day, shared cache `adults-only-ids-v1`; sorted, so the clause is a stable cache key; if the load
  fails the theme and title rules still apply). IGDB keywords ("nudity", "sexual content", "adult content", "fan
  service") are useless: they tag GTA V, Skyrim, Baldur's Gate 3, God of War, GTA VI. Other title words match innocent
  games ("ecchi" → "Vecchio", "porn" → "Drunken Robot Pornography", "sexy" → "The Sexy Brutale").
- Known limits: it depends on IGDB tagging — untagged games with suggestive titles can still appear (e.g. "My Sexy
  Boss", "HenPri"), mostly unrated and low in results. User content that already references a game (profiles, lists,
  reviews, feed cards, notifications) is not filtered; new references can't be created (search and the game page
  hide those games).
- Cache keys that changed with the filter were bumped (`discover-*-v2`, `discover-featured-v3`, `feed-trending-v2`);
  search caches are keyed by their where clause, which now includes the filter.

## Rating & sign-in flows

- **"Mejor puntuados por la comunidad"** (`/api/discover/top-rated`): games with ≥ `MIN_RATINGS` (3) ratings, ordered
  in SQL by an IMDb-style weighted average `WR = v/(v+m)·R + m/(v+m)·C` (m = `MIN_RATINGS`, C = mean of every
  rating), then more ratings, then id; the response keeps that order (never IGDB's) and shows the plain average
  (`average_score`) + `total_ratings`. Up to 10, filled with IGDB top-rated games (`source: 'igdb'`). Cached 5 min.
  `MIN_RATINGS` and the formula (`weightedRating` / `weightedRatingSql`) live in `src/lib/community-ranking.js`,
  shared with the search sorts.
- **Game search sorts** (`/api/games/search`, the same for the web and the app; ordering in `src/lib/search-ranking.js`,
  pure, tested with `npm test` = `node --test src/lib/__tests__/*.test.mjs`, no dependencies):
  - **Puntuación**: (1) myRankee tier — games with ≥ `MIN_RATINGS` ratings, by WR; (2) IGDB games with
    `total_rating_count ≥ MIN_IGDB_RATING_COUNT` (20), by `total_rating`; (3) the rest, by `total_rating_count`.
  - **Relevancia without text** (filters only): (1) myRankee tier by number of ratings (then WR); (2) the rest by IGDB
    popularity (`total_rating_count`).
  - **Relevancia with text**: title-match tiers on normalized titles (no case/accents/punctuation: "repo" =
    "R.E.P.O."): exact (only if the game has ≥ 5 IGDB ratings or any myRankee rating), whole words, word prefix,
    substring, IGDB full-text only. Inside a tier: DLC / Expansion / Bundle / Pack (IGDB `game_type` 1, 2, 3, 13) last,
    then popularity = `log10(1 + total_rating_count) + 2·log10(1 + myRankee ratings)` (every rating counts), then id.
  - Games with 1–2 myRankee ratings are never excluded: they're ordered with the IGDB games. **Recientes / Nombre**
    unchanged. **min_rating** ("Puntuación mínima") filters on `total_rating` (IGDB users + critics), the field the
    Puntuación sort uses.
  - Text and backlog searches order their ≤ 500 candidates in memory (text candidates = the 500 most popular substring
    matches + IGDB's 25 full-text hits). **Filter-only** Relevancia / Puntuación page consecutive tiers as one list
    (`pageSlices`: no duplicates or gaps across pages): tier 1 = the myRankee-tier games that match the filters (IGDB
    `where <filters> & id = (…)` in 500-id batches, `rankedGamesMatching`), then IGDB tiers with
    `id != (those ids)`, each sorted/paged by IGDB and counted with `games/count`.
  - Caches (`src/lib/community-snapshot.js`, 5 min = `TTL.leaderboard`, tag `community-ratings`): the ratings snapshot
    (`{id, votes, mean}` of every rated game + the global mean), the step-1 matches and the tier counts per filter
    combination. "Now" is the end of the current UTC day (next midnight, `endOfUtcDay`): today's releases are included
    and those queries stay cacheable all day. `queryIGDB` retries a 429 once after 1 s. A new rating moves the search order within ~5 min; if the
    snapshot refreshes while someone pages, a game can repeat/skip at a tier boundary (the app drops repeated ids).
- **Game cards never show IGDB's rating** (web and app). They show the **myRankee community score** — plain mean
  (1 decimal) + number of ratings — only for games with ≥ `MIN_RATINGS` ratings (`communityScore()` in
  `community-ranking.js`), otherwise no score (the year / genre instead). Where: home rows (`source: 'community'` from
  `top-rated` / `by-genre`), the home carousel (stars + number + "N valoraciones"; `discover-featured.js`), search
  results (`/api/games/search`) and the list detail (`GET /api/lists/:id`, `games[]`). Search and lists get
  `average_score` / `total_ratings` (null below the threshold) from the cached ratings snapshot
  (`addCommunityScores`, no query per game: can lag a new rating by ~5 min). UI: `src/app/components/CommunityScore.jsx`
  (`Stars`, `CommunityScoreLine` = stars + number + "Comunidad" pill). Pickers (add to list, Top 5) show no score.
  The game page shows the live community score (`/api/games/:id/stats`) + your own rating.

- `RatingModal` (`src/app/components/RatingModal.jsx`) is the one "Puntuar juego" modal: the game page
  (`GameInteractions`) and the home hero (`QuickRateModal`, which prefills it from `/api/ratings` + the first page of
  `/api/reviews` → `viewer_review`) both use it.
- **Rating marks the game as played** (`POST /api/ratings`, one transaction with the rating): not in the backlog →
  "jugado"; "pendiente" → "jugado"; "jugando"/"jugado" unchanged. Response adds `backlog_status`, `backlog_changed`,
  `backlog_previous_status`; achievements are checked after the commit (backlog ones can unlock). No extra activity row
  for that automatic change (the feed merges a user's actions on a game into one card: the rating card already shows it).
  The modal toasts "Puntuado y marcado como jugado ✓" when `backlog_changed`; the game page sets its backlog buttons from it.
- **Quitar puntuación** (`DELETE /api/ratings?igdb_game_id=`, owner = the token, idempotent → `{removed}`): deletes the
  rating and its `rating` activity rows, expires the game's stats. **Keeps the review** (reviews are their own table,
  joined to ratings with a LEFT JOIN: a review without a rating shows without stars) and the backlog status. Offered in
  `RatingModal` when the game is already rated, confirmed with `RemoveRatingConfirm` (ModalPortal); the text
  (`removeRatingMessage`) is the app's.
- `/login?next=<path>`: after signing in the login page goes to `next` when it's a same-site path (`safeNext`), else `/`.
  The home's "Puntuar" while signed out sends `next=/?rate=<id>` and the home opens the modal on return (read with
  `useSyncExternalStore`, never `useSearchParams`: the home is static), then drops `?rate`.
- **Every client-side trip to `/login` goes through `src/lib/login-redirect.js`** and carries `next` = the current
  path + query (`currentPath()`; `safeNext` also rejects `/login…`, so it never loops). After signing in the login page
  uses `router.replace`, so Back doesn't return to the form.
  - **Guards** of private pages (`/settings`, `/admin/reports`, `/lists?tab=mis-listas|siguiendo` opened directly,
    Navbar's expired/revoked session) → `redirectToLogin(router)` = **replace**: the private URL leaves the history, so
    Back never bounces between it and `/login`.
  - **Actions on public pages** (like, comment, follow, report, Seguir in a profile, Mis listas tab) →
    `goToLogin(router)` = **push**: Back returns to the public page the visitor was on.
  - Plain links: `<Link href={loginUrl(path)}>` (only where the render is client-side or the path is known on the
    server: `currentPath()` reads `window`).
  - Navbar "Iniciar sesión" / "Registrarse" (`useAuthLinks`): `next` = this page, except on sign-in pages
    (`isAuthPage`: login, register, forgot/reset password, verify email) and on `/`. The href has the server-known
    path, then the full URL after hydration; the click rebuilds it from `window.location` (pages change `?tab=`
    without re-rendering the navbar).
  - `/register?next=` hands `next` on to its "Inicia sesión" links, and login's "Regístrate" to register. The
    verification email doesn't carry it: after verifying, login goes to `/`.
  - `safeNext` lives in `login-redirect.js` (shared by login and register).
- **Comunidad (`/feed`) is public.** Visitors get Reciente / Popular (the API serves them without a token,
  `viewer_liked` false); Siguiendo shows a login prompt instead of loading; "Personas que seguir" is hidden; like /
  comment / report / follow → `goToLogin`. The tab lives in `?tab=` (`router.replace`), so `next` brings the visitor
  back to the same tab. Signed-in behaviour (blocked-user filtering) is unchanged: it's server-side, from the token.

## Review page (`/review/[id]`, shared with the mobile app)

- `GET /api/reviews/[id]` (public, optional token; `src/lib/review-detail.js` `loadReview` + `publicReview`):
  `{id, igdb_game_id, content, created_at, score, likes_count, comments_count, shares_count, viewer_liked, user{username,
  nombre, apellido, avatar_url}, game{id, name, cover, year}}` (game from IGDB, cached). **404** `{error: 'Reseña no
  encontrada'}` when missing/deleted, or when its author is someone the viewer blocked (`blockedIdsFor`, same rule as
  the other review endpoints). `NO_CACHE_HEADERS`: `viewer_liked` is personal. The app's review screen uses it.
- Page `src/app/review/[id]/page.js` (server, public): renders only public data (`getReview` = React `cache()` of
  `loadReview`, shared with `generateMetadata`); `ReviewView.jsx` (client) re-fetches with the token for
  `viewer_liked` / the viewer (a 404 then → "Esta reseña no está disponible."). Game header → `/game/[id]`, author,
  stars + score, full text, like (visitor → `goToLogin`), comments (`ReviewCommentsSection`), share (`ShareModal`),
  report. Missing review → `notFound()`.
- Metadata: title "Reseña de @x sobre <Juego> · myRankee" (`reviewTitle`, `title.absolute`), description = the start
  of the text (`reviewExcerpt`, 160), canonical, OpenGraph `article`, Twitter `summary_large_image`.
  `opengraph-image.js` = 1200×630 `next/og` card (cover, title in Anton, stars, quote, @handle; Google Fonts subset
  with a 3 s timeout). Satori: every multi-child `div` needs `display: flex`; polygon `points` can't contain `M` (use
  a `<path d>`).
- Review text links to `/review/[id]` on the game page (`GameInteractions`), profile Reseñas (`ProfileClient`), the
  feed (`/feed`: cover/title → game, excerpt → review) and the home review cards; covers/titles still open the game.
- **Share URL** (`ShareModal`): a review with text → `https://myrankee.com/review/<id>`; a rating without text or the
  game → `/game/<id>?ref=@user` (old `?ref` links keep working). The app's `shareUrlFor` follows the same rule.
- Notifications (`/api/notifications`): like/comment rows carry `review_id` (the recipient's review of
  `entity_id`'s game, `LEFT JOIN reviews`, null if gone). The Navbar links them to `/review/<review_id>`, else to the
  game; the app opens its review screen.

## Email (Resend)

- Every send is **awaited** and checked: `src/lib/email.js` resolves with Resend's id or throws `EmailSendError`
  (missing key in production, network error, Resend rejection). On Vercel nothing runs after the response, so a
  send that isn't awaited can silently never happen. On `EmailSendError` the route never says an email was sent:
  register undoes the signup (502), resend-verification / forgot-password / email change answer 502
  `EMAIL_SEND_FAILED` (email change cancels the pending change; the notice to the old address goes first).
- Logs never contain tokens, links or full addresses: `maskEmail()` (t***@domain).
- Content: each email is data for `renderEmail()` (`heading`, `paragraphs` with `**bold**` / `[label](url)`, `button`,
  `notes`, `footer`) → an HTML part (with `<title>`, `color-scheme: dark`) AND a plain-text part, always both. Colours
  keep ≥ 4.5:1 on #0A0A0A (body #D4D4D8, secondary #A1A1AA, links #C084FC, button #9333EA with white text).
- Disposable domains are rejected at registration and email change (`src/lib/email-policy.js`); mail-tester.com is
  allowed on purpose (deliverability tests).
- Sender: `EMAIL_FROM` (noreply@myrankee.com). DNS: DKIM `resend._domainkey`, return path `send.myrankee.com`
  (SPF amazonses, MX feedback-smtp eu-west-1), DMARC on `_dmarc`.

## Rate limiting

- `checkSharedRateLimit(key, limit, windowMs)` (async, `src/lib/rate-limit.js`): counters in Postgres
  (`rate_limits`, sliding-window estimate, one atomic statement), shared by every Vercel instance. Use it for auth,
  account actions, reports and the per-user write limits (`writeLimitKey`). If the DB call fails it falls back to the
  in-memory counter (never blocks everyone, never unlimited). Old rows: ~1% of calls delete windows > 3 h old.
- `checkRateLimit` (sync, in-memory, per instance): only the high-volume `read:` limits.
- The table must exist before deploying code that uses it (`db/migrations/002-rate-limits.sql`).

## Legal pages & data retention (web + mobile app)

- `/privacy`, `/terms`, `/cookies` and `/eliminar-cuenta` cover the web **and** the Android/iOS app. `/eliminar-cuenta`
  is public (no sign-in) and is the account-deletion URL declared in Google Play. Their "Última actualización" date and
  `LEGAL_UPDATED_AT` in `src/app/sitemap.js` (one date per page) go together. Drafts, audit and Play Console answers:
  `docs/legal-drafts/`.
- `/eliminar-cuenta#eliminar-parte` ("Eliminar parte de tus datos sin eliminar tu cuenta", also required by Play: the
  data-deletion URL) gives steps with the **real button / menu names of the web and the app** (Quitar puntuación,
  Eliminar reseña, Eliminar comentario, Eliminar lista, Quitar del backlog, Quitar del Top 5, Quitar foto / Eliminar
  foto, Quitar banner, Siguiendo…): renaming one of those in either client means updating that section.
- What the texts promise, and the code that makes it true — change both together:
  - Account deletion (`api/users/delete-account`) is immediate, deletes everything listed on `/eliminar-cuenta`, unlinks
    `security_logs` (`user_id = NULL`), logs `account_deleted` **without** the old id, removes the avatar files
    (`removeAvatarFiles`, `src/lib/avatar-storage.js`) and revalidates the profile page.
  - Avatars: one file per user, `avatars/<id>.<jpg|png|webp>`. Uploading removes the other formats; removing the avatar
    only clears `avatar_url` once the files are gone (500 otherwise).
  - `security_logs` and `registration_attempts`: kept 12 months. `logSecurityEvent` purges older rows in ~1% of calls
    (`purgeExpiredSecurityData`, no cron).
- Push notifications (`/privacy` «Aplicación móvil → Notificaciones push», providers Expo and Google FCM with their
  transfer safeguards, retention «Token de notificaciones push»; `/cookies` app table row): keep them in sync with
  "Push notifications" above.
- If you add a new kind of personal data, a third-party service, a device permission or an email, update the privacy
  policy (and `docs/legal-drafts/06-google-play.md` for the app).
