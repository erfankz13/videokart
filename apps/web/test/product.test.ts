import { describe, expect, it, vi } from 'vitest';
import {
  collectPhotos,
  displayPrice,
  emptyProduct,
  formatAmount,
  isLowResolution,
  move,
  problems,
  specifications,
  type ProductPhoto,
} from '../src/studio/product';

const image: ProductPhoto = {
  id: 'a',
  blob: new Blob(),
  name: 'a.png',
  width: 720,
  height: 1280,
};
describe('product editing', () => {
  it('requires a photo and a non-blank product name', () => {
    expect(problems(emptyProduct())).toHaveLength(2);
    expect(
      problems({ ...emptyProduct(), name: '  ', photos: [image] }),
    ).toHaveLength(1);
    expect(
      problems({ ...emptyProduct(), name: 'مدل X5', photos: [image] }),
    ).toEqual([]);
  });
  it.each(['۵٬۹۹۰٬۰۰۰', '٥٩٩٠٠٠٠', '5,990,000'])(
    'formats toman digits without floating-point rounding: %s',
    (text) => expect(formatAmount(text)).toBe('۵٬۹۹۰٬۰۰۰'),
  );
  it.each(['', '-19', '1.25', '1,2', '12kg'])(
    'rejects invalid prices: %s',
    (text) => expect(formatAmount(text)).toBeNull(),
  );
  it('retains the chosen hidden, numeric or replacement display mode', () => {
    const p = { ...emptyProduct(), amount: '۱۲۳', priceText: 'تماس بگیرید' };
    expect(displayPrice(p)).toBe('');
    expect(displayPrice({ ...p, priceMode: 'amount' })).toBe('۱۲۳ تومان');
    expect(displayPrice({ ...p, priceMode: 'custom' })).toBe('تماس بگیرید');
  });
  it('preserves order and mixed-language technical content', () => {
    expect(specifications(' ANC |نسخهٔ USB-C 3.2| | 2×4 GB ')).toEqual([
      'ANC',
      'نسخهٔ USB-C 3.2',
      '2×4 GB',
    ]);
  });
  it('moves a cover or chip without disturbing the remaining order', () => {
    expect(move(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });
  it('warns for a short edge below the provisional quality threshold', () => {
    expect(isLowResolution({ ...image, width: 479 })).toBe(true);
    expect(isLowResolution({ ...image, height: 480 })).toBe(false);
  });
  it('keeps valid files in a mixed selection and counts existing photos', async () => {
    const decode = vi
      .fn()
      .mockRejectedValueOnce(new Error('invalid'))
      .mockResolvedValue(image);
    const files = ['bad', 'a', 'b'].map((n) => new File([], n));
    const result = await collectPhotos(files, 9, decode);
    expect(result.photos).toEqual([image]);
    expect(result.errors).toHaveLength(2);
    expect(decode).toHaveBeenCalledTimes(2);
  });
  it('rejects a disguised unsupported file before decode', async () => {
    const result = await collectPhotos(
      [new File(['GIF89a'], 'fake.png', { type: 'image/png' })],
      0,
    );
    expect(result.photos).toEqual([]);
    expect(result.errors[0]).toContain('WebP');
  });
  it('does not silently trim specs to fit a future template', () => {
    const p = {
      ...emptyProduct(),
      photos: [image],
      name: 'X',
      specs: ['a', 'b'],
    };
    expect(problems(p)).toEqual([]);
    expect(problems(p, { maxSpecs: 1 })).toHaveLength(1);
    expect(p.specs).toEqual(['a', 'b']);
  });
});
