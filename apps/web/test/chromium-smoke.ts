import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';

const base = new URL(process.env.STUDIO_URL ?? 'http://127.0.0.1:5173');
const output =
  process.env.SCREENSHOT_DIR ?? join(tmpdir(), 'videokart-i1-review');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
});
const context = await browser.newContext({
  colorScheme: 'dark',
  locale: 'fa-IR',
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));
const network: string[] = [];
context.on('request', (req) => {
  const url = new URL(req.url());
  if (!['http:', 'https:'].includes(url.protocol)) return;
  if (
    url.origin !== base.origin ||
    !['GET', 'HEAD'].includes(req.method()) ||
    url.pathname.startsWith('/api/')
  )
    network.push(req.method() + ' ' + url.pathname);
});

async function shot(name: string) {
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  await page.screenshot({
    path: join(output, name + '.png'),
    animations: 'disabled',
  });
}
async function theme(value: 'light' | 'dark') {
  if ((await page.locator('html').getAttribute('data-theme')) !== value)
    await page.locator('.theme').click();
  await page.locator('html[data-theme="' + value + '"]').waitFor();
}
async function sampleImages(page: Page) {
  const source = await readFile(
    new URL('../public/aurora/headphones.webp', import.meta.url),
  );
  const images = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = 'data:image/webp;base64,' + data;
    await image.decode();
    const crops: [number, number, number, number, string][] = [
      [0, 155, 512, 670, 'image/png'],
      [0, 295, 512, 512, 'image/jpeg'],
      [0, 330, 512, 300, 'image/webp'],
    ];
    return crops.map(([x, y, width, height, mimeType]) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable for fixture preparation');
      ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
      return { mimeType, encoded: canvas.toDataURL(mimeType).split(',')[1]! };
    });
  }, source.toString('base64'));
  return images.map(({ mimeType, encoded }, i) => ({
    name: 'aura-' + i + '.' + mimeType.slice(6),
    mimeType,
    buffer: Buffer.from(encoded, 'base64'),
  }));
}
try {
  await page.goto(base.href);
  await page.locator('html[data-theme="dark"]').waitFor();
  await shot('landing-dark');
  await page.getByRole('link', { name: 'ساخت اولین ویدیو' }).click();
  await page.getByText('پیش‌نویس جدید', { exact: true }).waitFor();
  await shot('studio-empty');
  await page.getByRole('button', { name: 'ذخیره و بازبینی محصول' }).click();
  await page.getByText('نام محصول را وارد کنید.').waitFor();
  assert.equal(await page.locator('input[type=file]').isVisible(), false);
  const images = await sampleImages(page);
  const input = page.locator('input[type=file]');
  await input.setInputFiles([
    {
      name: 'broken.png',
      mimeType: 'image/png',
      buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    },
    images[0]!,
  ]);
  await page.getByText(/تصویر خوانده نشد/).waitFor();
  assert.equal(await page.locator('.thumb').count(), 1);
  await input.setInputFiles(images.slice(1));
  await page.locator('.thumb').nth(2).waitFor();
  const firstName = 'هدفون بی‌سیم AURA 01';
  await page.getByLabel(/نام محصول/).fill(firstName);
  await page.getByLabel(/نشان تبلیغاتی/).fill('فروش ویژه');
  await page.getByRole('button', { name: 'مبلغ', exact: true }).click();
  await page.getByLabel('مبلغ به تومان').fill('۵٬۹۹۰٬۰۰۰');
  const spec = page.locator('#spec-input');
  await spec.evaluate((field) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Bluetooth 5.3 | ANC');
    field.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await spec.fill('باتری ۳۰ ساعته');
  await spec.press('Enter');
  await page.getByRole('button', { name: 'ذخیره و بازبینی محصول' }).click();
  await page.getByRole('dialog', { name: 'بازبینی محصول' }).waitFor();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByText('ذخیره‌شده روی دستگاه', { exact: true }).waitFor();
  assert.equal(await page.getByLabel(/نام محصول/).inputValue(), firstName);
  assert.equal(await page.locator('.thumb').count(), 3);
  assert.equal(await page.locator('.poster-specs bdi').count(), 3);
  assert.equal(
    await page.locator('.poster-bottom strong').innerText(),
    '۵٬۹۹۰٬۰۰۰ تومان',
  );

  async function slider(label: string, value: string) {
    await page.getByLabel(label, { exact: true }).evaluate((element, value) => {
      const input = element as HTMLInputElement;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  }
  await slider('اندازهٔ تصویر', '0.65');
  await slider('جایگاه افقی', '0.8');
  await slider('جایگاه عمودی', '-0.7');
  await page.getByText('ذخیره‌شده روی دستگاه', { exact: true }).waitFor();
  await page.reload();
  await page.getByText('ذخیره‌شده روی دستگاه', { exact: true }).waitFor();
  assert.equal(
    await page.getByLabel('اندازهٔ تصویر', { exact: true }).inputValue(),
    '0.65',
  );
  await page
    .getByLabel('تصویر پیش‌نمایش', { exact: true })
    .selectOption({ index: 1 });
  assert.equal(
    await page.getByLabel('اندازهٔ تصویر', { exact: true }).inputValue(),
    '1',
  );
  await slider('اندازهٔ تصویر', '0.5');
  await page.getByRole('button', { name: 'بازنشانی قاب‌بندی' }).click();
  assert.equal(
    await page.getByLabel('اندازهٔ تصویر', { exact: true }).inputValue(),
    '1',
  );
  await page
    .getByLabel('تصویر پیش‌نمایش', { exact: true })
    .selectOption({ index: 0 });
  assert.equal(
    await page.getByLabel('اندازهٔ تصویر', { exact: true }).inputValue(),
    '0.65',
  );
  for (const [size, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const mode of ['light', 'dark'] as const) {
      await theme(mode);
      await shot('studio-' + size + '-' + mode);
      for (const index of [0, 1, 2]) {
        await page
          .getByLabel('تصویر پیش‌نمایش', { exact: true })
          .selectOption({ index });
        await page
          .locator('.foreground-image img')
          .evaluate(async (img) => await (img as HTMLImageElement).decode());
        const outer = await page.locator('.foreground-area').boundingBox();
        const inner = await page.locator('.foreground-image').boundingBox();
        assert.ok(
          outer &&
            inner &&
            inner.x >= outer.x - 0.5 &&
            inner.y >= outer.y - 0.5 &&
            inner.x + inner.width <= outer.x + outer.width + 0.5 &&
            inner.y + inner.height <= outer.y + outer.height + 0.5,
        );
        if (mode === 'dark')
          await shot(
            'framing-' +
              size +
              '-' +
              ['portrait', 'square', 'landscape'][index],
          );
      }
      await page
        .getByLabel('تصویر پیش‌نمایش', { exact: true })
        .selectOption({ index: 0 });

      if (size === 'mobile')
        await page.screenshot({
          path: join(output, 'studio-mobile-full-' + mode + '.png'),
          fullPage: true,
          animations: 'disabled',
        });
    }
  }
  await page.getByRole('button', { name: 'بزرگ‌نمایی پیش‌نمایش' }).click();
  await page
    .getByRole('dialog', { name: 'پیش‌نمایش ثابت' })
    .locator('.poster-image img')
    .waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'ویرایش مشخصه ANC' }).click();
  await page.getByRole('button', { name: 'جایگاه قبل' }).click();
  await page.getByLabel('متن مشخصه').fill('ANC فعال');
  await page.getByRole('button', { name: 'ثبت تغییر' }).click();
  assert.equal(
    await page.locator('.poster-specs bdi').first().innerText(),
    'ANC فعال',
  );
  await page.getByRole('button', { name: 'ویرایش مشخصه ANC فعال' }).click();
  await page.getByRole('button', { name: 'حذف مشخصه' }).click();
  assert.equal(await page.locator('.poster-specs bdi').count(), 2);
  await page.getByRole('button', { name: 'مخفی', exact: true }).click();
  assert.equal(await page.locator('.poster-bottom strong').count(), 0);
  await page.getByRole('button', { name: 'متن دلخواه', exact: true }).click();
  await page.getByLabel('متن جایگزین قیمت').fill('استعلام قیمت');
  assert.equal(
    await page.locator('.poster-bottom strong').innerText(),
    'استعلام قیمت',
  );
  await page.setViewportSize({ width: 320, height: 750 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await theme('light');
  await page.reload();
  await page.locator('html[data-theme="light"]').waitFor();
  const thumb = page.locator('.thumb').nth(2);
  await thumb.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'انتخاب به‌عنوان جلد' }).click();
  await page
    .getByLabel('تصویر پیش‌نمایش', { exact: true })
    .selectOption({ index: 0 });
  await page.locator('.poster-image img[alt="aura-2.webp"]').waitFor();
  await input.setInputFiles(images);
  await page.getByText(/حداکثر پنج تصویر مجاز/).waitFor();
  assert.equal(await page.locator('.thumb').count(), 5);
  await page.locator('.thumb').last().click();
  await page.getByRole('button', { name: 'حذف تصویر', exact: true }).click();
  assert.equal(await page.locator('.thumb').count(), 4);
  await page.getByRole('button', { name: 'پاک کردن پیش‌نویس' }).click();
  await page.getByRole('button', { name: 'انصراف' }).click();
  assert.equal(await page.locator('.thumb').count(), 4);
  await page.getByRole('button', { name: 'پاک کردن پیش‌نویس' }).click();
  await page.getByRole('button', { name: 'بله، پاک شود' }).click();
  await page.getByText('پیش‌نویس پاک شد.').waitFor();
  await page.reload();
  await page.getByText('پیش‌نویس جدید', { exact: true }).waitFor();
  assert.equal(await page.locator('.thumb').count(), 0);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new DOMException('Unavailable', 'SecurityError');
      },
    }),
  );
  await page.reload();
  await page.getByText(/ذخیره روی دستگاه انجام نشد/).waitFor();
  await page.getByLabel(/نام محصول/).fill('محصول آفلاین');
  await page.locator('.poster h3').getByText('محصول آفلاین').waitFor();
  assert.deepEqual(network, []);
  assert.deepEqual(errors, []);
  console.log(
    'Verified Chromium',
    browser.version(),
    'across both themes, local editing, persistence, keyboard access and privacy. Screenshots:',
    output,
  );
} finally {
  await browser.close();
}
