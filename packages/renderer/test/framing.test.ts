import { describe, it, expect } from 'vitest';
import { frameImage, normalizeAdjustment } from '../src/framing.js';
describe('foreground framing', () => {
  it.each([
    { width: 1600, height: 900 },
    { width: 900, height: 900 },
    { width: 900, height: 1600 },
  ])('contains the complete $width by $height image', (image) => {
    const rect = frameImage(image, { width: 720, height: 1280 });
    expect(rect.width / rect.height).toBeCloseTo(image.width / image.height);
    expect(rect.width).toBeLessThanOrEqual(720);
    expect(rect.height).toBeLessThanOrEqual(1280);
    expect(Math.max(rect.width / 720, rect.height / 1280)).toBeCloseTo(1);
    for (const scale of [0.25, 0.5, 1, 2])
      for (const x of [-10, -1, 0, 1, 10])
        for (const y of [-10, -1, 0, 1, 10]) {
          const r = frameImage(
            image,
            { width: 720, height: 1280 },
            { scale, x, y },
          );
          expect(r.left).toBeGreaterThanOrEqual(0);
          expect(r.top).toBeGreaterThanOrEqual(0);
          expect(r.left + r.width).toBeLessThanOrEqual(720);
          expect(r.top + r.height).toBeLessThanOrEqual(1280);
        }
  });
  it('handles old drafts and invalid adjustment values', () => {
    expect(normalizeAdjustment()).toEqual({ scale: 1, x: 0, y: 0 });
    expect(normalizeAdjustment({ scale: NaN, x: Infinity, y: -99 })).toEqual({
      scale: 1,
      x: 0,
      y: -1,
    });
  });
  it('rejects unusable geometry', () => {
    expect(() =>
      frameImage({ width: 0, height: 12 }, { width: 720, height: 1280 }),
    ).toThrow(RangeError);
  });
});
