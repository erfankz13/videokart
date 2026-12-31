import type { Pool } from 'pg';
import { Router } from 'express';
import { z } from 'zod';

const event = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('view'),
    page: z.enum([
      'home',
      'studio',
      'pricing',
      'blog',
      'guide',
      'account',
      'about',
      'contact',
      'other',
    ]),
    source: z.enum(['google', 'instagram', 'other', 'direct', 'internal']),
    first: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('template'),
    name: z.enum([
      'tech',
      'minimal',
      'industrial',
      'luxury',
      'neon',
      'editorial',
    ]),
  }),
]);
const day = "(now() AT TIME ZONE 'Asia/Tehran')::date";
// Older installations have no migration runner at startup. Only create this
// additive aggregate table, and allow retry after a database outage.
const ready = new WeakMap<Pool, Promise<unknown>>();
function ensure(pool: Pool) {
  let pending = ready.get(pool);
  if (!pending) {
    pending = pool
      .query(
        `CREATE TABLE IF NOT EXISTS vk_daily_counts (
      day date NOT NULL, metric text NOT NULL, hits bigint NOT NULL DEFAULT 0,
      PRIMARY KEY(day,metric))`,
      )
      .catch((error: unknown) => {
        ready.delete(pool);
        throw error;
      });
    ready.set(pool, pending);
  }
  return pending;
}

export function analyticsRouter(pool: Pool) {
  const router = Router();
  const limits = new Map<string, number>();
  let minute = 0;
  router.post('/events', async (req, res) => {
    if (
      req.get('sec-fetch-site') !== 'same-origin' ||
      !req.is('application/json')
    ) {
      res.sendStatus(403);
      return;
    }
    const parsed = event.safeParse(req.body);
    if (!parsed.success) {
      res.sendStatus(400);
      return;
    }
    const now = Math.floor(Date.now() / 60000);
    if (now !== minute) {
      minute = now;
      limits.clear();
    }
    const ip = req.ip ?? 'unknown';
    const count = limits.get(ip) ?? 0;
    if (count >= 90 || (!count && limits.size >= 4000)) {
      res.sendStatus(429);
      return;
    }
    limits.set(ip, count + 1);
    const e = parsed.data;
    const keys =
      e.kind === 'template'
        ? ['template_' + e.name]
        : ['view_' + e.page, ...(e.first ? ['first_' + e.source] : [])];
    try {
      await ensure(pool);
      await pool.query(
        `INSERT INTO vk_daily_counts(day,metric,hits)
        SELECT ${day},name,1 FROM unnest($1::text[]) AS t(name) ORDER BY name
        ON CONFLICT(day,metric) DO UPDATE SET hits=vk_daily_counts.hits+1`,
        [keys],
      );
      res.sendStatus(204);
    } catch {
      res.sendStatus(503);
    }
  });
  return router;
}

export async function analyticsReport(pool: Pool) {
  await ensure(pool);
  const { rows } = await pool.query(`
  WITH days AS (SELECT ${day}-n AS day FROM generate_series(0,6) n),
  members AS (SELECT id,created_at FROM users WHERE NOT is_demo AND NOT is_test),
  facts AS (
    SELECT day,metric,hits FROM vk_daily_counts WHERE day>=${day}-6
    UNION ALL SELECT (created_at AT TIME ZONE 'Asia/Tehran')::date,'signup',1 FROM members WHERE created_at >= ((${day}-6)::timestamp AT TIME ZONE 'Asia/Tehran')
    UNION ALL SELECT (r.created_at AT TIME ZONE 'Asia/Tehran')::date,
      CASE WHEN r.status='completed' THEN 'completed' ELSE 'unfinished' END,1
      FROM render_attempts r JOIN members u ON u.id=r.user_id WHERE r.created_at >= ((${day}-6)::timestamp AT TIME ZONE 'Asia/Tehran')
    UNION ALL SELECT (o.created_at AT TIME ZONE 'Asia/Tehran')::date,
      CASE WHEN o.status='paid' THEN 'paid' WHEN o.status='cancelled' THEN 'cancelled' ELSE 'unpaid' END,1
      FROM sandbox_orders o JOIN members u ON u.id=o.user_id
      WHERE o.authority LIKE 'A%' AND o.created_at >= ((${day}-6)::timestamp AT TIME ZONE 'Asia/Tehran')
  ), totals AS (SELECT day,metric,sum(hits)::bigint AS hits FROM facts GROUP BY day,metric)
  SELECT d.day::text AS day,coalesce(jsonb_object_agg(metric,hits) FILTER(WHERE metric IS NOT NULL),'{}'::jsonb) AS counts
  FROM days d LEFT JOIN totals t USING(day) GROUP BY d.day ORDER BY d.day DESC`);
  return rows;
}
