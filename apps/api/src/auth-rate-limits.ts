import { createHash } from 'node:crypto';
import type { Pool } from 'pg';

export const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export function createRateLimiter(pool: Pool) {
  let nextCleanup = 0;
  return async function allowAttempt(
    key: string,
    limit: number,
    seconds = 15 * 60,
  ) {
    if (Date.now() >= nextCleanup) {
      await pool.query(
        'DELETE FROM password_login_limits WHERE expires_at <= now()',
      );
      nextCleanup = Date.now() + 15 * 60_000;
    }
    const result = await pool.query(
      `INSERT INTO password_login_limits (key, attempts, expires_at)
       VALUES ($1, 1, now() + make_interval(secs => $3))
       ON CONFLICT (key) DO UPDATE SET
         attempts = CASE WHEN password_login_limits.expires_at <= now() THEN 1 ELSE password_login_limits.attempts + 1 END,
         expires_at = CASE WHEN password_login_limits.expires_at <= now() THEN EXCLUDED.expires_at ELSE password_login_limits.expires_at END
       WHERE password_login_limits.expires_at <= now() OR password_login_limits.attempts < $2
       RETURNING attempts`,
      [key, limit, seconds],
    );
    return result.rows.length > 0;
  };
}
