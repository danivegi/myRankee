import { NextResponse } from 'next/server';
import { MOBILE_CLIENT_HEADER } from '@/lib/client-header';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Override via ALLOWED_ORIGINS env var (comma-separated) in Vercel for zero-deploy domain changes.
const ALLOWED_ORIGINS = new Set(
  process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
    : [
        'http://localhost:3000',
        'http://localhost:3001',
        'https://myrankee.vercel.app',
        'https://myrankee.com',
        'https://www.myrankee.com',
      ]
);

// Game and profile pages render per request, and Next marks dynamic HTML (and its RSC payloads)
// `private, no-cache, no-store`. no-store keeps a page out of the browser's back/forward cache, so going
// back re-downloads and re-renders it. These pages hold no personal data (the session token lives in
// localStorage and is sent by client fetches, never with the page request), so `no-cache` is enough:
// still `private` (no CDN copy) and revalidated on every normal load, but bfcache-eligible.
// Next only sets Cache-Control when the response doesn't have one yet (send-payload.js).
const PAGE_CACHE_CONTROL = 'private, no-cache, max-age=0, must-revalidate';
const DYNAMIC_PAGE = /^\/(game\/\d+|user\/(?!edit$)[^/]+)\/?$/;

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const method = request.method;

  if (DYNAMIC_PAGE.test(pathname)) {
    const res = NextResponse.next();
    res.headers.set('Cache-Control', PAGE_CACHE_CONTROL);
    return res;
  }

  if (!pathname.startsWith('/api/') || SAFE_METHODS.has(method)) {
    return NextResponse.next();
  }

  const origin = request.headers.get('origin');

  // Browsers always send Origin on non-GET requests: it must be one of ours.
  // No Origin means a non-browser client: only the native app is let through.
  const allowed = origin
    ? ALLOWED_ORIGINS.has(origin)
    : request.headers.get(MOBILE_CLIENT_HEADER.name) === MOBILE_CLIENT_HEADER.value;

  if (!allowed) {
    return NextResponse.json(
      { error: 'Solicitud no permitida' },
      { status: 403 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/:path*', '/game/:id', '/user/:username'],
};
