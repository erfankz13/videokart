import { createHmac, randomInt, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { Request, Response, Router } from 'express';
import { createRateLimiter, hash } from './auth-rate-limits.ts';
import { iranianMobile, phoneCandidates } from './phone.ts';
import type { SmsOtpOptions } from './sms-provider.ts';

export function mountSmsOtp(
  router: Router,
  pool: Pool,
  options: SmsOtpOptions,
  createSession: (
    userId: string,
    request: Request,
    response: Response,
    otpVerified: boolean,
  ) => Promise<void>,
) {
  const allowAttempt = createRateLimiter(pool);
  const codeHash = (challengeId: string, code: string) =>
    createHmac('sha256', options.secret)
      .update(challengeId + ':' + code)
      .digest('hex');
  let nextCleanup = 0;

  router.post('/auth/otp/start', async (request, response) => {
    const phone = iranianMobile(request.body?.phone);
    if (!phone) {
      response.status(400).json({ code: 'INVALID_PHONE' });
      return;
    }
    if (
      !(await allowAttempt('sms:ip:' + hash(request.ip ?? 'unknown'), 10)) ||
      !(await allowAttempt('sms:phone:' + hash(phone), 3))
    ) {
      response.status(429).json({ code: 'OTP_RATE_LIMITED' });
      return;
    }
    if (Date.now() >= nextCleanup) {
      await pool.query(
        "DELETE FROM sms_otp_challenges WHERE expires_at < now() - interval '1 day'",
      );
      nextCleanup = Date.now() + 15 * 60_000;
    }

    const challengeId = randomUUID();
    const code = String(randomInt(100000, 1000000));
    const claim = await pool.query(
      `INSERT INTO sms_otp_challenges (phone, id, code_hash, requested_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '5 minutes')
       ON CONFLICT (phone) DO UPDATE SET id = EXCLUDED.id, code_hash = EXCLUDED.code_hash,
         requested_at = EXCLUDED.requested_at, expires_at = EXCLUDED.expires_at,
         delivered = false, attempts = 0, used_at = NULL
       WHERE sms_otp_challenges.requested_at <= now() - interval '60 seconds'
       RETURNING id`,
      [phone, challengeId, codeHash(challengeId, code)],
    );
    if (
      !claim.rows[0] ||
      !(await allowAttempt('sms:global', 100, 24 * 60 * 60))
    ) {
      response.status(429).json({ code: 'OTP_RATE_LIMITED' });
      return;
    }

    try {
      await options.sendCode(phone, code);
    } catch {
      response.status(503).json({ code: 'SMS_SEND_FAILED' });
      return;
    }
    await pool.query(
      'UPDATE sms_otp_challenges SET delivered = true WHERE id = $1 AND phone = $2',
      [challengeId, phone],
    );
    response.json({ challengeId });
  });

  router.post('/auth/otp/verify', async (request, response) => {
    const challengeId: unknown = request.body?.challengeId;
    const code: unknown = request.body?.code;
    if (
      typeof challengeId !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(challengeId) ||
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code)
    ) {
      response.status(401).json({ code: 'INVALID_OTP' });
      return;
    }
    if (
      !(await allowAttempt(
        'sms:verify-ip:' + hash(request.ip ?? 'unknown'),
        60,
      ))
    ) {
      response.status(429).json({ code: 'OTP_RATE_LIMITED' });
      return;
    }
    const client = await pool.connect();
    let userId: string | undefined;
    try {
      await client.query('BEGIN');
      const result = await client.query<{ phone: string; valid: boolean }>(
        `UPDATE sms_otp_challenges SET attempts = attempts + 1,
          used_at = CASE WHEN code_hash = $2 THEN now() ELSE used_at END
         WHERE id = $1 AND delivered AND used_at IS NULL AND expires_at > now() AND attempts < 5
         RETURNING phone, code_hash = $2 AS valid`,
        [challengeId, codeHash(challengeId, code)],
      );
      const challenge = result.rows[0];
      if (challenge?.valid) {
        const existing = await client.query<{ id: string; is_demo: boolean }>(
          'SELECT id, is_demo FROM users WHERE phone = ANY($1::text[]) FOR UPDATE',
          [phoneCandidates(challenge.phone)],
        );
        if (existing.rows.length === 1 && !existing.rows[0]!.is_demo) {
          userId = existing.rows[0]!.id;
        } else if (existing.rows.length === 0) {
          const user = await client.query<{ id: string }>(
            'INSERT INTO users (id, phone) VALUES ($1, $2) ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone WHERE users.is_demo = false RETURNING id',
            [randomUUID(), challenge.phone],
          );
          userId = user.rows[0]?.id;
        }
        if (userId) {
          await client.query(
            'INSERT INTO entitlements (id, user_id) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
            [randomUUID(), userId],
          );
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    if (!userId) {
      response.status(401).json({ code: 'INVALID_OTP' });
      return;
    }
    await createSession(userId, request, response, true);
  });
}
