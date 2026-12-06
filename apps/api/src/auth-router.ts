import { createHash, randomInt, randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { Pool } from 'pg';

const cookieName = 'vk_session';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const normalizePhone = (value: unknown) =>
  typeof value === 'string' ? value.replace(/[\s()-]/g, '') : '';

export function createAuthRouter(pool: Pool, development = false) {
  const router = Router();
  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/auth/otp/start', async (request, response, next) => {
    try {
      const phone = normalizePhone(request.body?.phone);
      if (!/^\+?\d{10,15}$/.test(phone)) {
        response.status(400).json({ code: 'INVALID_PHONE' });
        return;
      }
      const user = await pool.query<{ id: string }>(
        'INSERT INTO users (id, phone) VALUES ($1, $2) ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone RETURNING id',
        [randomUUID(), phone],
      );
      const userId = user.rows[0]!.id;
      await pool.query(
        'INSERT INTO entitlements (id, user_id) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
        [randomUUID(), userId],
      );
      const code = String(randomInt(100000, 999999));
      await pool.query(
        'INSERT INTO otp_challenges (id, user_id, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval \'5 minutes\')',
        [randomUUID(), userId, hash(code)],
      );
      response.json({ challengeId: userId, ...(development ? { developmentCode: code } : {}) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/otp/verify', async (request, response, next) => {
    try {
      const challengeId = typeof request.body?.challengeId === 'string' ? request.body.challengeId : '';
      const code = typeof request.body?.code === 'string' ? request.body.code : '';
      const result = await pool.query<{ id: string; user_id: string }>(
        'SELECT id, user_id FROM otp_challenges WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL AND expires_at > now() AND attempts < 5 ORDER BY created_at DESC LIMIT 1',
        [challengeId, hash(code)],
      );
      const challenge = result.rows[0];
      if (!challenge) {
        response.status(401).json({ code: 'INVALID_OTP' });
        return;
      }
      await pool.query('UPDATE otp_challenges SET used_at = now() WHERE id = $1', [challenge.id]);
      const token = randomUUID() + randomUUID();
      await pool.query(
        'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval \'30 days\')',
        [randomUUID(), challenge.user_id, hash(token)],
      );
      response.cookie(cookieName, token, { httpOnly: true, sameSite: 'lax', secure: request.secure, maxAge: 30 * 24 * 60 * 60 * 1000, path: '/' });
      response.json({ status: 'authenticated' });
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/logout', async (request, response, next) => {
    try {
      const token = request.headers.cookie?.match(new RegExp(cookieName + '=([^;]+)'))?.[1];
      if (token) await pool.query('UPDATE sessions SET revoked_at = now() WHERE token_hash = $1', [hash(token)]);
      response.clearCookie(cookieName, { httpOnly: true, sameSite: 'lax', secure: request.secure, path: '/' });
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });
  return router;
}
