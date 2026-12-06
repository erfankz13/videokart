import {
  drawScene,
  type MotionVariation,
  type SceneImage,
} from './timeline.js';

export const TEMPLATE_IDS = ['tech', 'industrial', 'minimal'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
export const ACCENTS = {
  violet: '#ae35ef',
  blue: '#397ef3',
  cyan: '#20bed1',
  orange: '#f28738',
  rose: '#ee479b',
} as const;
export type AccentId = keyof typeof ACCENTS;

export interface CompositionInput {
  template?: TemplateId;
  accent?: AccentId;
  motionStyle?: MotionVariation;
  name: string;
  priceMode: 'amount' | 'hidden' | 'custom';
  amount: string;
  priceText: string;
  promotion: string;
  specs: readonly string[];
  shopHandle?: string;
  watermark?: 'free-placeholder' | 'none';
}
export interface ResolvedComposition {
  template: TemplateId;
  accent: AccentId;
  color: string;
  motion: MotionVariation;
  name: string;
  price: string;
  promotion: string;
  specs: readonly string[];
  watermark: 'free-placeholder' | 'none';
}
export function specificationCapacity(hasPrice: boolean) {
  return hasPrice ? 4 : 8;
}
export const TEMPLATE_MOTION: Record<TemplateId, MotionVariation> = {
  tech: 'drift',
  industrial: 'rise',
  minimal: 'settle',
};
export function resolveComposition(
  input: CompositionInput,
): ResolvedComposition {
  const template = TEMPLATE_IDS.includes(input.template as TemplateId)
    ? input.template!
    : 'tech';
  const accent = Object.hasOwn(ACCENTS, input.accent ?? '')
    ? input.accent!
    : 'violet';
  const motion =
    input.motionStyle === 'drift' ||
    input.motionStyle === 'rise' ||
    input.motionStyle === 'settle'
      ? input.motionStyle
      : TEMPLATE_MOTION[template];
  const digits = input.amount
    .trim()
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660));
  const amount = /^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)$/.test(digits)
    ? BigInt(digits.replace(/[,٬]/g, '')).toLocaleString('fa-IR') + ' تومان'
    : '';
  return {
    template,
    accent,
    color: ACCENTS[accent],
    motion,
    name: input.name.trim(),
    price:
      input.priceMode === 'custom'
        ? input.priceText.trim()
        : input.priceMode === 'amount'
          ? amount
          : '',
    promotion: input.promotion.trim(),
    specs: input.specs,
    watermark: input.watermark ?? 'free-placeholder',
  };
}

const font = (size: number, weight = 600) =>
  `${weight} ${size}px Vazirmatn, Tahoma, sans-serif`;
function label(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  width: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'right',
) {
  ctx.font = font(size);
  ctx.direction = /[\u0600-\u06ff]/.test(value) ? 'rtl' : 'ltr';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, width);
}
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Draw the whole portrait from one media time; export can call this same function later. */
export function drawComposition(
  ctx: CanvasRenderingContext2D,
  images: readonly HTMLImageElement[],
  photos: readonly SceneImage[],
  timeMs: number,
  size: { width: number; height: number },
  input: CompositionInput,
) {
  const c = resolveComposition(input);
  ctx.save();
  ctx.setTransform(size.width / 360, 0, 0, size.height / 640, 0, 0);
  const tech = c.template === 'tech';
  const industrial = c.template === 'industrial';
  const bg = tech ? '#130b26' : industrial ? '#171a20' : '#f5f0e7';
  const ink = c.template === 'minimal' ? '#302b32' : '#fff';
  const photoTop = tech ? 106 : industrial ? 96 : 90;
  const photoHeight = tech ? 400 : industrial ? 408 : 420;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 640);
  ctx.save();
  ctx.translate(0, photoTop);
  ctx.beginPath();
  ctx.rect(0, 0, 360, photoHeight);
  ctx.clip();
  drawScene(
    ctx,
    images,
    photos,
    timeMs,
    { width: 360, height: photoHeight },
    c.motion,
  );
  ctx.restore();
  if (!photos.length) {
    label(
      ctx,
      'تصویر محصول شما',
      180,
      photoTop + photoHeight / 2,
      300,
      18,
      '#fff',
      'center',
    );
  }
  if (tech) {
    ctx.fillStyle = c.color;
    ctx.fillRect(0, 0, 7, 640);
    ctx.fillRect(24, 88, 312, 2);
    label(ctx, 'TECH / 01', 336, 22, 300, 11, c.color);
  } else if (industrial) {
    ctx.fillStyle = c.color;
    ctx.fillRect(0, 0, 360, 9);
    ctx.fillRect(24, 81, 52, 4);
    label(ctx, 'INDUSTRIAL  /  02', 336, 26, 300, 11, c.color);
  } else {
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(18, 18, 324, 604);
    label(ctx, 'MINIMAL  /  03', 330, 29, 300, 10, c.color);
  }
  label(
    ctx,
    c.name,
    332,
    tech ? 62 : industrial ? 59 : 60,
    304,
    tech ? 25 : industrial ? 23 : 21,
    ink,
  );
  if (c.promotion) {
    const text = c.promotion;
    roundRect(
      ctx,
      tech ? 23 : 24,
      photoTop + 12,
      118,
      28,
      tech ? 14 : industrial ? 4 : 2,
      tech ? c.color : industrial ? '#171a20e6' : '#f5f0e7e8',
      c.color,
    );
    label(
      ctx,
      text,
      131,
      photoTop + 26,
      99,
      12,
      tech ? '#fff' : industrial ? c.color : ink,
    );
  }
  const footer = photoTop + photoHeight;
  if (industrial) {
    ctx.fillStyle = '#242a31';
    ctx.fillRect(0, footer, 360, 640 - footer);
  }
  if (c.price) {
    const x = tech ? 28 : industrial ? 24 : 336;
    if (tech) roundRect(ctx, 22, footer + 12, 316, 36, 10, c.color);
    label(
      ctx,
      c.price,
      x,
      footer + 30,
      302,
      tech ? 17 : 16,
      tech ? '#fff' : industrial ? c.color : ink,
      tech || industrial ? 'left' : 'right',
    );
  }
  const specsTop = footer + (c.price ? 55 : 16);
  const capacity = specificationCapacity(Boolean(c.price));
  const visibleSpecs =
    c.specs.length > capacity
      ? [
          ...c.specs.slice(0, capacity - 1),
          `+${c.specs.length - capacity + 1} مشخصهٔ دیگر`,
        ]
      : c.specs;
  visibleSpecs.forEach((spec, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 186 - column * 162;
    const y = specsTop + row * 25;
    roundRect(
      ctx,
      x,
      y,
      150,
      21,
      tech ? 11 : industrial ? 3 : 10,
      tech ? '#32134b' : industrial ? '#333b44' : '#fffaf2',
      tech ? c.color : industrial ? '#79838e' : '#ddd3c4',
    );
    label(ctx, spec, x + 140, y + 11, 130, 11, ink);
  });
  if (c.watermark === 'free-placeholder' || input.shopHandle?.trim()) {
    label(
      ctx,
      c.watermark === 'free-placeholder'
        ? 'VideoKart.ir'
        : (input.shopHandle?.trim().slice(0, 24) ?? ''),
      c.template === 'minimal' ? 28 : 335,
      626,
      128,
      10,
      c.template === 'minimal' ? '#625a66' : '#e8dbe8',
      c.template === 'minimal' ? 'left' : 'right',
    );
  }
  ctx.restore();
}
