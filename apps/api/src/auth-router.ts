import { createHash, randomInt, randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { Pool } from 'pg';

const cookieName = 'vk_session';
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const normalizePhone = (value: unknown) =>
  typeof value === 'string' ? value.replace(/[\s()-]/g, '') : '';

export function createAuthRouter(pool: Pool, development = false) {
  const router = Router();
  router.use('/auth', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/auth/otp/start', async (request, response, next) => {
    try {
      if (!development) {
        response.status(503).json({ code: 'OTP_UNAVAILABLE' });
        return;
      }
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
      const challengeId = randomUUID();
      const code = String(randomInt(100000, 999999));
      await pool.query(
        "INSERT INTO otp_challenges (id, user_id, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '5 minutes')",
        [challengeId, userId, hash(code)],
      );
      response.json({ challengeId, developmentCode: code });
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/otp/verify', async (request, response, next) => {
    try {
      const challengeId =
        typeof request.body?.challengeId === 'string'
          ? request.body.challengeId
          : '';
      const code =
        typeof request.body?.code === 'string' ? request.body.code : '';
      if (
        !development ||
        !/^[0-9a-f-]{36}$/i.test(challengeId) ||
        !/^\d{6}$/.test(code)
      ) {
        response.status(401).json({ code: 'INVALID_OTP' });
        return;
      }
      const result = await pool.query<{
        id: string;
        user_id: string;
        valid: boolean;
      }>(
        `UPDATE otp_challenges SET attempts = attempts + 1,
          used_at = CASE WHEN code_hash = $2 THEN now() ELSE used_at END
         WHERE id::text = $1 AND used_at IS NULL AND expires_at > now() AND attempts < 5
         RETURNING id, user_id, code_hash = $2 AS valid`,
        [challengeId, hash(code)],
      );
      const challenge = result.rows[0];
      if (!challenge?.valid) {
        response.status(401).json({ code: 'INVALID_OTP' });
        return;
      }
      const token = randomUUID() + randomUUID();
      await pool.query(
        "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')",
        [randomUUID(), challenge.user_id, hash(token)],
      );
      response.cookie(cookieName, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: request.secure,
        maxAge: 30 * 24 * 60 * 60 * 1000,
        path: '/',
      });
      response.json({ status: 'authenticated' });
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/logout', async (request, response, next) => {
    try {
      const token = request.headers.cookie?.match(
        new RegExp(cookieName + '=([^;]+)'),
      )?.[1];
      if (token)
        await pool.query(
          'UPDATE sessions SET revoked_at = now() WHERE token_hash = $1',
          [hash(token)],
        );
      response.clearCookie(cookieName, {
        httpOnly: true,
        sameSite: 'lax',
        secure: request.secure,
        path: '/',
      });
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });
  return router;
}
