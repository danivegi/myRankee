import pool from './db';

// Fire-and-forget security event logger — never throws.
export function logSecurityEvent({ userId = null, eventType, ip = null, userAgent = null, metadata = {} }) {
  pool.query(
    `INSERT INTO security_logs (user_id, event_type, ip_address, user_agent, metadata)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, eventType, ip, userAgent, JSON.stringify(metadata)]
  ).catch((e) => console.error('[security_log]', e.message));
}
