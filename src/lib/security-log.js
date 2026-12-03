import pool from './db';

// The privacy policy promises 12 months for security logs and registration attempts (/privacy#retencion,
// /eliminar-cuenta). There's no cron: ~1 logged event in 100 deletes the expired rows of both tables.
const RETENTION = '12 months';
const PURGE_PROBABILITY = 0.01;

export function purgeExpiredSecurityData() {
  return Promise.all([
    pool.query(`DELETE FROM security_logs WHERE created_at < NOW() - INTERVAL '${RETENTION}'`),
    pool.query(`DELETE FROM registration_attempts WHERE created_at < NOW() - INTERVAL '${RETENTION}'`),
  ]).catch((e) => console.error('[security_log] purge failed:', e.message));
}

// Fire-and-forget security event logger — never throws.
export function logSecurityEvent({ userId = null, eventType, ip = null, userAgent = null, metadata = {} }) {
  pool.query(
    `INSERT INTO security_logs (user_id, event_type, ip_address, user_agent, metadata)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, eventType, ip, userAgent, JSON.stringify(metadata)]
  ).catch((e) => console.error('[security_log]', e.message));

  if (Math.random() < PURGE_PROBABILITY) purgeExpiredSecurityData();
}
