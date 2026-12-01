import { GET as getProfile } from '@/app/api/users/[username]/route';
import { GET as getRatings } from '@/app/api/users/[username]/ratings/route';
import { GET as getTopGames } from '@/app/api/users/[username]/top-games/route';
import { GET as getSocialLinks } from '@/app/api/users/[username]/social-links/route';
import ProfileClient from './ProfileClient';

/**
 * Public profile, rendered on the server: header (banner, avatar, name, bio, counts, social links), Top 5 and
 * the Juegos tab come in the HTML. The data comes from the same route handlers the client calls (same
 * shapes), anonymously; everything that depends on the viewer (follow/block state, owner tools, liked
 * reviews, achievement progress) and the other tabs load in ProfileClient after hydration.
 */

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
