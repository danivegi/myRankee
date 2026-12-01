import { GET as getProfile } from '@/app/api/users/[username]/route';
import { GET as getRatings } from '@/app/api/users/[username]/ratings/route';
import { GET as getTopGames } from '@/app/api/users/[username]/top-games/route';
import { GET as getSocialLinks } from '@/app/api/users/[username]/social-links/route';
import ProfileClient from './ProfileClient';

/**
 * Public profile, rendered on the server: header (banner, avatar, name, bio, counts, social links), Top 5 and
 * the Juegos tab come in the HTML. The data comes from the same route handlers the client calls (same
 * shapes), anonymously; everything that depends on the viewer (follow/block state, owner tools, liked
 * reviews, achievement progress) and the other tabs load in ProfileClient after hydration, which also
 * refreshes the public data.
 *
 * Static per username (ISR): rendered on the first visit, cached by the CDN and regenerated in the
 * background at most once a minute. Besides the faster first byte, it's what makes the page eligible for
 * the browser's back/forward cache: Next sends `no-store` for dynamic pages and Vercel doesn't let headers
 * from next.config / vercel.json / the proxy override a function's Cache-Control. Nothing here may read the
 * request (searchParams, headers, cookies): that would make the route dynamic again. ?tab= is read in the
 * browser (ProfileClient).
 */
export const revalidate = 60;

// No profile is built at deploy time (no database access from the build): each is rendered on demand.
export async function generateStaticParams() {
  return [];
}

async function call(handler, username, path) {
  const res = await handler(
    new Request(`https://myrankee.com/api/users/${encodeURIComponent(username)}${path}`),
    { params: Promise.resolve({ username }) }
  );
  return { ok: res.ok, status: res.status, data: res.ok ? await res.json() : null };
}

/** { profile, ratings, topGames, socialLinks } | { notFound: true } | null (client fetches everything). */
async function loadInitial(username) {
  try {
    const [profile, ratings, topGames, socialLinks] = await Promise.all([
      call(getProfile, username, ''),
      call(getRatings, username, '/ratings'),
      call(getTopGames, username, '/top-games'),
      call(getSocialLinks, username, '/social-links'),
    ]);
    if (profile.status === 404) return { notFound: true };
    if (!profile.ok || !ratings.ok || !topGames.ok || !socialLinks.ok) return null;
    return {
      profile: profile.data.user,
      ratings: ratings.data,
      topGames: topGames.data,
      socialLinks: socialLinks.data,
    };
  } catch {
    return null;
  }
}

export default async function UserProfilePage({ params }) {
  const { username } = await params;
  const initial = await loadInitial(username);
  // Keyed by user: going from one profile to another starts from that profile's server data.
  return <ProfileClient key={username.toLowerCase()} username={username} initial={initial} />;
}
