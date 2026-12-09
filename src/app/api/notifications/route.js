import { requireUser } from '@/lib/auth';
import { NO_CACHE_HEADERS, queryIGDBCached } from '@/lib/cache';
import pool from '@/lib/db';
import { blockedIdsFor } from '@/lib/blocks';

export async function GET(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  const hidden = await blockedIdsFor(user.id);

  const res = await pool.query(
    `SELECT n.id, n.type, n.read, n.entity_id, n.entity_name, n.created_at,
            u.username AS from_username, u.nombre AS from_nombre,
            u.apellido AS from_apellido, u.avatar_url AS from_avatar,
            a.code AS achievement_code,
            rv.id AS review_id
     FROM notifications n
     LEFT JOIN users u ON u.id = n.from_user_id
     LEFT JOIN achievements a ON a.id = n.entity_id AND n.type = 'achievement'
     -- like/comment: entity_id is the game; the recipient wrote the review (one per user and game)
     LEFT JOIN reviews rv ON n.type IN ('like', 'comment') AND rv.user_id = n.user_id AND rv.igdb_game_id = n.entity_id
     WHERE n.user_id = $1
       AND (n.from_user_id IS NULL OR n.from_user_id <> ALL($2::int[]))
     ORDER BY n.created_at DESC
     LIMIT 50`,
    [user.id, hidden]
  );

  // Batch-fetch game names from IGDB for like notifications that have no entity_name yet
  const missingGameIds = [...new Set(
    res.rows
      .filter(r => (r.type === 'like' || r.type === 'comment') && r.entity_id && !r.entity_name)
      .map(r => r.entity_id)
  )];

  const gameNames = {};
  if (missingGameIds.length > 0) {
    try {
      const games = await queryIGDBCached(
        'games',
        `fields id,name; where id = (${missingGameIds.join(',')}); limit ${missingGameIds.length};`
      );
      for (const g of games) gameNames[g.id] = g.name;
    } catch { /* non-fatal — display without game name */ }
  }

  const notifications = res.rows.map(row => ({
    id: row.id,
    type: row.type,
    read: row.read,
    entity_id: row.entity_id,
    entity_name: row.entity_name
      ?? ((row.type === 'like' || row.type === 'comment') && row.entity_id ? (gameNames[row.entity_id] ?? null) : null),
    achievement_code: row.achievement_code ?? null,
    // like/comment: the review they're about (null once it's deleted) → /review/[id]
    review_id: row.review_id ?? null,
    created_at: row.created_at,
    from_user: row.from_username
      ? { username: row.from_username, nombre: row.from_nombre, apellido: row.from_apellido, avatar_url: row.from_avatar }
      : null,
  }));

  return Response.json(notifications, { headers: NO_CACHE_HEADERS });
}

export async function PUT(request) {
  const session = await requireUser(request);
  if (session.response) return session.response;
  const user = session.user;

  await pool.query(
    'UPDATE notifications SET read = TRUE WHERE user_id = $1',
    [user.id]
  );

  return Response.json({ ok: true });
}
