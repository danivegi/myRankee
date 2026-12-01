import { loadFeatured } from '@/lib/discover-featured';

export async function GET() {
  const result = await loadFeatured();
  if (!result.length)
    return Response.json({ error: 'No featured games found' }, { status: 404 });
  return Response.json(result, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600' },
  });
}
