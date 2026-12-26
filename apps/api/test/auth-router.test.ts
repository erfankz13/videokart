import express from 'express';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAuthRouter } from '../src/auth-router.ts';

let serverSequence = 1;

async function serverFor(pool: Pool) {
  const clientIp = `198.51.100.${serverSequence++}`;
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(
    '/api/v1',
    createAuthRouter(pool, false, 'demo-secret-123456', '989121234567'),
  );
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = (server.address() as AddressInfo).port;
  return {
    post: (path: string, body: object) =>
      fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': clientIp,
        },
        body: JSON.stringify(body),
      }),
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}

describe('instructor demo authentication', () => {
  let close: (() => Promise<void>) | undefined;
  afterEach(async () => {
    await close?.();
    close = undefined;
  });

  it('rejects an incorrect demo code without touching the database', async () => {
    const query = vi.fn();
    const pool = { query } as unknown as Pool;
    const server = await serverFor(pool);
    close = server.close;
    const response = await server.post('/auth/demo/login', {
      code: 'wrong-code',
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ code: 'INVALID_DEMO_CODE' });
    expect(query).not.toHaveBeenCalled();
  });

  it('rate-limits repeated incorrect demo codes', async () => {
    const query = vi.fn();
    const server = await serverFor({ query } as unknown as Pool);
    close = server.close;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await server.post('/auth/demo/login', {
        code: 'wrong-code',
      });
      expect(response.status).toBe(401);
    }
    const limited = await server.post('/auth/demo/login', {
      code: 'wrong-code',
    });
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ code: 'DEMO_LOGIN_RATE_LIMITED' });
    expect(query).not.toHaveBeenCalled();
  });

  it('creates a Pro demo session without returning the secret or OTP', async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes('INSERT INTO users'))
        return { rows: [{ id: 'demo-user-id' }] };
      return { rows: [] };
    });
    const pool = { query } as unknown as Pool;
    const server = await serverFor(pool);
    close = server.close;
    const response = await server.post('/auth/demo/login', {
      code: 'demo-secret-123456',
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'authenticated' });
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('vk_session=');
    expect(cookie.toLowerCase()).toContain('httponly');
    expect(cookie.toLowerCase()).toContain('samesite=lax');
    expect(cookie).not.toContain('demo-secret-123456');
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO entitlements'),
      expect.arrayContaining(['demo-user-id']),
    );
    const entitlementInsert = query.mock.calls.find(([sql]) =>
      String(sql).includes('INSERT INTO entitlements'),
    )?.[0];
    expect(entitlementInsert).toContain('ON CONFLICT (user_id) DO NOTHING');
  });
});
