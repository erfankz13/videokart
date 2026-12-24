import { randomUUID } from 'node:crypto';
import type { Router } from 'express';
import type { Pool } from 'pg';

const plans = {
  basic: { amount: 199000, allowance: 30 },
  pro: { amount: 499000, allowance: 100 },
};

export function mountSandbox(router: Router, pool: Pool) {
  router.get('/account/payments', async (_request, response) => {
    const history = await pool.query(
      'SELECT id, plan, amount, status, created_at, starts_at, ends_at FROM sandbox_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
      [response.locals.userId],
    );
    response.json(history.rows);
  });
  router.post('/account/checkout', async (request, response) => {
    if (!response.locals.sandboxEnabled) {
      response.status(503).json({ code: 'SANDBOX_UNAVAILABLE' });
      return;
    }
    const plan: unknown = request.body?.plan;
    if (plan !== 'basic' && plan !== 'pro') {
      response.status(400).json({ code: 'INVALID_PLAN' });
      return;
    }
    const { amount, allowance } = plans[plan];
    const id = randomUUID();
    await pool.query(
      'INSERT INTO sandbox_orders (id, user_id, plan, amount, allowance) VALUES ($1, $2, $3, $4, $5)',
      [id, response.locals.userId, plan, amount, allowance],
    );
    response.status(201).json({ id, amount });
  });
  router.post('/account/checkout/:id/resolve', async (request, response) => {
    if (!response.locals.sandboxEnabled) {
      response.status(503).json({ code: 'SANDBOX_UNAVAILABLE' });
      return;
    }
    const outcome: unknown = request.body?.outcome;
    if (outcome !== 'paid' && outcome !== 'failed' && outcome !== 'cancelled') {
      response.status(400).json({ code: 'INVALID_OUTCOME' });
      return;
    }
    const client = await pool.connect();
    const userId = response.locals.userId;
    try {
      await client.query('BEGIN');
      await client.query(
        'SELECT id FROM entitlements WHERE user_id = $1 FOR UPDATE',
        [userId],
      );
      const { rows } = await client.query<{ status: string }>(
        'SELECT status FROM sandbox_orders WHERE id::text = $1 AND user_id = $2 FOR UPDATE',
        [request.params.id, userId],
      );
      const order = rows[0];
      if (!order) {
        await client.query('ROLLBACK');
        response.status(404).json({ code: 'ORDER_NOT_FOUND' });
        return;
      }
      if (order.status === 'pending') {
        await client.query(
          `WITH coverage AS (
            SELECT GREATEST(clock_timestamp(), max(ends_at)) AS starts
            FROM sandbox_orders WHERE user_id = $2 AND status = 'paid'
          )
          UPDATE sandbox_orders SET status = $3,
            starts_at = CASE WHEN $3 = 'paid' THEN coverage.starts END,
            ends_at = CASE WHEN $3 = 'paid' THEN coverage.starts + interval '30 days' END
          FROM coverage WHERE id::text = $1 AND user_id = $2`,
          [request.params.id, userId, outcome],
        );
      }
      await client.query('COMMIT');
      response.json({
        status: order.status === 'pending' ? outcome : order.status,
      });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  });
}
