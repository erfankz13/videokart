import {
  createHash,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { Router } from 'express';
import type { Pool } from 'pg';

const cookieName = 'vk_session';
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const normalizePhone = (value: unknown) =>
  typeof value === 'string' ? value.replace(/[\s()-]/g, '') : '';
const demoAttempts = new Map<string, { count: number; resetAt: number }>();

function allowedDemoAttempt(key: string) {
  const now = Date.now();
  const current = demoAttempts.get(key);
  if (!current || current.resetAt <= now) {
    demoAttempts.set(key, { count: 1, resetAt: now + 15 * 60_000 });
    return true;
  }
  if (current.count >= 5) return false;
  current.count += 1;
  return true;
}

export function createAuthRouter(
  pool: Pool,
  development = false,
  demoCode?: string,
  demoPhone?: string,
) {
  const router = Router();
  router.use('/auth', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/auth/methods', (_request, response) => {
    response.json({
      otp: development,
      demo: Boolean(
        demoCode &&
        demoCode.length >= 16 &&
        demoPhone &&
        /^\d{10,15}$/.test(demoPhone),
      ),
    });
  });

  async function createSession(
    userId: string,
    request: import('express').Request,
    response: import('express').Response,
  ) {
    const token = randomUUID() + randomUUID();
    await pool.query(
      "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')",
      [randomUUID(), userId, hash(token)],
    );
    response.cookie(cookieName, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: request.secure,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });
    response.json({ status: 'authenticated' });
  }

  router.post('/auth/demo/login', async (request, response, next) => {
    try {
      const ip = request.ip || 'unknown';
      if (!allowedDemoAttempt(ip)) {
        response.status(429).json({ code: 'DEMO_LOGIN_RATE_LIMITED' });
        return;
      }
      const supplied =
        typeof request.body?.code === 'string' ? request.body.code : '';
      if (
        !demoCode ||
        demoCode.length < 16 ||
        !demoPhone ||
        !/^\d{10,15}$/.test(demoPhone) ||
        supplied.length > 128 ||
        !timingSafeEqual(
          Buffer.from(hash(supplied)),
          Buffer.from(hash(demoCode)),
        )
      ) {
        response.status(401).json({ code: 'INVALID_DEMO_CODE' });
        return;
      }
      const user = await pool.query<{ id: string }>(
        'INSERT INTO users (id, phone, is_demo) VALUES ($1, $2, true) ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone WHERE users.is_demo = true RETURNING id',
        [randomUUID(), demoPhone],
      );
      if (!user.rows[0]) {
        response.status(409).json({ code: 'DEMO_ACCOUNT_CONFLICT' });
        return;
      }
      const userId = user.rows[0].id;
      await pool.query(
        "INSERT INTO entitlements (id, user_id, plan, allowance, used, expires_at) VALUES ($1, $2, 'pro', 200, 0, now() + interval '90 days') ON CONFLICT (user_id) DO NOTHING",
        [randomUUID(), userId],
      );
      await createSession(userId, request, response);
    } catch (error) {
      next(error);
    }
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
      const result = await pool.query<{ user_id: string; valid: boolean }>(
        `UPDATE otp_challenges SET attempts = attempts + 1,
          used_at = CASE WHEN code_hash = $2 THEN now() ELSE used_at END
         WHERE id::text = $1 AND used_at IS NULL AND expires_at > now() AND attempts < 5
         RETURNING user_id, code_hash = $2 AS valid`,
        [challengeId, hash(code)],
      );
      const challenge = result.rows[0];
      if (!challenge?.valid) {
        response.status(401).json({ code: 'INVALID_OTP' });
        return;
      }
      await createSession(challenge.user_id, request, response);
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
