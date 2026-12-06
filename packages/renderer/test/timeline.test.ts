import { describe, it, expect } from 'vitest';
import { sceneAt, VIDEO_OUTPUT, TRANSITION_MS } from '../src/index.js';
const pictures = [
  { width: 1600, height: 900 },
  { width: 900, height: 900 },
  { width: 900, height: 1600 },
];
const area = { width: 360, height: 640 };
describe('time based scenes', () => {
  it('keeps one photo moving for the full nine seconds', () => {
    expect(sceneAt(pictures.slice(0, 1), 0, area)).toHaveLength(1);
    expect(
      sceneAt(pictures.slice(0, 1), 9000, area)[0]?.rectangle.width,
    ).toBeGreaterThan(
      sceneAt(pictures.slice(0, 1), 0, area)[0]!.rectangle.width,
    );
  });
  it('blends neighboring photos without gaps', () => {
    const slot = VIDEO_OUTPUT.durationMs / pictures.length;
    const before = sceneAt(pictures, slot - TRANSITION_MS - 1, area);
    const middle = sceneAt(pictures, slot - TRANSITION_MS / 2, area);
    expect(before).toHaveLength(1);
    expect(middle.map((layer) => layer.index)).toEqual([0, 1]);
    expect(middle[0]!.opacity + middle[1]!.opacity).toBeCloseTo(1);
    expect(sceneAt(pictures, slot, area)[0]?.index).toBe(1);
  });
  it('is deterministic for seeking and keeps every edge inside the image area', () => {
    for (const variation of ['drift', 'rise', 'settle'] as const)
      for (let time = 0; time <= 9000; time += 37) {
        const layers = sceneAt(pictures, time, area, variation);
        expect(sceneAt(pictures, time, area, variation)).toEqual(layers);
        for (const { rectangle: r } of layers) {
          expect(r.left).toBeGreaterThanOrEqual(0);
          expect(r.top).toBeGreaterThanOrEqual(0);
          expect(r.left + r.width).toBeLessThanOrEqual(area.width + 0.001);
          expect(r.top + r.height).toBeLessThanOrEqual(area.height + 0.001);
        }
      }
  });
});
