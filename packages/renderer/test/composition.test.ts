import { describe, expect, it } from 'vitest';
import {
  ACCENTS,
  drawComposition,
  resolveComposition,
  TEMPLATE_IDS,
  type CompositionInput,
} from '../src/index.js';

const base: CompositionInput = {
  name: 'هدفون AURA 01',
  priceMode: 'amount',
  amount: '5990000',
  priceText: '',
  promotion: 'فروش ویژه',
  specs: ['ANC', 'Bluetooth 5.3', 'باتری ۳۰ ساعت'],
};
function render(input: CompositionInput, time = 2800) {
  const calls: unknown[][] = [];
  const context = new Proxy(
    {},
    {
      get(_target, key) {
        if (
          typeof key === 'string' &&
          [
            'save',
            'restore',
            'setTransform',
            'fillRect',
            'strokeRect',
            'translate',
            'clearRect',
            'beginPath',
            'roundRect',
            'rect',
            'clip',
            'fill',
            'stroke',
            'fillText',
          ].includes(key)
        )
          return (...args: unknown[]) => {
            calls.push([key, ...args]);
          };
        return undefined;
      },
      set() {
        return true;
      },
    },
  ) as CanvasRenderingContext2D;
  drawComposition(context, [], [], time, { width: 360, height: 640 }, input);
  return calls;
}
describe('template composition', () => {
  it.each(TEMPLATE_IDS)(
    'resolves and draws %s with its own layout and motion',
    (template) => {
      const result = resolveComposition({ ...base, template });
      expect(result.template).toBe(template);
      expect(result.motion).toBeDefined();
      expect(render({ ...base, template })).toContainEqual([
        'fillText',
        base.name,
        332,
        expect.any(Number),
        304,
      ]);
    },
  );
  it('switches templates without changing facts and gives each a distinct drawing', () => {
    const drawings = TEMPLATE_IDS.map((template) =>
      render({ ...base, template }),
    );
    expect(new Set(drawings.map((value) => JSON.stringify(value))).size).toBe(
      3,
    );
    for (const template of TEMPLATE_IDS) {
      const resolved = resolveComposition({ ...base, template });
      expect(resolved.specs).toEqual(base.specs);
      expect(resolved.name).toBe(base.name);
    }
  });
  it('uses only preset accent colors', () => {
    for (const accent of Object.keys(ACCENTS) as (keyof typeof ACCENTS)[])
      expect(resolveComposition({ ...base, accent }).color).toBe(
        ACCENTS[accent],
      );
    expect(
      resolveComposition({ ...base, accent: 'invalid' as 'violet' }).color,
    ).toBe(ACCENTS.violet);
  });
  it('handles hidden, amount and replacement price modes', () => {
    expect(resolveComposition({ ...base, priceMode: 'hidden' }).price).toBe('');
    expect(resolveComposition(base).price).toContain('تومان');
    expect(
      resolveComposition({
        ...base,
        priceMode: 'custom',
        priceText: 'تماس بگیرید',
      }).price,
    ).toBe('تماس بگیرید');
  });
  it('draws optional promotion and ordered specification chips', () => {
    const calls = render(base);
    const text = calls
      .filter((entry) => entry[0] === 'fillText')
      .map((entry) => entry[1]);
    expect(text).toContain('فروش ویژه');
    expect(
      text.filter((value) => base.specs.includes(value as string)),
    ).toEqual(base.specs);
    expect(text).toContain('VideoKart.ir');
    expect(
      render({ ...base, promotion: '' }).some(
        (entry) => entry[0] === 'fillText' && entry[1] === 'فروش ویژه',
      ),
    ).toBe(false);
  });
  it('keeps motion and preview output deterministic at a fixed time', () => {
    const input = {
      ...base,
      template: 'industrial' as const,
      motionStyle: 'drift' as const,
    };
    expect(resolveComposition(input).motion).toBe('drift');
    expect(render(input, 4512)).toEqual(render(input, 4512));
    expect(render({ ...input, template: 'minimal' }, 4512)).not.toEqual(
      render(input, 4512),
    );
  });
  it('restores legacy drafts with default template, accent and motion', () => {
    expect(resolveComposition(base)).toMatchObject({
      template: 'tech',
      accent: 'violet',
      motion: 'drift',
    });
  });
});
