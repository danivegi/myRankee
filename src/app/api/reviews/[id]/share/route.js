import pool from '@/lib/db';

export async function POST(request, { params }) {
  const { id: reviewId } = await params;
  try {
    await pool.query(
      'UPDATE reviews SET shares_count = shares_count + 1 WHERE id = $1',
      [reviewId]
    );
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: true }); // non-fatal
  }
}
