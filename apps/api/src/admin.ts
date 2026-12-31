import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { analyticsReport } from './analytics.ts';

const lookup = z.object({
  search: z.string().trim().max(100).default(''),
  page: z.number().int().min(0).max(100000).default(0),
  view: z.enum(['users', 'orders']),
});
const adjustment = z.object({
  id: z.uuid(),
  period: z.uuid().nullable(),
  previous: z.number().int().nonnegative(),
  allowance: z.number().int().min(0).max(10000),
  reason: z.string().trim().min(3).max(200),
});

const current = `FROM users u JOIN entitlements e ON e.user_id=u.id
 LEFT JOIN LATERAL (SELECT id,plan,allowance,ends_at FROM sandbox_orders
 WHERE user_id=u.id AND status='paid' AND starts_at<=now() AND ends_at>now() ORDER BY starts_at LIMIT 1) p ON true`;
const active = `p.id AS period, coalesce(p.plan,e.plan) AS plan,
 coalesce(p.ends_at,e.expires_at) AS expires,
 coalesce(p.allowance,e.allowance) AS allowance,
 CASE WHEN p.id IS NULL THEN greatest(0,e.used-(SELECT count(*)::int FROM render_attempts WHERE user_id=u.id AND period_id IS NULL AND status='reserved' AND expires_at<=now()))
 ELSE (SELECT count(*)::int FROM render_attempts WHERE period_id=p.id AND (status='completed' OR (status='reserved' AND expires_at>now()))) END AS used`;

export function adminRouter(pool: Pool, key?: string) {
  const router = Router();
  const failures = new Map<string, { until: number; count: number }>();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const ip = req.ip ?? 'unknown';
    const now = Date.now();
    const last = failures.get(ip);
    if (last && last.until > now && last.count >= 10) {
      res
        .set('Retry-After', String(Math.ceil((last.until - now) / 1000)))
        .sendStatus(429);
      return;
    }
    const input = Buffer.from(req.get('authorization') ?? '');
    const expected = Buffer.from('Bearer ' + key);
    if (
      !key ||
      !/^[a-f0-9]{64}$/.test(key) ||
      input.length !== expected.length ||
      !timingSafeEqual(input, expected)
    ) {
      const entry =
        last && last.until > now ? last : { until: now + 60000, count: 0 };
      if (failures.size >= 5000 && !last) {
        for (const [k, v] of failures) if (v.until <= now) failures.delete(k);
        if (failures.size >= 5000) {
          res.sendStatus(429);
          return;
        }
      }
      failures.set(ip, entry);
      entry.count++;
      res.sendStatus(401);
      return;
    }
    next();
  });
  router.post('/analytics', async (_req, res) => {
    res.json(await analyticsReport(pool));
  });
  router.post('/list', async (req, res) => {
    const parsed = lookup.safeParse(req.body);
    if (!parsed.success) {
      res.sendStatus(400);
      return;
    }
    const { view, search, page } = parsed.data;
    const stats = await pool.query(`SELECT
 (SELECT count(*) FROM users) AS users,
 (SELECT count(*) FROM users u LEFT JOIN entitlements e ON e.user_id=u.id
   LEFT JOIN LATERAL (SELECT ends_at FROM sandbox_orders WHERE user_id=u.id AND status='paid'
     AND starts_at<=now() AND ends_at>now() ORDER BY starts_at LIMIT 1) p ON true
   WHERE coalesce(p.ends_at,e.expires_at)>now()) AS active,
 count(*) AS orders,
 count(*) FILTER(WHERE status='paid') AS paid,
 count(*) FILTER(WHERE status='pending') AS pending,
 count(*) FILTER(WHERE status='cancelled') AS cancelled,
 coalesce(sum(amount) FILTER(WHERE status='paid' AND authority LIKE 'A%'),0) AS total,
 coalesce(sum(amount) FILTER(WHERE status='paid' AND authority LIKE 'A%' AND created_at>=date_trunc('month',now())),0) AS month,
 coalesce(sum(amount) FILTER(WHERE status='paid' AND authority LIKE 'A%' AND created_at>=current_date),0) AS today
 FROM sandbox_orders`);
    const common = `u.id::text,u.phone,u.first_name,u.last_name,u.email`;
    const sql =
      view === 'users'
        ? `SELECT u.id,u.phone,u.first_name,u.last_name,u.email,u.is_demo,u.is_test,u.created_at,${active} ${current}
 WHERE strpos(lower(concat_ws(' ',${common})),lower($1))>0 ORDER BY u.created_at DESC,u.id`
        : `SELECT o.id,u.phone,o.plan,o.created_at,o.status,o.amount,o.ref_id,COALESCE(o.authority LIKE 'A%',false) AS live,o.starts_at,o.ends_at FROM sandbox_orders o JOIN users u ON u.id=o.user_id
 WHERE strpos(lower(concat_ws(' ',${common},o.id::text,o.ref_id)),lower($1))>0 ORDER BY o.created_at DESC,o.id`;
    const { rows } = await pool.query(sql + ' LIMIT 21 OFFSET $2', [
      search,
      page * 20,
    ]);
    res.json({
      stats: stats.rows[0],
      items: rows.slice(0, 20),
      more: rows.length > 20,
    });
  });
  router.post('/credit', async (req, res) => {
    const parsed = adjustment.safeParse(req.body);
    if (!parsed.success) {
      res.sendStatus(400);
      return;
    }
    const { id, period, previous, allowance, reason } = parsed.data;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'SELECT id FROM entitlements WHERE user_id=$1 FOR UPDATE',
        [id],
      );
      const {
        rows: [row],
      } = await client.query<{
        period: string | null;
        used: number;
        allowance: number;
      }>(
        `SELECT ${active} ${current} WHERE u.id=$1 AND (p.id IS NOT NULL OR e.expires_at IS NULL OR e.expires_at>now())`,
        [id],
      );
      if (
        !row ||
        row.period !== period ||
        row.allowance !== previous ||
        allowance < row.used ||
        previous === allowance
      ) {
        await client.query('ROLLBACK');
        res.sendStatus(409);
        return;
      }
      if (period)
        await client.query(
          'UPDATE sandbox_orders SET allowance=$2 WHERE id=$1',
          [period, allowance],
        );
      else
        await client.query(
          'UPDATE entitlements SET allowance=$2,updated_at=now() WHERE user_id=$1',
          [id, allowance],
        );
      await client.query(
        'INSERT INTO credit_changes(user_id,period_id,previous,allowance,reason) VALUES($1,$2,$3,$4,$5)',
        [id, period, previous, allowance, reason],
      );
      await client.query('COMMIT');
      res.sendStatus(204);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });
  return router;
}
