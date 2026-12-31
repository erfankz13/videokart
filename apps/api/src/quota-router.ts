import { randomUUID, createHash } from 'node:crypto';
import { Router } from 'express';
import { mountSandbox, livePaymentsEnabled } from './sandbox.ts';
import { mountAccountProfile } from './account-profile.ts';
import type { Pool, PoolClient } from 'pg';

const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
function token(cookie: string | undefined) {
  return cookie?.match(/(?:^|;\s*)vk_session=([^;]+)/)?.[1];
}
async function activePeriod(database: Pool | PoolClient, userId: string) {
  const { rows } = await database.query<{
    id: string;
    plan: 'basic' | 'pro';
    allowance: number;
    used: number;
    expires_at: string;
  }>(
    `SELECT p.id, p.plan, p.allowance, p.ends_at AS expires_at, (
      SELECT count(*)::int FROM render_attempts r WHERE r.period_id = p.id
      AND (r.status = 'completed' OR (r.status = 'reserved' AND r.expires_at > now()))
    ) AS used FROM sandbox_orders p
    WHERE p.user_id = $1 AND p.status = 'paid' AND p.starts_at <= now() AND p.ends_at > now()
    ORDER BY p.starts_at LIMIT 1`,
    [userId],
  );
  return rows[0];
}
export function createQuotaRouter(
  pool: Pool,
  sandbox = false,
  sandboxDemoOnly = false,
  allowTestAccounts = false,
) {
  const router = Router();
  router.use(['/account', '/renders'], async (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    const value = token(request.headers.cookie);
    if (!value) {
      response.status(401).json({ code: 'AUTH_REQUIRED' });
      return;
    }
    const session = await pool.query<{
      id: string;
      user_id: string;
      profile_required: boolean;
      is_demo: boolean;
      is_test: boolean;
    }>(
      `SELECT s.id, s.user_id, u.is_demo, u.is_test, (NOT u.is_demo AND (
        u.first_name IS NULL OR u.last_name IS NULL OR u.email IS NULL
      )) AS profile_required
      FROM sessions s JOIN users u ON s.user_id = u.id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND (NOT u.is_test OR $2)`,
      [hash(value), allowTestAccounts],
    );
    if (!session.rows[0]) {
      response.status(401).json({ code: 'AUTH_REQUIRED' });
      return;
    }
    response.locals.userId = session.rows[0].user_id;
    response.locals.sessionId = session.rows[0].id;
    response.locals.profileRequired = session.rows[0].profile_required;
    response.locals.livePayment =
      livePaymentsEnabled() &&
      !session.rows[0].is_demo &&
      !session.rows[0].is_test;
    response.locals.sandboxEnabled =
      response.locals.livePayment ||
      (sandbox &&
        (!sandboxDemoOnly ||
          session.rows[0].is_demo ||
          (allowTestAccounts && session.rows[0].is_test)));
    next();
  });
  router.post(
    ['/renders/reserve', '/account/checkout'],
    (_request, response, next) => {
      if (response.locals.profileRequired) {
        response.status(403).json({ code: 'PROFILE_REQUIRED' });
        return;
      }
      next();
    },
  );
  mountSandbox(router, pool, sandbox);
  mountAccountProfile(router, pool);
  router.get('/account', async (_request, response, next) => {
    try {
      const paid = await activePeriod(pool, response.locals.userId);
      if (paid) {
        response.json({
          entitlement: paid,
          sandbox: response.locals.sandboxEnabled,
          livePayment: response.locals.livePayment,
          profileRequired: response.locals.profileRequired,
        });
        return;
      }
      const result = await pool.query(
        `SELECT plan, allowance, expires_at, GREATEST(used - (
          SELECT count(*)::int FROM render_attempts
          WHERE user_id = $1 AND period_id IS NULL AND status = 'reserved' AND expires_at <= now()
        ), 0) AS used FROM entitlements WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now())`,
        [response.locals.userId],
      );
      response.json({
        sandbox: response.locals.sandboxEnabled,
        livePayment: response.locals.livePayment,
        profileRequired: response.locals.profileRequired,
        entitlement: result.rows[0] ?? {
          plan: 'free',
          allowance: 1,
          used: 0,
          expires_at: null,
        },
      });
    } catch (error) {
      next(error);
    }
  });
  router.post('/renders/reserve', async (request, response, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const entitlement = await client.query<{
        id: string;
        plan: string;
        allowance: number;
        used: number;
        expires_at: Date | null;
      }>(
        'SELECT id, plan, allowance, used, expires_at FROM entitlements WHERE user_id = $1 FOR UPDATE',
        [response.locals.userId],
      );
      const paid = await activePeriod(client, response.locals.userId);
      const expired = await client.query(
        "UPDATE render_attempts SET status = 'released' WHERE user_id = $1 AND period_id IS NULL AND status = 'reserved' AND expires_at <= now()",
        [response.locals.userId],
      );
      const reclaimed = expired.rowCount ?? 0;
      if (reclaimed > 0) {
        await client.query(
          'UPDATE entitlements SET used = GREATEST(used - $2, 0), updated_at = now() WHERE user_id = $1',
          [response.locals.userId, reclaimed],
        );
      }
      const requestKey =
        typeof request.body?.requestKey === 'string'
          ? request.body.requestKey
          : randomUUID();
      const existing = await client.query<{
        id: string;
        status: string;
        period_id: string | null;
      }>(
        "SELECT id, CASE WHEN status = 'reserved' AND expires_at <= now() THEN 'released' ELSE status END AS status, period_id FROM render_attempts WHERE user_id = $1 AND request_key = $2",
        [response.locals.userId, requestKey],
      );
      if (existing.rows[0]) {
        await client.query('COMMIT');
        response.json({
          attemptId: existing.rows[0].id,
          status: existing.rows[0].status,
          watermark:
            existing.rows[0].period_id || entitlement.rows[0]?.plan !== 'free'
              ? 'none'
              : 'free-placeholder',
        });
        return;
      }
      let row = entitlement.rows[0];
      if (
        row?.expires_at !== null &&
        row &&
        new Date(row.expires_at).getTime() <= Date.now()
      ) {
        await client.query(
          "UPDATE entitlements SET plan = 'free', allowance = 1, used = 0, expires_at = NULL, updated_at = now() WHERE id = $1",
          [row.id],
        );
        row = { ...row, plan: 'free', allowance: 1, used: 0, expires_at: null };
      }
      if (
        !row ||
        (paid
          ? paid.used >= paid.allowance
          : row.used - reclaimed >= row.allowance)
      ) {
        await client.query('COMMIT');
        response.status(409).json({ code: 'QUOTA_EXHAUSTED' });
        return;
      }
      const attemptId = randomUUID();
      await client.query(
        "INSERT INTO render_attempts (id, user_id, request_key, status, expires_at, period_id) VALUES ($1, $2, $3, 'reserved', now() + interval '2 minutes', $4)",
        [attemptId, response.locals.userId, requestKey, paid?.id ?? null],
      );
      if (!paid)
        await client.query(
          'UPDATE entitlements SET used = used + 1, updated_at = now() WHERE id = $1',
          [row.id],
        );
      await client.query('COMMIT');
      response.status(201).json({
        attemptId,
        status: 'reserved',
        watermark: paid || row.plan !== 'free' ? 'none' : 'free-placeholder',
      });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      next(error);
    } finally {
      client.release();
    }
  });
  // A slow encoder can outlive the two-minute reservation. Only renew live jobs.
  router.post('/renders/:id/renew', async (request, response, next) => {
    try {
      const result = await pool.query(
        "UPDATE render_attempts SET expires_at = now() + interval '2 minutes' WHERE id::text = $1 AND user_id = $2 AND status = 'reserved' AND expires_at > now() RETURNING id, status",
        [request.params.id, response.locals.userId],
      );
      if (result.rows[0]) response.json(result.rows[0]);
      else response.status(409).json({ code: 'INVALID_RESERVATION' });
    } catch (error) {
      next(error);
    }
  });
  router.post('/renders/:id/complete', async (request, response, next) => {
    try {
      const result = await pool.query(
        "UPDATE render_attempts SET status = 'completed', completed_at = now() WHERE id::text = $1 AND user_id = $2 AND status = 'reserved' AND expires_at > now() RETURNING id, status",
        [request.params.id, response.locals.userId],
      );
      if (result.rows[0]) {
        response.json(result.rows[0]);
        return;
      }
      const existing = await pool.query(
        "SELECT id, status FROM render_attempts WHERE id::text = $1 AND user_id = $2 AND status = 'completed'",
        [request.params.id, response.locals.userId],
      );
      if (existing.rows[0]) response.json(existing.rows[0]);
      else response.status(409).json({ code: 'INVALID_RESERVATION' });
    } catch (error) {
      next(error);
    }
  });
  router.post('/renders/:id/release', async (request, response, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'SELECT id FROM entitlements WHERE user_id = $1 FOR UPDATE',
        [response.locals.userId],
      );
      const result = await client.query<{
        id: string;
        period_id: string | null;
      }>(
        "UPDATE render_attempts SET status = 'released', completed_at = now() WHERE id::text = $1 AND user_id = $2 AND status = 'reserved' RETURNING id, period_id",
        [request.params.id, response.locals.userId],
      );
      if (!result.rows[0]) {
        await client.query('COMMIT');
        response.json({ id: request.params.id, status: 'unchanged' });
        return;
      }
      if (!result.rows[0].period_id)
        await client.query(
          'UPDATE entitlements SET used = GREATEST(used - 1, 0), updated_at = now() WHERE user_id = $1',
          [response.locals.userId],
        );
      await client.query('COMMIT');
      response.json({ id: request.params.id, status: 'released' });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      next(error);
    } finally {
      client.release();
    }
  });
  return router;
}
