import { queryIGDB } from '@/lib/igdb';

const BASE = 'https://myrankee.com';
// Legal pages → their "Última actualización" date (update both together).
const LEGAL_UPDATED_AT = {
  '/privacy':         new Date('2026-12-17'),
  '/terms':           new Date('2026-12-03'),
  '/cookies':         new Date('2026-12-17'),
  '/eliminar-cuenta': new Date('2026-12-16'),
};

export default async function sitemap() {
  const staticRoutes = [
    { url: BASE,              lastModified: new Date(), changeFrequency: 'daily',   priority: 1   },
    { url: `${BASE}/lists`,   lastModified: new Date(), changeFrequency: 'daily',   priority: 0.8 },
    { url: `${BASE}/search`,  lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    // Legal pages: lastModified = their "Última actualización" date (update both together).
    ...Object.entries(LEGAL_UPDATED_AT).map(([path, lastModified]) => ({
      url:             `${BASE}${path}`,
      lastModified,
      changeFrequency: 'yearly',
      priority:        0.3,
    })),
  ];

  let gameRoutes = [];
  try {
    const games = await queryIGDB(
      'games',
      `fields id;
       where rating_count > 500 & cover != null;
       sort rating_count desc;
       limit 100;`
    );
    gameRoutes = games.map((g) => ({
      url:             `${BASE}/game/${g.id}`,
      lastModified:    new Date(),
      changeFrequency: 'weekly',
      priority:        0.6,
    }));
  } catch {
    // fail silently — static routes still returned
  }

  return [...staticRoutes, ...gameRoutes];
}
