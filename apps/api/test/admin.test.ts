import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import type { Pool } from 'pg';
import { it, expect, vi } from 'vitest';
import { adminRouter } from '../src/admin.ts';

const valid = 'a'.repeat(64);
it.each([
  [undefined, valid, 'list', { view: 'users' }, 401],
  [valid, 'b'.repeat(64), 'list', { view: 'orders' }, 401],
  [valid, '', 'credit', {}, 401],
  [valid, valid, 'credit', { allowance: -1 }, 400],
  [valid, valid, 'list', { view: 'users', page: -1 }, 400],
  [valid, valid, 'list', { view: 'orders' }, 200],
] as const)(
  'protects management request %#',
  async (key, token, path, body, status) => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    const server = express()
      .use(express.json(), adminRouter({ query } as unknown as Pool, key))
      .listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const response = await fetch(
        'http://127.0.0.1:' +
          (server.address() as AddressInfo).port +
          '/' +
          path,
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            'content-type': 'application/json',
          },
          body: JSON.stringify(body),
        },
      );
      expect(response.status).toBe(status);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(query).toHaveBeenCalledTimes(status === 200 ? 2 : 0);
    } finally {
      server.close();
    }
  },
);
