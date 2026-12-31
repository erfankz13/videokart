import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { createServer } from 'vite';
import { createElement, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';

const domain = 'https://videokart.ir';
const pages = [
  [
    'about',
    'درباره ویدیوکارت | استودیوی آنلاین معرفی محصول',
    'با ویدیوکارت و شیوهٔ ساخت ویدیوی فروشگاهی از عکس و مشخصات محصول در مرورگر آشنا شوید.',
  ],
  [
    'contact',
    'تماس با ویدیوکارت | پشتیبانی و پیگیری سفارش',
    'برای راهنمایی ساخت کلیپ، پیگیری پرداخت و اشتراک یا پیشنهاد همکاری با پشتیبانی ویدیوکارت تماس بگیرید.',
  ],
  [
    'index',
    'ویدیوکارت | ساخت ویدیو از عکس محصول آنلاین',
    'با ویدیوکارت از ۱ تا ۱۰ عکس محصول، کلیپ تبلیغاتی برای فروشگاه و ریلز اینستاگرام بسازید. قیمت، مشخصات و موسیقی اضافه کنید و اولین ویدیو را رایگان بگیرید.',
  ],
  [
    'pricing',
    'تعرفه و مقایسه اشتراک‌های ویدیوکارت',
    'پلن رایگان، بیسیک و پرو را از نظر قیمت، تعداد خروجی و امکانات ساخت ویدیوی محصول مقایسه کنید. پرداخت از طریق زرین‌پال انجام می‌شود.',
  ],
  [
    'terms',
    'قوانین استفاده | ویدیوکارت',
    'شرایط استفاده از استودیو، مسئولیت محتوای محصول، حساب کاربری و نحوه محاسبه سهمیه ساخت ویدیو.',
  ],
  [
    'privacy',
    'حریم خصوصی | ویدیوکارت',
    'نحوه پردازش محلی عکس و ویدیو، نگهداری پیش‌نویس و استفاده از اطلاعات حساب و سفارش‌ها در ویدیوکارت.',
  ],
  [
    'refund',
    'بازگشت وجه و پیگیری سفارش | ویدیوکارت',
    'راهنمای بررسی وضعیت پرداخت، مغایرت سهمیه و پیگیری سفارش ویدیوکارت.',
  ],
] as const;
const shell = await readFile('dist/index.html', 'utf8');
const assets = await readdir('dist/assets');
const font = assets.find((name) => name.startsWith('vazirmatn-arabic-'));
const preload = font
  ? '<link rel="preload" href="/assets/' +
    font +
    '" as="font" type="font/woff2" crossorigin>'
  : '';
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
const urls: string[] = [];
try {
  const App = (await server.ssrLoadModule('/src/App.tsx'))
    .default as ComponentType<{ path: string }>;
  const { guides } = (await server.ssrLoadModule(
    '/src/Guides.tsx',
  )) as typeof import('./src/Guides');
  const guidePages = guides.map(
    (g) => [g.slug, g.title + ' | ویدیوکارت', g.description] as const,
  );
  const {
    default: Blog,
    posts,
    blogTitle,
    blogDescription,
  } = (await server.ssrLoadModule(
    '/src/Blog.tsx',
  )) as typeof import('./src/Blog');
  await mkdir('dist/blog', { recursive: true });
  const blogPages = [
    ['blog', blogTitle, blogDescription] as const,
    ...posts.map(
      (p) =>
        ['blog/' + p.slug, p.title + ' | ویدیوکارت', p.description] as const,
    ),
  ];
  for (const [file, title, description] of [
    ...pages,
    ...guidePages,
    ...blogPages,
  ]) {
    const path = file === 'index' ? '/' : '/' + file;
    const url = domain + path;
    urls.push(url);
    const post = posts.find((p) => 'blog/' + p.slug === file);
    const image =
      !post && !guides.some((g) => g.slug === file)
        ? domain + '/share.png'
        : domain +
          '/aurora/' +
          (post?.image ??
            guides.find((g) => g.slug === file)?.demo ??
            'headphones') +
          '.webp';
    const content = renderToString(
      createElement(file === 'blog' || post ? Blog : App, { path }),
    );
    const schema = post
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description,
          image,
          mainEntityOfPage: url,
          inLanguage: 'fa-IR',
          author: {
            '@type': 'Organization',
            name: 'تیم ویدیوکارت',
            url: domain + '/',
          },
        }
      : undefined;
    const metadata = `<title>${title}</title>
 <meta name="description" content="${description}">
 <link rel="canonical" href="${url}">
 <meta property="og:type" content="${post ? 'article' : 'website'}">
 <meta property="og:locale" content="fa_IR">
 <meta property="og:site_name" content="ویدیوکارت">
 <meta property="og:title" content="${title}">
 <meta property="og:description" content="${description}">
 <meta property="og:url" content="${url}">
 <meta property="og:image" content="${image}">
 ${schema ? '<script type="application/ld+json">' + JSON.stringify(schema) + '</script>' : ''}
 <meta name="twitter:card" content="${image.endsWith('/share.png') ? 'summary_large_image' : 'summary'}">
 <meta name="twitter:image" content="${image}">
 ${
   path === '/'
     ? `<script type="application/ld+json">${JSON.stringify({
         '@context': 'https://schema.org',
         '@graph': [
           {
             '@type': 'Organization',
             '@id': domain + '/#organization',
             name: 'ویدیوکارت',
             alternateName: 'VideoKart',
             url,
             logo: domain + '/icon-192.png',
             email: 'info@videokart.ir',
             contactPoint: {
               '@type': 'ContactPoint',
               contactType: 'customer support',
               email: 'info@videokart.ir',
               url: domain + '/contact',
               availableLanguage: 'fa',
             },
           },
           {
             '@type': 'WebSite',
             publisher: { '@id': domain + '/#organization' },
             name: 'ویدیوکارت',
             alternateName: 'VideoKart',
             url,
             inLanguage: 'fa-IR',
           },
           {
             '@type': 'WebApplication',
             provider: { '@id': domain + '/#organization' },
             name: 'ویدیوکارت',
             url,
             description,
             applicationCategory: 'MultimediaApplication',
             operatingSystem: 'Any',
             inLanguage: 'fa-IR',
             offers: {
               '@type': 'Offer',
               name: 'اولین خروجی رایگان',
               price: 0,
               priceCurrency: 'IRR',
             },
           },
         ],
       })}</script>`
     : ''
 }
 ${preload}`;
    const html = shell
      .replace('<title>VideoKart</title>', metadata)
      .replace(
        '<div id="root"></div>',
        () =>
          (path === '/pricing'
            ? '<div id="root">'
            : '<div id="root" data-static>') +
          content +
          '</div>',
      );
    if (!html.includes('<h1>') || !html.includes('rel="canonical"'))
      throw Error('Missing public page markup');
    await writeFile('dist/' + file + '.html', html);
  }
} finally {
  await server.close();
}
await writeFile(
  'dist/private.html',
  shell.replace(
    '<title>VideoKart</title>',
    '<title>ویدیوکارت</title><meta name="robots" content="noindex, nofollow">' +
      preload,
  ),
);
await writeFile(
  'dist/robots.txt',
  'User-agent: *\nAllow: /\nSitemap: ' + domain + '/sitemap.xml\n',
);
await writeFile(
  'dist/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map((url) => '<url><loc>' + url + '</loc></url>').join('') +
    '</urlset>',
);
for (const file of assets.filter((name) => /\.(js|css)$/.test(name))) {
  const input = 'dist/assets/' + file;
  const data = await readFile(input);
  if (data.length < 1024) continue;
  await writeFile(input + '.br', brotliCompressSync(data));
  await writeFile(input + '.gz', gzipSync(data, { level: 9 }));
}
