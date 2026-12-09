/**
 * Sending visitors to /login and back. The login page returns to `next` after signing in (it only accepts paths on
 * this site, see `safeNext`). The register page hands `next` on to its links to /login, and login to /register.
 *
 * - A page that can't be shown without a session (Ajustes, admin): `redirectToLogin` REPLACES it in the history, so
 *   Back doesn't land on it again (it would redirect again: the "stuck Back button").
 * - An action on a public page (like, comment, follow, report): `goToLogin` PUSHES /login, so Back returns to the
 *   page the visitor was reading.
 */

/** Sign-in pages: never a `next` (login would come back to a form, or to a link that was already used). */
const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

export function isAuthPage(pathname) {
  return AUTH_PAGES.includes(pathname);
}

/** Where to go after signing in: `next` when it's a path on this site (never another origin, nor /login), else Inicio. */
export function safeNext(next) {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  if (next === '/login' || next.startsWith('/login?') || next.startsWith('/login#')) return '/';
  return next;
}

/** The page the visitor is on (path + query + hash). Never a sign-in page. */
export function currentPath() {
  if (typeof window === 'undefined') return '/';
  const { pathname, search, hash } = window.location;
  if (isAuthPage(pathname)) return '/';
  return `${pathname}${search}${hash}`;
}

/** `/login?next=<path>` (+ extra query params, e.g. `{ expired: 'true' }`). */
export function loginUrl(next = currentPath(), extra = {}) {
  const params = new URLSearchParams({ ...extra, next });
  return `/login?${params}`;
}

/** `/register?next=<path>`: the register page hands `next` on to its links to /login. */
export function registerUrl(next = currentPath()) {
  return `/register?${new URLSearchParams({ next })}`;
}

/** This page needs a session: replace it with the login page (Back doesn't come back here). */
export function redirectToLogin(router, next = currentPath(), extra = {}) {
  router.replace(loginUrl(next, extra));
}

/** This action needs a session: open the login page (Back returns to this page). */
export function goToLogin(router, next = currentPath()) {
  router.push(loginUrl(next));
}
