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
  `sizes`. Avatars / local images keep plain next/image. Only the LCP image gets `preload` (+ `fetchPriority="high"`).
- Home (`page.js` server, ISR 5 min) renders the first featured slide in the HTML; `HomeClient` only loads the
  carousel image that's showing (+ the next one once the first has loaded). The build never queries the DB
  (`NEXT_PHASE` guard).
- Profile (`user/[username]/page.js`): the public header, Top 5 and Juegos tab are rendered on the server from the
  same route handlers (anonymous); viewer-dependent parts load in `ProfileClient`. Estadísticas (recharts) and the
  share/report modals are `next/dynamic` chunks. Tab changes update the URL with `history.replaceState` (no server
  round trip).
- Back/forward cache: `src/proxy.js` sends `private, no-cache` (not Next's `no-store`) for `/game/:id` and
  `/user/:username`; API responses must not use `no-store` either (use `private, no-cache, max-age=0,
  must-revalidate`).
- CSS is inlined (`experimental.inlineCss`). Fonts: Inter (body), Anton (titles), Geist Mono (`font-mono`).
