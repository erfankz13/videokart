import { access } from 'node:fs/promises';
import { join } from 'node:path';
import express, { type RequestHandler } from 'express';

const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://trustseal.enamad.ir",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "connect-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ');

export const headers: RequestHandler = (req, res, next) => {
  res.set({
    'Content-Security-Policy': policy,
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (req.secure || req.hostname === 'videokart.ir')
    res.set('Strict-Transport-Security', 'max-age=2592000');
  next();
};

export const apiGuard: RequestHandler = (req, res, next) => {
  res.set({ 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' });
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    const site = req.get('sec-fetch-site');
    const expected =
      req.hostname === 'videokart.ir'
        ? 'https://videokart.ir'
        : req.protocol + '://' + req.get('host');
    if (
      (site && site !== 'same-origin' && site !== 'none') ||
      (origin && origin !== expected)
    ) {
      res.status(403).json({ code: 'ORIGIN_DENIED' });
      return;
    }
  }
  next();
};

export function site(root: string) {
  const router = express.Router();
  const pages = [
    '/',
    '/pricing',
    '/about',
    '/contact',
    '/privacy',
    '/refund',
    '/terms',
    '/instagram-reels',
    '/product-video',
    '/photo-music-video',
    '/blog',
    '/blog/product-photography-phone',
    '/blog/product-video-script',
    '/blog/video-timing',
  ];
  router.get(
    [...pages, '/account', '/admin', '/diagnostics', '/studio'],
    (req, res) => {
      const path = req.path.toLowerCase().replace(/\/$/, '') || '/';
      const visible = pages.includes(path);
      if (!visible) res.set('X-Robots-Tag', 'noindex, nofollow');
      const file = visible
        ? path === '/'
          ? 'index'
          : path.slice(1)
        : 'private';
      res
        .set('Cache-Control', visible ? 'no-cache' : 'no-store')
        .sendFile(file + '.html', { root });
    },
  );
  router.get(
    [
      '/index.html',
      ...pages.filter((path) => path !== '/').map((path) => path + '.html'),
    ],
    (req, res) => {
      const name = req.path.replace(/\/$/, '').slice(1, -5).toLowerCase();
      res.redirect(301, name === 'index' ? '/' : '/' + name);
    },
  );
  const assets = join(root, 'assets');
  const options = { immutable: true, maxAge: '1y' };
  router.get(/^\/assets\/[\w.-]+\.(js|css)$/, async (req, res, next) => {
    res.vary('Accept-Encoding');
    const file = req.path.slice('/assets/'.length);
    const encoding = req.acceptsEncodings('br', 'gzip', 'identity');
    if (
      !req.get('accept-encoding') ||
      !encoding ||
      encoding === 'identity' ||
      req.get('range')
    )
      return next();
    const compressed = file + (encoding === 'br' ? '.br' : '.gz');
    try {
      await access(join(assets, compressed));
    } catch {
      return next();
    }
    res
      .type(file.endsWith('.js') ? 'text/javascript' : 'text/css')
      .set('Content-Encoding', encoding);
    res.sendFile(compressed, { root: assets, ...options });
  });
  router.use('/assets', express.static(assets, options));
  router.use('/aurora', express.static(join(root, 'aurora'), { maxAge: '7d' }));
  router.use((req, res, next) => {
    if (/\.html\/?$/i.test(req.path)) res.set('X-Robots-Tag', 'noindex');
    next();
  });
  router.use(
    express.static(root, { index: false, redirect: false, extensions: false }),
  );
  return router;
}
