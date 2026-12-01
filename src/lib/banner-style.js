/**
 * Profile banner look, shared by the profile header, the Ajustes preview and the drag editor so the
 * previews show exactly what the profile will.
 *
 * Fade: the image stays fully clear over the top half and only the lower part fades into the page
 * (#0A0A0A) — eased (25% → 65% → solid at the very bottom) so there's no visible band, and enough to blend
 * under the overlapping avatar on light images. The name, username and stats sit below the banner, so
 * their contrast doesn't depend on it. (The app's fade: transparent at 15% → solid at the bottom.)
 */
export const BANNER_FADE =
  'linear-gradient(to bottom, rgba(10,10,10,0) 0%, rgba(10,10,10,0) 50%, rgba(10,10,10,0.25) 66%, rgba(10,10,10,0.65) 84%, #0A0A0A 100%)';

/** Desktop (md+) banner ratio; phones use 4:1 like the app. Keep in sync with the profile's Tailwind classes. */
export const BANNER_DESKTOP_ASPECT = '9 / 2';
