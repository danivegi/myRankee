@AGENTS.md

## Profile banner position (shared with the mobile app)

- `users.banner_position` is an integer 0–100 with ONE meaning: CSS `object-position` Y (X centered) of an
  `object-fit: cover` image — 0 = show the top of the image, 50 = the centre, 100 = the bottom.
- Render: `objectPosition: \`50% ${banner_position}%\`` (profile, Ajustes previews). Editor: `BannerPositioner`
  (drag down = show more of the top = smaller value; pixels → % via the image's real size).
- Always position/render the UNCROPPED image: the web uses `t_original` (the app uses `t_1080p`, same aspect).
  Never a `t_screenshot_*` size for banners: IGDB makes those by cropping to 16:9, so the same value would show
  other rows (this was the "inverted banner" bug between app and web).
- `PUT /api/users/banner` clamps to 0–100; 0 is valid (don't use `|| 50`).
- Look (`src/lib/banner-style.js`): phones 4:1 (like the app), desktop 9:2 capped at 360px; fade `BANNER_FADE` keeps the
  top half clear and fades only the lower part. The profile, the Ajustes preview and `BannerPositioner` all use them,
  so previews match the profile.
