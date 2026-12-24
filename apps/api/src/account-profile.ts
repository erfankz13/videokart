import type { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { makePasswordHash, validPassword } from './password.ts';

const name = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((value) => /\p{L}/u.test(value) && !/[\p{Cc}]/u.test(value));
const profileSchema = z.object({
  firstName: name,
  lastName: name,
  email: z.string().trim().max(254).pipe(z.email()),
});
const profileFields = `phone, first_name AS "firstName", last_name AS "lastName",
  email, password_hash IS NOT NULL AS "hasPassword"`;
const recentOtp = `s.otp_verified_at > now() - interval '10 minutes'
  AND s.revoked_at IS NULL AND s.expires_at > now()`;

export function mountAccountProfile(router: Router, pool: Pool) {
  router.get('/account/profile', async (_request, response) => {
    const result = await pool.query(
      `SELECT ${profileFields}, COALESCE(${recentOtp}, false) AS "canSetPassword"
       FROM users u JOIN sessions s ON s.user_id = u.id
       WHERE u.id = $1 AND s.id = $2 AND u.is_demo = false`,
      [response.locals.userId, response.locals.sessionId],
    );
    response.json({ profile: result.rows[0] ?? null });
  });

  router.post('/account/profile', async (request, response) => {
    const profile = profileSchema.safeParse(request.body);
    if (!profile.success) {
      response.status(400).json({ code: 'INVALID_PROFILE' });
      return;
    }
    const { firstName, lastName, email } = profile.data;
    const result = await pool.query(
      `UPDATE users SET first_name = $2, last_name = $3, email = $4
       WHERE id = $1 AND is_demo = false RETURNING ${profileFields}`,
      [response.locals.userId, firstName, lastName, email],
    );
    if (!result.rows[0]) {
      response.status(403).json({ code: 'PROFILE_UNAVAILABLE' });
      return;
    }
    response.json({ profile: result.rows[0] });
  });

  router.post('/account/password', async (request, response) => {
    const password: unknown = request.body?.password;
    if (!validPassword(password)) {
      response.status(400).json({ code: 'INVALID_PASSWORD' });
      return;
    }
    const session = [response.locals.userId, response.locals.sessionId];
    const eligible = `SELECT u.id FROM users u JOIN sessions s ON s.user_id = u.id
       WHERE u.id = $1 AND s.id = $2 AND u.is_demo = false AND ${recentOtp}
       AND u.first_name IS NOT NULL AND u.last_name IS NOT NULL AND u.email IS NOT NULL`;
    const check = await pool.query(eligible, session);
    if (!check.rows[0]) {
      response.status(403).json({ code: 'PASSWORD_SETUP_REQUIRED' });
      return;
    }

    const passwordHash = await makePasswordHash(password);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query(
        eligible + ' FOR UPDATE OF u, s',
        session,
      );
      if (!current.rows[0]) {
        await client.query('ROLLBACK');
        response.status(403).json({ code: 'PASSWORD_SETUP_REQUIRED' });
        return;
      }
      await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [
        session[0],
        passwordHash,
      ]);
      await client.query(
        'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL',
        session,
      );
      await client.query('COMMIT');
      response.status(204).end();
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  });
}
