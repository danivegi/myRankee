// SQL INJECTION PREVENTION CONVENTION:
// ALL queries MUST use parameterized placeholders ($1, $2, …).
// NEVER interpolate user-supplied values directly into query strings.
// Example — CORRECT:   pool.query('SELECT * FROM users WHERE id = $1', [id])
//            WRONG:    pool.query(`SELECT * FROM users WHERE id = ${id}`)
import { Pool } from 'pg';

// Every timestamp column is timestamptz (db/migrations/004-timestamptz.sql), which pg parses into a Date with
// its offset, so no custom type parser is needed. Don't select `timestamp without time zone` values (e.g.
// `x AT TIME ZONE 'UTC'`): pg would read them in the server's local time.

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export default pool;
