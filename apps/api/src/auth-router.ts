import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import type { Pool } from 'pg';
import { matchesPassword } from './password.ts';
import { createRateLimiter, hash } from './auth-rate-limits.ts';
import { normalizePhone, phoneCandidates } from './phone.ts';
import { mountSmsOtp } from './sms-otp.ts';
import type { SmsOtpOptions } from './sms-provider.ts';
import { testRegistrationAvailable } from './test-registration.ts';

const cookieName = 'vk_session';
const demoAttempts = new Map<string, { count: number; resetAt: number }>();

function sendSession(token: string, request: Request, response: Response) {
  response.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.secure || request.hostname === 'videokart.ir',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  response.json({ status: 'authenticated' });
}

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
  smsOtp?: SmsOtpOptions,
  testRegistrationPhone?: string,
) {
  const router = Router();
  const testRegistrationEnabled = testRegistrationAvailable(
    smsOtp,
    testRegistrationPhone,
    demoCode,
  );
  const allowAttempt = createRateLimiter(pool);
  router.use('/auth', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/auth/methods', (_request, response) => {
    response.json({
      otp: development || Boolean(smsOtp),
      password: true,
      testRegistration: testRegistrationEnabled,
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
    request: Request,
    response: Response,
    otpVerified = false,
  ) {
    const token = randomUUID() + randomUUID();
    await pool.query(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at, otp_verified_at)
       VALUES ($1, $2, $3, now() + interval '30 days', CASE WHEN $4::boolean THEN now() END)`,
      [randomUUID(), userId, hash(token), otpVerified],
    );
    sendSession(token, request, response);
  }

  router.post('/auth/password/login', async (request, response, next) => {
    const phone = normalizePhone(request.body?.phone);
    const password: unknown = request.body?.password;
    if (
      !/^\+?\d{10,15}$/.test(phone) ||
      typeof password !== 'string' ||
      password.length > 128
    ) {
      response.status(401).json({ code: 'INVALID_LOGIN' });
      return;
    }

    if (demoPhone && phone === demoPhone && demoCode && password.length >= 16) {
      await instructorLogin(request, response, next, password);
      return;
    }
    const candidates = phoneCandidates(phone);
    if (!(await allowAttempt('ip:' + hash(request.ip ?? 'unknown'), 30))) {
      response.status(429).json({ code: 'LOGIN_RATE_LIMITED' });
      return;
    }
    if (!(await allowAttempt('phone:' + hash(candidates[0]!), 8))) {
      response.status(429).json({ code: 'LOGIN_RATE_LIMITED' });
      return;
    }
    const result = await pool.query<{
      id: string;
      password_hash: string | null;
    }>(
      'SELECT id, password_hash FROM users WHERE phone = ANY($1::text[]) AND is_demo = false AND (NOT is_test OR $2)',
      [candidates, testRegistrationEnabled],
    );
    const user = result.rows.length === 1 ? result.rows[0] : undefined;
    const valid = await matchesPassword(password, user?.password_hash);
    if (!valid || !user?.password_hash) {
      response.status(401).json({ code: 'INVALID_LOGIN' });
      return;
    }

    const token = randomUUID() + randomUUID();
    const session = await pool.query(
      `WITH verified_user AS (
        SELECT id FROM users WHERE id = $2 AND password_hash = $4 AND is_demo = false FOR UPDATE
      )
      INSERT INTO sessions (id, user_id, token_hash, expires_at)
      SELECT $1, id, $3, now() + interval '30 days' FROM verified_user
      RETURNING id`,
      [randomUUID(), user.id, hash(token), user.password_hash],
    );
    if (!session.rows[0]) {
      response.status(401).json({ code: 'INVALID_LOGIN' });
      return;
    }
    sendSession(token, request, response);
  });

  async function instructorLogin(
    request: Request,
    response: Response,
    next: NextFunction,
    supplied: string,
  ) {
    try {
      const ip = request.ip || 'unknown';
      if (!allowedDemoAttempt(ip)) {
        response.status(429).json({ code: 'DEMO_LOGIN_RATE_LIMITED' });
        return;
      }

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
  }

  router.post('/auth/demo/login', (request, response, next) =>
    instructorLogin(
      request,
      response,
      next,
      typeof request.body?.code === 'string' ? request.body.code : '',
    ),
  );

  router.post('/auth/test-registration', async (request, response) => {
    if (!testRegistrationEnabled) {
      response.status(503).json({ code: 'OTP_UNAVAILABLE' });
      return;
    }
    if (!allowedDemoAttempt(request.ip || 'unknown')) {
      response.status(429).json({ code: 'DEMO_LOGIN_RATE_LIMITED' });
      return;
    }
    const supplied: unknown = request.body?.code;
    if (
      typeof supplied !== 'string' ||
      supplied.length > 128 ||
      !timingSafeEqual(
        Buffer.from(hash(supplied)),
        Buffer.from(hash(demoCode!)),
      )
    ) {
      response.status(401).json({ code: 'INVALID_DEMO_CODE' });
      return;
    }
    const user = await pool.query<{ id: string }>(
      'INSERT INTO users (id, phone, is_test) VALUES ($1, $2, true) ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone WHERE users.is_test = true AND users.is_demo = false RETURNING id',
      [randomUUID(), testRegistrationPhone],
    );
    if (!user.rows[0]) {
      response.status(409).json({ code: 'DEMO_ACCOUNT_CONFLICT' });
      return;
    }
    const userId = user.rows[0].id;
    await pool.query(
      'INSERT INTO entitlements (id, user_id) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
      [randomUUID(), userId],
    );
    await createSession(userId, request, response, true);
  });

  if (smsOtp) mountSmsOtp(router, pool, smsOtp, createSession);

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
        'INSERT INTO users (id, phone) VALUES ($1, $2) ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone WHERE users.is_demo = false RETURNING id',
        [randomUUID(), phone],
      );
      if (!user.rows[0]) {
        response.status(400).json({ code: 'INVALID_PHONE' });
        return;
      }
      const userId = user.rows[0].id;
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
      await createSession(challenge.user_id, request, response, true);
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
        secure: request.secure || request.hostname === 'videokart.ir',
        path: '/',
      });
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });
  return router;
}
