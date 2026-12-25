import { randomUUID } from 'node:crypto';
import type { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';

const sandboxOrigin = 'https://sandbox.zarinpal.com';
const sandboxMerchantId = 'c9168158-10a6-42f3-886b-4115d23272f3';
const liveMerchantId = () => {
  const value = process.env.VIDEOKART_ZARINPAL_MERCHANT_ID;
  return value && z.uuid().safeParse(value).success ? value : undefined;
};
export const livePaymentsEnabled = () => Boolean(liveMerchantId());
const callback = 'https://videokart.ir/api/v1/payments/zarinpal/callback';
const plans = {
  basic: { amount: 199000, allowance: 30 },
  pro: { amount: 499000, allowance: 100 },
};
const providerResponse = z.object({
  data: z.object({
    code: z.number(),
    authority: z.string().optional(),
    ref_id: z.union([z.number(), z.string()]).optional(),
  }),
});

async function gateway(
  method: 'request' | 'verify',
  values: Record<string, unknown>,
  live: boolean,
) {
  const merchantId = live ? liveMerchantId() : sandboxMerchantId;
  if (!merchantId) throw new Error('Missing merchant configuration');
  const response = await fetch(
    (live ? 'https://api.zarinpal.com' : sandboxOrigin) +
      '/pg/v4/payment/' +
      method +
      '.json',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ merchant_id: merchantId, ...values }),
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) throw new Error('Sandbox gateway unavailable');
  return providerResponse.parse(await response.json()).data;
}

export function mountSandbox(router: Router, pool: Pool, enabled: boolean) {
  router.get('/account/payments', async (_request, response) => {
    const history = await pool.query(
      "SELECT id, plan, amount, status, created_at, starts_at, ends_at, ref_id, COALESCE(authority LIKE 'A%',false) AS live FROM sandbox_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20",
      [response.locals.userId],
    );
    response.json(history.rows);
  });
  router.post('/account/checkout', async (request, response) => {
    if (!response.locals.sandboxEnabled) {
      response.status(503).json({ code: 'SANDBOX_UNAVAILABLE' });
      return;
    }
    const live = response.locals.livePayment === true;
    const plan: unknown = request.body?.plan;
    if (plan !== 'basic' && plan !== 'pro' && !(plan === 'test' && live)) {
      response.status(400).json({ code: 'INVALID_PLAN' });
      return;
    }
    const { amount, allowance } =
      plan === 'test'
        ? { amount: 10000, allowance: 1 }
        : plans[plan as keyof typeof plans];
    const storedPlan = plan === 'test' ? 'basic' : plan;
    const id = randomUUID();
    let authority: string;
    try {
      const result = await gateway(
        'request',
        {
          amount: amount * 10,
          description: 'VideoKart ' + plan,
          callback_url: callback + '?order=' + id,
          metadata: { order_id: id },
        },
        live,
      );
      if (
        result.code !== 100 ||
        !result.authority ||
        !(live ? /^A[a-zA-Z0-9]{35}$/ : /^S[a-zA-Z0-9]{35}$/).test(
          result.authority,
        )
      )
        throw new Error('Invalid sandbox authority');
      authority = result.authority;
    } catch {
      response.status(502).json({ code: 'PAYMENT_GATEWAY_UNAVAILABLE' });
      return;
    }
    await pool.query(
      'INSERT INTO sandbox_orders (id, user_id, plan, amount, allowance, authority) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, response.locals.userId, storedPlan, amount, allowance, authority],
    );
    response.status(201).json({
      id,
      amount,
      paymentUrl:
        (live ? 'https://www.zarinpal.com' : sandboxOrigin) +
        '/pg/StartPay/' +
        authority,
      live,
    });
  });
  router.get('/payments/zarinpal/callback', async (request, response) => {
    response.set('Cache-Control', 'no-store');
    const orderId = request.query.order;
    const authority = request.query.Authority;
    const status = request.query.Status;
    const finish = (result: string) =>
      response.redirect(303, '/account?payment=' + result);
    if (
      (!enabled && !livePaymentsEnabled()) ||
      typeof orderId !== 'string' ||
      typeof authority !== 'string' ||
      !/^[AS][a-zA-Z0-9]{35}$/.test(authority)
    ) {
      finish('failed');
      return;
    }
    const { rows } = await pool.query<{
      user_id: string;
      amount: number;
      status: string;
    }>(
      'SELECT user_id, amount, status FROM sandbox_orders WHERE id::text = $1 AND authority = $2',
      [orderId, authority],
    );
    const order = rows[0];
    if (!order) {
      finish('failed');
      return;
    }
    if (order.status === 'paid') {
      finish('paid');
      return;
    }
    if (status !== 'OK') {
      if (status === 'NOK')
        await pool.query(
          "UPDATE sandbox_orders SET status = 'cancelled' WHERE id::text = $1 AND authority = $2 AND status = 'pending'",
          [orderId, authority],
        );
      finish(status === 'NOK' ? 'cancelled' : 'failed');
      return;
    }
    let result;
    try {
      result = await gateway(
        'verify',
        {
          amount: order.amount * 10,
          authority,
        },
        authority.startsWith('A'),
      );
    } catch {
      finish('pending');
      return;
    }
    if (result.code !== 100 && result.code !== 101) {
      finish('failed');
      return;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'SELECT id FROM entitlements WHERE user_id = $1 FOR UPDATE',
        [order.user_id],
      );
      await client.query(
        `WITH coverage AS (
          SELECT GREATEST(clock_timestamp(), max(ends_at)) AS starts
          FROM sandbox_orders WHERE user_id = $2 AND status = 'paid'
        )
        UPDATE sandbox_orders SET status = 'paid', starts_at = coverage.starts,
          ends_at = coverage.starts + interval '30 days', ref_id = $3
        FROM coverage WHERE id::text = $1 AND user_id = $2 AND status <> 'paid'`,
        [
          orderId,
          order.user_id,
          result.ref_id === undefined ? null : String(result.ref_id),
        ],
      );
      await client.query('COMMIT');
      finish('paid');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  });
}
