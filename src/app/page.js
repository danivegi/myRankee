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
  try {
    const featured = await loadFeatured();
    return featured.length ? featured : null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  return <HomeClient initialFeatured={await initialFeatured()} />;
}
