import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { afterAll, beforeAll, it, expect } from 'vitest';
import type { Pool } from 'pg';
import { createApp } from '../src/app.ts';

const dir = await mkdtemp(join(tmpdir(), 'vk-pages-'));
const server = createApp(undefined, {} as Pool, false, dir).listen(
  0,
  '127.0.0.1',
);
let base: string;
beforeAll(async () => {
  if (!server.listening) await once(server, 'listening');
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  await mkdir(join(dir, 'assets'));
  await mkdir(join(dir, 'blog'));
  for (const name of ['private', 'pricing', 'index', ...guides])
    await writeFile(join(dir, name + '.html'), name);
  const js = join(dir, 'assets', 'main.js');
  await writeFile(js, 'example');
  await writeFile(js + '.br', brotliCompressSync('example'));
  await writeFile(js + '.gz', gzipSync('example'));
});
afterAll(async () => {
  server.close();
  await rm(dir, { recursive: true });
});
const guides = [
  'about',
  'contact',
  'instagram-reels',
  'product-video',
  'photo-music-video',
  'blog',
  'blog/product-photography-phone',
  'blog/product-video-script',
  'blog/video-timing',
];
it.each(guides)(
  'serves indexable %s and redirects its HTML alias',
  async (name) => {
    const page = await fetch(base + '/' + name);
    expect(page.status).toBe(200);
    expect(page.headers.has('x-robots-tag')).toBe(false);
    expect(await page.text()).toBe(name);
    const alias = await fetch(base + '/' + name + '.html', {
      redirect: 'manual',
    });
    expect(alias.status).toBe(301);
    expect(alias.headers.get('location')).toBe('/' + name);
  },
);
it('keeps analytics private and rejects unexpected event data', async () => {
  const admin = await fetch(base + '/api/v1/admin/analytics', {
    method: 'POST',
  });
  expect(admin.status).toBe(401);
  expect(admin.headers.get('cache-control')).toBe('no-store');
  const event = (body: object) =>
    fetch(base + '/api/v1/events', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'sec-fetch-site': 'same-origin',
      },
      body: JSON.stringify(body),
    });
  expect(
    (
      await event({
        kind: 'view',
        page: 'home',
        source: 'direct',
        first: true,
        email: 'private@example.test',
      })
    ).status,
  ).toBe(400);
  expect(
    (await event({ kind: 'template', name: 'arbitrary user text' })).status,
  ).toBe(400);
  expect((await event({ kind: 'paid' })).status).toBe(400);
});
it('serves distinct public and private documents with browser protections', async () => {
  const page = await fetch(base + '/pricing');
  expect(await page.text()).toBe('pricing');
  expect(page.headers.get('content-security-policy')).toContain(
    "frame-ancestors 'none'",
  );
  expect(page.headers.get('x-content-type-options')).toBe('nosniff');
  expect(page.headers.has('x-robots-tag')).toBe(false);
  const admin = await fetch(base + '/admin');
  expect(await admin.text()).toBe('private');
  expect(admin.headers.get('x-robots-tag')).toContain('noindex');
  expect(admin.headers.get('cache-control')).toBe('no-store');
});
it.each(['br', 'gzip', 'identity'])(
  'serves negotiated %s assets',
  async (encoding) => {
    const r = await fetch(base + '/assets/main.js', {
      headers: { 'accept-encoding': encoding },
    });
    expect(r.headers.get('content-encoding')).toBe(
      encoding === 'identity' ? null : encoding,
    );
    expect(r.headers.get('content-type')).toContain('javascript');
    expect(r.headers.get('vary')).toContain('Accept-Encoding');
    expect(await r.text()).toBe('example');
  },
);
it('rejects foreign writes before dispatch and allows same-origin requests', async () => {
  const post = (origin: string, body = '{}') =>
    fetch(base + '/api/v1/admin/list', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body,
    });
  expect((await post('https://example.org')).status).toBe(403);
  expect((await post(base, '{')).status).toBe(400);
  expect((await post(base, JSON.stringify('x'.repeat(9000)))).status).toBe(413);
  expect((await post(base)).status).toBe(401);
});
it('limits consecutive denied admin requests without touching user data', async () => {
  const denied = () =>
    fetch(base + '/api/v1/admin/list', {
      method: 'POST',
      headers: { 'x-forwarded-for': '192.0.2.6' },
    });
  for (let i = 0; i < 10; i++) expect((await denied()).status).toBe(401);
  const throttled = await denied();
  expect(throttled.status).toBe(429);
  expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
});
