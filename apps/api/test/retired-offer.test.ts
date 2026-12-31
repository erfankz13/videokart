import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import type { Pool } from 'pg';
import { expect, it, vi } from 'vitest';
import { mountSandbox } from '../src/sandbox.ts';

it('rejects the retired live test offer before contacting the payment provider', async () => {
  const app = express();
  const router = express.Router();
  const query = vi.fn();
  const gateway = vi.spyOn(globalThis, 'fetch');
  const request = globalThis.fetch.bind(globalThis);
  app.use(express.json(), (_req, res, next) => {
    res.locals.sandboxEnabled = true;
    res.locals.livePayment = true;
    next();
  });
  mountSandbox(router, { query } as unknown as Pool, true);
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const response = await request(
      'http://127.0.0.1:' +
        (server.address() as AddressInfo).port +
        '/account/checkout',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'test' }),
      },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ code: 'INVALID_PLAN' });
    expect(query).not.toHaveBeenCalled();
    expect(gateway).toHaveBeenCalledTimes(1);
  } finally {
    gateway.mockRestore();
    server.close();
  }
});
