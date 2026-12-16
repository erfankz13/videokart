import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import type { CheckDatabase } from '../src/status-router.ts';

async function startTestServer(checkDatabase?: CheckDatabase, demo = false) {
  const server = createApp(
    checkDatabase,
    undefined,
    false,
    undefined,
    demo,
  ).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  return {
    request: (path: string) => fetch(`http://127.0.0.1:${port}/api/v1${path}`),
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      }),
  };
}

let testServer: Awaited<ReturnType<typeof startTestServer>> | undefined;

afterEach(async () => {
  await testServer?.close();
  testServer = undefined;
});

describe('API status endpoints', () => {
  it.each([true, false])(
    'exposes local presentation state %s without caching or a database',
    async (enabled) => {
      testServer = await startTestServer(undefined, enabled);
      const response = await testServer.request('/presentation');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.json()).toEqual({ enabled });
    },
  );
  it('reports liveness without calling the database', async () => {
    const checkDatabase = vi
      .fn()
      .mockRejectedValue(new Error('database offline'));
    testServer = await startTestServer(checkDatabase);

    const response = await testServer.request('/health');

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok' });
    expect(checkDatabase).not.toHaveBeenCalled();
  });

  it('reports ready after a successful database probe', async () => {
    const checkDatabase = vi.fn().mockResolvedValue(undefined);
    testServer = await startTestServer(checkDatabase);

    const response = await testServer.request('/ready');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ready', database: 'up' });
    expect(checkDatabase).toHaveBeenCalledTimes(1);
  });

  it('reports unavailable for a failed probe and recovers on the next request', async () => {
    const checkDatabase = vi
      .fn()
      .mockRejectedValueOnce(new Error('private connection details'))
      .mockResolvedValueOnce(undefined);
    testServer = await startTestServer(checkDatabase);

    const failed = await testServer.request('/ready');
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({
      status: 'not_ready',
      database: 'down',
    });

    const recovered = await testServer.request('/ready');
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toEqual({ status: 'ready', database: 'up' });
  });

  it('reports unavailable when there is no database configuration', async () => {
    testServer = await startTestServer();

    const response = await testServer.request('/ready');

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      status: 'not_ready',
      database: 'unconfigured',
    });
  });

  it('returns a structured response for an unknown route', async () => {
    testServer = await startTestServer();

    const response = await testServer.request('/missing');

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      code: 'NOT_FOUND',
      requestId: expect.any(String),
    });
  });
});
