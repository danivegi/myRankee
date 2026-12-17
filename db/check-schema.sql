-- Read-only check: lists everything the code needs that the database does NOT have.
-- Run in the Supabase SQL editor. Empty result = OK. It only reads the catalogs (no writes, no locks).
--
-- Keep in sync with db/schema.sql when a migration adds a table, column, index or unique key.

WITH needed_columns (tbl, col) AS (VALUES
  ('users','id'),('users','nombre'),('users','apellido'),('users','username'),('users','email'),
  ('users','password_hash'),('users','avatar_url'),('users','bio'),('users','banner_url'),
  ('users','banner_position'),('users','created_at'),('users','email_verified'),('users','terms_accepted_at'),
  ('users','age_confirmed'),('users','is_admin'),('users','is_suspended'),('users','suspended_reason'),
  ('users','token_version'),
  ('email_verifications','user_id'),('email_verifications','token'),('email_verifications','expires_at'),
  ('email_verifications','used'),('email_verifications','created_at'),
  ('password_resets','user_id'),('password_resets','token'),('password_resets','expires_at'),
  ('password_resets','used'),('password_resets','created_at'),
  ('email_changes','user_id'),('email_changes','new_email'),('email_changes','token_hash'),
  ('email_changes','expires_at'),('email_changes','used'),('email_changes','used_at'),('email_changes','created_at'),
  ('login_attempts','email'),('login_attempts','ip_address'),('login_attempts','successful'),('login_attempts','attempted_at'),
  ('security_logs','user_id'),('security_logs','event_type'),('security_logs','ip_address'),
  ('security_logs','user_agent'),('security_logs','metadata'),('security_logs','created_at'),
  ('registration_attempts','ip_address'),('registration_attempts','email'),('registration_attempts','successful'),
  ('registration_attempts','created_at'),
  ('ratings','id'),('ratings','user_id'),('ratings','igdb_game_id'),('ratings','score'),('ratings','created_at'),('ratings','updated_at'),
  ('reviews','id'),('reviews','user_id'),('reviews','igdb_game_id'),('reviews','content'),('reviews','created_at'),
  ('reviews','updated_at'),('reviews','comments_count'),('reviews','shares_count'),
  ('review_likes','user_id'),('review_likes','review_id'),
  ('review_comments','id'),('review_comments','review_id'),('review_comments','user_id'),('review_comments','content'),
  ('review_comments','created_at'),
  ('backlog','user_id'),('backlog','igdb_game_id'),('backlog','status'),('backlog','updated_at'),
  ('favorite_games','user_id'),('favorite_games','igdb_game_id'),('favorite_games','created_at'),
  ('favorite_games_top','user_id'),('favorite_games_top','igdb_game_id'),('favorite_games_top','position'),
  ('activity','id'),('activity','user_id'),('activity','igdb_game_id'),('activity','type'),('activity','metadata'),
  ('activity','created_at'),
  ('game_translations','igdb_game_id'),('game_translations','summary_es'),('game_translations','summary_original'),
  ('game_translations','translated_at'),
  ('follows','follower_id'),('follows','followed_id'),('follows','created_at'),
  ('user_blocks','blocker_id'),('user_blocks','blocked_id'),('user_blocks','created_at'),
  ('user_social_links','user_id'),('user_social_links','platform'),('user_social_links','url'),
  ('lists','id'),('lists','user_id'),('lists','title'),('lists','description'),('lists','is_public'),
  ('lists','followers_count'),('lists','created_at'),('lists','updated_at'),
  ('list_games','list_id'),('list_games','igdb_game_id'),('list_games','added_at'),
  ('list_followers','user_id'),('list_followers','list_id'),('list_followers','created_at'),
  ('notifications','id'),('notifications','user_id'),('notifications','from_user_id'),('notifications','type'),
  ('notifications','read'),('notifications','entity_id'),('notifications','entity_name'),('notifications','created_at'),
  ('user_notification_preferences','user_id'),('user_notification_preferences','preferences'),
  ('user_notification_preferences','updated_at'),
  ('achievements','id'),('achievements','code'),('achievements','title'),('achievements','description'),
  ('achievements','tier'),('achievements','requirement_type'),
  ('achievements','requirement_value'),('achievements','is_secret'),
  ('user_achievements','user_id'),('user_achievements','achievement_id'),('user_achievements','unlocked_at'),
  ('reports','id'),('reports','reporter_id'),('reports','target_type'),('reports','target_id'),('reports','reason'),
  ('reports','description'),('reports','status'),('reports','reviewed_by'),('reports','reviewed_at'),
  ('reports','action_taken'),('reports','created_at'),
  ('rate_limits','key'),('rate_limits','window_start'),('rate_limits','count'),
  ('push_tokens','id'),('push_tokens','user_id'),('push_tokens','token'),('push_tokens','platform'),
  ('push_tokens','created_at'),('push_tokens','last_seen_at'),
  ('push_tickets','ticket_id'),('push_tickets','token'),('push_tickets','created_at')
),
-- Unique keys the code relies on (ON CONFLICT targets and 23505 handling), as sorted column lists.
needed_unique (tbl, cols) AS (VALUES
  ('users','{username}'),('users','{email}'),
  ('ratings','{igdb_game_id,user_id}'),('reviews','{igdb_game_id,user_id}'),('backlog','{igdb_game_id,user_id}'),
  ('favorite_games','{igdb_game_id,user_id}'),('favorite_games_top','{position,user_id}'),
  ('review_likes','{review_id,user_id}'),('follows','{followed_id,follower_id}'),
  ('user_blocks','{blocked_id,blocker_id}'),('user_social_links','{platform,user_id}'),
  ('list_games','{igdb_game_id,list_id}'),('list_followers','{list_id,user_id}'),
  ('user_notification_preferences','{user_id}'),('game_translations','{igdb_game_id}'),
  ('achievements','{code}'),('user_achievements','{achievement_id,user_id}'),
  ('email_changes','{token_hash}'),('email_verifications','{token}'),('password_resets','{token}'),
  ('rate_limits','{key,window_start}'),
  ('push_tokens','{token}'),('push_tickets','{ticket_id}')
),
needed_indexes (idx) AS (VALUES
  ('idx_email_changes_user'),('idx_login_attempts_email'),('idx_login_attempts_ip'),
  ('idx_security_logs_user'),('idx_security_logs_event'),('idx_reg_attempts_ip'),
  ('idx_ratings_game'),('idx_ratings_updated'),('idx_reviews_game_created'),('idx_review_likes_review'),
  ('idx_review_comments_review_created'),('idx_backlog_game'),('idx_user_blocks_blocked'),
  ('idx_lists_user'),('idx_list_games_game'),('idx_list_followers_list_created'),
  ('notifications_toggle_unique'),('idx_reports_status'),('reports_pending_unique'),
  ('idx_rate_limits_window_start'),('idx_push_tokens_user'),('idx_push_tickets_created')
),
-- Tables created with row level security enabled (no policies; the server's role bypasses it).
needed_rls (tbl) AS (VALUES ('push_tokens'),('push_tickets')),
existing_unique AS (
  SELECT c.relname AS tbl,
         (SELECT array_agg(a.attname::text ORDER BY a.attname::text)
            FROM unnest(i.indkey) k JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k) AS cols
  FROM pg_index i
  JOIN pg_class c ON c.oid = i.indrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND i.indisunique AND i.indpred IS NULL AND i.indisvalid
)
SELECT 'missing table'  AS problem, t.tbl AS object
FROM (SELECT DISTINCT tbl FROM needed_columns) t
WHERE NOT EXISTS (SELECT 1 FROM information_schema.tables x WHERE x.table_schema = 'public' AND x.table_name = t.tbl)
UNION ALL
SELECT 'missing column', nc.tbl || '.' || nc.col
FROM needed_columns nc
WHERE EXISTS (SELECT 1 FROM information_schema.tables x WHERE x.table_schema = 'public' AND x.table_name = nc.tbl)
  AND NOT EXISTS (SELECT 1 FROM information_schema.columns x
                  WHERE x.table_schema = 'public' AND x.table_name = nc.tbl AND x.column_name = nc.col)
UNION ALL
SELECT 'missing unique key', nu.tbl || ' (' || array_to_string(nu.cols::text[], ', ') || ')'
FROM needed_unique nu
WHERE NOT EXISTS (SELECT 1 FROM existing_unique eu WHERE eu.tbl = nu.tbl AND eu.cols = nu.cols::text[])
UNION ALL
SELECT 'missing index', ni.idx
FROM needed_indexes ni
WHERE NOT EXISTS (SELECT 1 FROM pg_indexes x WHERE x.schemaname = 'public' AND x.indexname = ni.idx)
UNION ALL
SELECT 'row level security disabled', nr.tbl
FROM needed_rls nr
JOIN pg_class c ON c.relname = nr.tbl
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
WHERE NOT c.relrowsecurity
UNION ALL
-- A failed CREATE INDEX CONCURRENTLY leaves the index behind marked INVALID: it exists but isn't used or
-- enforced (and IF NOT EXISTS would then skip re-creating it). Drop it and create it again.
SELECT 'invalid index (DROP INDEX CONCURRENTLY + create again)', c.relname::text
FROM pg_index i
JOIN pg_class c ON c.oid = i.indexrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND NOT i.indisvalid
UNION ALL
-- Every timestamp must be timestamptz (db/migrations/004-timestamptz.sql). The legacy _deprecated_ ones don't count.
SELECT 'timestamp without time zone (run 004-timestamptz.sql)', table_name || '.' || column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND data_type = 'timestamp without time zone'
  AND table_name NOT LIKE '\_deprecated\_%' AND column_name NOT LIKE '\_deprecated\_%'
  AND (table_name, column_name) NOT IN (('followers', 'created_at'), ('notification_preferences', 'updated_at'),
                                        ('users', 'updated_at'), ('review_comments', 'updated_at'))
UNION ALL
-- Legacy objects still under their old names: run db/migrations/003-deprecate-legacy.sql (block 5, step 7).
-- After 2026-12-30 they're dropped; then their _deprecated_ names should be gone too.
SELECT 'legacy object still in use (rename to _deprecated_)', t.table_name || COALESCE('.' || c.column_name, '')
FROM (VALUES ('followers', NULL), ('notification_preferences', NULL), ('achievements', 'icon'),
             ('reviews', 'likes_count'), ('users', 'updated_at'), ('review_comments', 'updated_at'))
     AS t(table_name, column_name)
LEFT JOIN information_schema.columns c
  ON c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name = t.column_name
WHERE (t.column_name IS NULL AND EXISTS (SELECT 1 FROM information_schema.tables x
                                         WHERE x.table_schema = 'public' AND x.table_name = t.table_name))
   OR c.column_name IS NOT NULL
ORDER BY 1, 2;
