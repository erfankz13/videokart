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
  it('continues moving up to the transition without a stationary tail', () => {
    const pictures5 = Array.from({ length: 5 }, () => pictures[0]!);
    const slot = VIDEO_OUTPUT.durationMs / pictures5.length;
    const transitionStart = slot - TRANSITION_MS;
    const at = (time: number) => sceneAt(pictures5, time, area)[0]!.rectangle;
    expect(at(transitionStart - 1).width).toBeGreaterThan(
      at(transitionStart - 80).width,
    );
    expect(at(transitionStart + 80).width).toBeGreaterThan(
      at(transitionStart).width,
    );
  });
  it('keeps transforms and opacity continuous across both overlap boundaries', () => {
    const slot = VIDEO_OUTPUT.durationMs / pictures.length;
    for (const boundary of [slot - TRANSITION_MS, slot]) {
      const before = sceneAt(pictures, boundary - 0.001, area);
      const after = sceneAt(pictures, boundary + 0.001, area);
      for (const layer of before) {
        const matching = after.find((item) => item.index === layer.index);
        if (!matching) {
          expect(layer.opacity).toBeCloseTo(0, 5);
          continue;
        }
        expect(Math.abs(layer.opacity - matching.opacity)).toBeLessThan(
          0.00001,
        );
        expect(
          Math.abs(layer.rectangle.width - matching.rectangle.width),
        ).toBeLessThan(0.001);
        expect(
          Math.abs(layer.rectangle.left - matching.rectangle.left),
        ).toBeLessThan(0.001);
        expect(
          Math.abs(layer.rectangle.top - matching.rectangle.top),
        ).toBeLessThan(0.001);
      }
    }
    for (let time = slot - TRANSITION_MS; time < slot; time += 7) {
      const layers = sceneAt(pictures, time, area);
      expect(layers[0]!.opacity + layers[1]!.opacity).toBeCloseTo(1);
    }
  });
  it('uses a smooth first derivative at transition boundaries', () => {
    const slot = VIDEO_OUTPUT.durationMs / pictures.length;
    for (const boundary of [slot - TRANSITION_MS, slot]) {
      const sample = (time: number) => sceneAt(pictures, time, area);
      const incoming = boundary === slot ? 1 : 0;
      const width = (time: number) =>
        sample(time).find((layer) => layer.index === incoming)!.rectangle.width;
      const leftSlope = width(boundary) - width(boundary - 0.1);
      const rightSlope = width(boundary + 0.1) - width(boundary);
      expect(Math.abs(leftSlope - rightSlope)).toBeLessThan(0.001);
      const opacity = (time: number) =>
        sample(time).find((layer) => layer.index === incoming)!.opacity;
      expect(
        Math.abs(
          opacity(boundary) -
            opacity(boundary - 0.1) -
            (opacity(boundary + 0.1) - opacity(boundary)),
        ),
      ).toBeLessThan(0.00001);
    }
  });
  it('matches direct seeking to the same media time reached through playback', () => {
    const target = 2789;
    const played = Array.from({ length: target + 1 }, (_, time) => time)
      .map((time) => sceneAt(pictures, time, area))
      .at(-1);
    expect(played).toEqual(sceneAt(pictures, target, area));
  });
  it('uses no transition for one photo and keeps its transform changing', () => {
    const image = [pictures[1]!];
    const widths = [0, 2250, 4500, 6750, 9000].map((time) => {
      const layers = sceneAt(image, time, area);
      expect(layers).toHaveLength(1);
      expect(layers[0]!.opacity).toBe(1);
      return layers[0]!.rectangle.width;
    });
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(new Set(widths).size).toBe(5);
  });
  it('is deterministic for seeking and keeps every edge inside the image area', () => {
    const adjusted = pictures.map((image, index) => ({
      ...image,
      adjustment: { scale: 0.65 + index * 0.1, x: index % 2 ? 1 : -1, y: 1 },
    }));
    for (const count of [1, 2, 5])
      for (const variation of ['drift', 'rise', 'settle'] as const)
        for (let time = 0; time <= 9000; time += 37) {
          const images = Array.from(
            { length: count },
            (_, index) => adjusted[index % 3]!,
          );
          const layers = sceneAt(images, time, area, variation);
          expect(sceneAt(images, time, area, variation)).toEqual(layers);
          for (const { rectangle: r } of layers) {
            expect(r.left).toBeGreaterThanOrEqual(0);
            expect(r.top).toBeGreaterThanOrEqual(0);
            expect(r.left + r.width).toBeLessThanOrEqual(area.width + 0.001);
            expect(r.top + r.height).toBeLessThanOrEqual(area.height + 0.001);
          }
        }
  });
});
