import { randomUUID, createHash } from 'node:crypto';
import { Router } from 'express';
import type { Pool } from 'pg';

const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
function token(request: { headers: { cookie?: string } }) {
  return request.headers.cookie?.match(/vk_session=([^;]+)/)?.[1];
}
export function createQuotaRouter(pool: Pool) {
  const router = Router();
  router.use(['/account', '/renders'], async (request, response, next) => {
    const value = token(request);
    if (!value) {
      response.status(401).json({ code: 'AUTH_REQUIRED' });
      return;
    }
    const session = await pool.query<{ user_id: string }>(
      'SELECT user_id FROM sessions WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()',
      [hash(value)],
    );
    if (!session.rows[0]) {
      response.status(401).json({ code: 'AUTH_REQUIRED' });
      return;
    }
    response.locals.userId = session.rows[0].user_id;
    next();
  });
  router.get('/account', async (_request, response, next) => {
    try {
      const result = await pool.query(
        `SELECT plan, allowance, expires_at, GREATEST(used - (
          SELECT count(*)::int FROM render_attempts
          WHERE user_id = $1 AND status = 'reserved' AND expires_at <= now()
        ), 0) AS used FROM entitlements WHERE user_id = $1`,
        [response.locals.userId],
      );
      response.json({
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
        allowance: number;
        used: number;
      }>(
        'SELECT id, allowance, used FROM entitlements WHERE user_id = $1 FOR UPDATE',
        [response.locals.userId],
      );
      const expired = await client.query(
        "UPDATE render_attempts SET status = 'released' WHERE user_id = $1 AND status = 'reserved' AND expires_at <= now()",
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
      const existing = await client.query<{ id: string; status: string }>(
        'SELECT id, status FROM render_attempts WHERE user_id = $1 AND request_key = $2',
        [response.locals.userId, requestKey],
      );
      if (existing.rows[0]) {
        await client.query('COMMIT');
        response.json({
          attemptId: existing.rows[0].id,
          status: existing.rows[0].status,
        });
        return;
      }
      const row = entitlement.rows[0];
      if (!row || row.used - reclaimed >= row.allowance) {
        await client.query('COMMIT');
        response.status(409).json({ code: 'QUOTA_EXHAUSTED' });
        return;
      }
      const attemptId = randomUUID();
      await client.query(
        "INSERT INTO render_attempts (id, user_id, request_key, status, expires_at) VALUES ($1, $2, $3, 'reserved', now() + interval '2 minutes')",
        [attemptId, response.locals.userId, requestKey],
      );
      await client.query(
        'UPDATE entitlements SET used = used + 1, updated_at = now() WHERE id = $1',
        [row.id],
      );
      await client.query('COMMIT');
      response.status(201).json({ attemptId, status: 'reserved' });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      next(error);
    } finally {
      client.release();
    }
  });
  router.post('/renders/:id/complete', async (request, response, next) => {
    try {
      const result = await pool.query(
        "UPDATE render_attempts SET status = 'completed', completed_at = now() WHERE id::text = $1 AND user_id = $2 AND status = 'reserved' RETURNING id, status",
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
      const result = await client.query<{ id: string; user_id: string }>(
        "UPDATE render_attempts SET status = 'released', completed_at = now() WHERE id::text = $1 AND user_id = $2 AND status = 'reserved' RETURNING id, user_id",
        [request.params.id, response.locals.userId],
      );
      if (!result.rows[0]) {
        await client.query('COMMIT');
        response.json({ id: request.params.id, status: 'unchanged' });
        return;
      }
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
