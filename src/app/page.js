import { loadFeatured } from '@/lib/discover-featured';
import HomeClient from './HomeClient';

// Static HTML regenerated in the background at most every 5 minutes (ISR), like the featured data's
// server cache: the first slide (title, synopsis, image) is in the HTML, so the browser discovers the
// LCP image from the <link rel=preload> in the <head> instead of after the JS and an API call.
export const revalidate = 300;

async function initialFeatured() {
  // `next build` prerenders this page: don't query the database, IGDB or DeepL from the build. The built
  // HTML falls back to fetching the slides on the client until the first background regeneration.
  if (process.env.NEXT_PHASE === 'phase-production-build') return null;
  // At runtime a failure THROWS on purpose: a regeneration that errors leaves the previously cached page in
  // place (the last good one, or at worst the build's), instead of caching a home without the hero for
  // five minutes. loadFeatured itself throws rather than returning an empty list.
  return loadFeatured();
}

export default async function HomePage() {
  return <HomeClient initialFeatured={await initialFeatured()} />;
}
