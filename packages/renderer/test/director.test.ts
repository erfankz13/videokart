import { describe, expect, it } from 'vitest';
import {
  settings,
  dimensions,
  moves,
  cuts,
  movement,
  suggested,
  detectBeats,
  drawDirected,
} from '../src/index.js';

describe('studio director', () => {
  it('isolates the G3 preset without mutating saved V2 preferences', () => {
    const saved = {
      classic: true,
      seconds: 60,
      ratio: '16:9',
      resolution: 1080,
      fps: 60,
      music: 3,
      story: true,
    } as const;
    const d = settings(saved);
    expect(d).toMatchObject({ seconds: 9, fps: 30, music: 0, story: false });
    expect(dimensions(d)).toEqual({ width: 720, height: 1280 });
    expect(dimensions(settings({ ...saved, classic: false }))).toEqual({
      width: 1920,
      height: 1080,
    });
  });
  it.each([
    ['9:16', 1080, 1920],
    ['4:5', 1080, 1350],
    ['1:1', 1080, 1080],
    ['16:9', 1920, 1080],
  ] as const)('scales %s with an even short edge', (ratio, width, height) => {
    expect(dimensions(settings({ ratio, resolution: 1080 }))).toEqual({
      width,
      height,
    });
  });
  it('keeps every image between the intro and outro even at maximum density', () => {
    const times = cuts(
      10,
      settings({ seconds: 5, story: true }),
      [0.5, 0.9, 1.15, 1.4, 1.8, 2, 2.4, 3.8, 4.2],
    );
    expect(times).toHaveLength(10);
    expect(times[0]).toBeCloseTo(0.85);
    expect(times.at(-1)).toBeLessThan(4);
    times
      .slice(1)
      .forEach((t, i) => expect(t - times[i]!).toBeGreaterThan(0.15));
  });
  it('snaps only nearby beats and keeps a stable no-audio path', () => {
    expect(cuts(3, settings(), [3.07, 5])).toEqual([0, 3.07, 6]);
    expect(cuts(3, settings({ sync: false }), [3.07])).toEqual([0, 3, 6]);
    expect(cuts(0, settings())).toEqual([]);
  });
  it('keeps all manual motion presets bounded, distinct and seekable', () => {
    const paths = moves.slice(1).map((_, i) =>
      [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const d = settings({ motion: i + 1, style: 1 });
        const a = movement(0, t, d);
        expect(a).toEqual(movement(4, t, d));
        expect(Math.abs(a.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(a.y)).toBeLessThanOrEqual(1);
        expect(a.scale).toBeGreaterThan(0);
        expect(a.scale).toBeLessThanOrEqual(1);
        return a;
      }),
    );
    expect(new Set(paths.map((p) => JSON.stringify(p))).size).toBe(12);
  });
  it('suggests enough time for a longer gallery or multiple text pages', () => {
    expect(suggested(1, 1)).toBe(9);
    expect(suggested(10, 1)).toBe(30);
    expect(suggested(2, 100)).toBe(60);
  });
  it('detects separated amplitude peaks and ignores silence', () => {
    const samples = new Float32Array(1000);
    const audio = {
      sampleRate: 1000,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;
    expect(detectBeats(audio)).toEqual([]);
    samples[200] = 1;
    samples[600] = 1;
    expect(detectBeats(audio)).toEqual([0.2, 0.6]);
  });
  it('draws all specification pages, then the branded end card', () => {
    const seen: string[] = [];
    const context = new Proxy(
      { fillText: (text: string) => seen.push(text) },
      { get: (target, key) => Reflect.get(target, key) ?? (() => undefined) },
    ) as unknown as CanvasRenderingContext2D;
    const frame = (ms: number) => {
      seen.length = 0;
      drawDirected(
        context,
        [],
        [],
        ms,
        { width: 720, height: 720 },
        {
          name: 'name',
          priceMode: 'hidden',
          amount: '',
          priceText: '',
          promotion: '',
          specs: ['A', 'B', 'C', 'D', 'E'],
          watermark: 'none',
        },
        settings({ story: true, seconds: 10, shop: 'shop', cta: 'order' }),
      );
      return seen;
    };
    expect(frame(3500)).toContain('D');
    expect(frame(6600)).toContain('E');
    expect(frame(9200)).toContain('order');
    expect(seen).toContain('shop');
    expect(seen).not.toContain('VideoKart.ir');
  });
});
