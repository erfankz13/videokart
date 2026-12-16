import { frameImage, normalizeAdjustment } from './framing.js';
import {
  drawComposition,
  resolveComposition,
  type CompositionInput,
} from './composition.js';
import type { SceneImage } from './timeline.js';

export const ratios = {
  '9:16': [9, 16],
  '1:1': [1, 1],
  '4:5': [4, 5],
  '16:9': [16, 9],
} as const;
export const moves = [
  'خودکار',
  'حرکت به راست',
  'حرکت به چپ',
  'صعود',
  'فرود',
  'نزدیک‌شدن',
  'دورشدن',
  'مورب بالا',
  'مورب پایین',
  'قوس',
  'شناور',
  'عمق لایه‌ای',
  'تپش',
] as const;
export const looks = [
  'Tech',
  'Industrial',
  'Minimal',
  'Luxury',
  'Neon',
  'Editorial',
] as const;
export interface Direction {
  classic: boolean;
  ratio: keyof typeof ratios;
  seconds: number;
  resolution: 720 | 1080;
  fps: 24 | 30 | 60;
  format: 'auto' | 'mp4' | 'webm';
  quality: number;
  style: number;
  motion: number;
  transition: number;
  mix: number;
  story: boolean;
  font: string;
  textSize: number;
  align: 'left' | 'center' | 'right';
  accent: string;
  background: number;
  solid: string;
  theme: number;
  music: number;
  gain: number;
  offset: number;
  loop: boolean;
  fadeIn: number;
  fadeOut: number;
  sync: boolean;
  shop: string;
  phone: string;
  handle: string;
  cta: string;
  brandColor: string;
  outro: boolean;
  animation: number;
  priceAt: number;
  promoAt: number;
  specsAt: number;
}
export const defaults: Direction = {
  classic: false,
  ratio: '9:16',
  seconds: 9,
  resolution: 720,
  fps: 30,
  format: 'auto',
  quality: 2,
  style: 2,
  motion: 0,
  transition: 0,
  mix: 450,
  story: false,
  font: 'Vazirmatn',
  textSize: 1,
  align: 'right',
  accent: '',
  background: 0,
  solid: '#161322',
  theme: 0,
  music: 0,
  gain: 0.45,
  offset: 0,
  loop: true,
  fadeIn: 0.5,
  fadeOut: 1,
  sync: true,
  shop: '',
  phone: '',
  handle: '',
  cta: '',
  brandColor: '#a069ff',
  outro: false,
  animation: 0,
  priceAt: -1,
  promoAt: -1,
  specsAt: -1,
};
export function settings(input?: Partial<Direction>): Direction {
  if (input?.classic) return { ...defaults, classic: true };
  return { ...defaults, ...input };
}
export function dimensions(d: Direction) {
  const [a, b] = ratios[d.ratio];
  const unit = d.resolution / Math.min(a, b);
  return {
    width: Math.round((unit * a) / 2) * 2,
    height: Math.round((unit * b) / 2) * 2,
  };
}
export function suggested(count: number, specs: number) {
  return Math.min(60, Math.max(9, count * 3, Math.ceil(specs / 4) * 4 + 4));
}
export function cuts(
  count: number,
  d: Direction,
  beats: readonly number[] = [],
) {
  const first = d.story ? d.seconds * 0.17 : 0;
  const last = d.story || d.outro ? d.seconds * 0.8 : d.seconds;
  const slot = (last - first) / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => {
    const ideal = first + i * slot;
    if (!i || !d.sync || !beats.length) return ideal;
    const best = beats.reduce((a, b) =>
      Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a,
    );
    return Math.abs(best - ideal) < Math.min(0.4, slot * 0.22) ? best : ideal;
  });
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
export function movement(i: number, t: number, d: Direction) {
  const mode = d.motion || 1 + ((i * 5 + [4, 11, 10][d.style]!) % 12);
  const x = t * 2 - 1;
  const arc = Math.sin(t * Math.PI);
  const [dx, dy, z] = [
    [0, 0, 0],
    [x, 0, 0.7],
    [-x, 0, 0.7],
    [0, -x, 0.6],
    [0, x, 0.6],
    [0, 0, 1 - t],
    [0, 0, t],
    [x, -x, 1 - t],
    [-x, x, t],
    [x, arc - 0.5, 0.8],
    [Math.sin(2 * Math.PI * t) * 0.4, -x, 0.55 + 0.3 * arc],
    [-x, 0.45 * x, 1 - t * 0.7],
    [0, 0, 1 - arc],
  ][mode]!;
  const strength = [0.09, 0.22, 0.15][d.style]!;
  return {
    x: dx! * strength * 2.7,
    y: dy! * strength * 2.7,
    scale: 1 - z! * strength,
  };
}
type Context = CanvasRenderingContext2D;
export interface SceneAssets {
  logo?: HTMLImageElement | undefined;
  beats?: readonly number[] | undefined;
}
const palettes = [
  ['#110d24', '#fafaff', '#ad6eff'],
  ['#182029', '#f6fbff', '#f4ac52'],
  ['#fcf8f2', '#292629', '#ca624b'],
  ['#12110f', '#fff8e6', '#e7c37a'],
  ['#080e20', '#f1fffe', '#48ffcc'],
  ['#f5ece6', '#2c1923', '#bb355d'],
] as const;
function contrast(hex: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return rgb[0]! * 0.299 + rgb[1]! * 0.587 + rgb[2]! * 0.114 > 155
    ? '#12121c'
    : '#ffffff';
}
const blurred = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function softCopy(image: HTMLImageElement) {
  let copy = blurred.get(image);
  if (!copy) {
    copy = document.createElement('canvas');
    const scale = 300 / Math.max(image.naturalWidth, image.naturalHeight);
    copy.width = Math.max(1, Math.round(image.naturalWidth * scale));
    copy.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const pen = copy.getContext('2d')!;
    pen.filter = 'blur(8px)';
    pen.drawImage(image, -16, -16, copy.width + 32, copy.height + 32);
    blurred.set(image, copy);
  }
  return copy;
}
export function drawDirected(
  ctx: Context,
  images: readonly HTMLImageElement[],
  photos: readonly SceneImage[],
  ms: number,
  size: { width: number; height: number },
  input: CompositionInput,
  d: Direction,
  assets: SceneAssets = {},
) {
  if (d.classic) return drawComposition(ctx, images, photos, ms, size, input);
  const info = resolveComposition(input);
  const theme =
    d.theme >= 3
      ? d.theme
      : Math.max(
          0,
          looks.findIndex((l) => l.toLowerCase() === info.template),
        );
  const [paper, ink, themeAccent] = palettes[theme]!;
  const color =
    d.accent || (theme < 3 && input.accent ? info.color : themeAccent);
  const t = ms / 1000,
    progress = clamp(t / d.seconds);
  const wide = size.width > size.height;
  const w = wide ? 640 : 360,
    h = (w * size.height) / size.width;
  const photoW = wide ? 368 : w,
    photoX = wide ? w - photoW : 0;
  const top = wide ? 0 : h * 0.15,
    ph = wide ? h : h * 0.58;
  const tx = wide ? 18 : 20,
    tw = wide ? w - photoW - 36 : w - 40;
  const specsStart = wide ? h * 0.53 : h * 0.82;
  const titleY = wide ? h * 0.24 : top * 0.59;
  ctx.save();
  ctx.setTransform(size.width / w, 0, 0, size.height / h, 0, 0);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  function block(
    x: number,
    y: number,
    width: number,
    height: number,
    fill: string,
    r = 8,
  ) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, theme === 1 ? 1 : r);
    ctx.fill();
  }
  function text(
    value: string,
    x: number,
    y: number,
    max: number,
    px: number,
    fill: string,
    align: CanvasTextAlign = 'center',
    weight = 700,
  ) {
    if (!value) return;
    ctx.direction = /[\u0600-\u06ff]/.test(value) ? 'rtl' : 'ltr';
    ctx.fillStyle = fill;
    ctx.font =
      weight + ' ' + px * d.textSize + 'px ' + d.font + ', Tahoma, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y, max);
  }
  function animate(start: number, end: number, fn: () => void) {
    const duration = Math.min(0.46, (end - start) * 0.25);
    const opacity = ease((t - start) / duration) * ease((end - t) / duration);
    ctx.save();
    ctx.globalAlpha *= opacity;
    const offset = (1 - opacity) * (d.style === 1 ? 22 : 10);
    if (d.animation === 0) ctx.translate(0, offset);
    if (d.animation === 1) ctx.translate(offset, 0);
    if (d.animation === 3) {
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.94 + 0.06 * opacity, 0.94 + 0.06 * opacity);
      ctx.translate(-w / 2, -h / 2);
    }
    fn();
    ctx.restore();
  }
  const starts = cuts(photos.length, d, assets.beats);
  const current = Math.max(0, starts.filter((s) => s <= t).length - 1);
  function overlap(i: number) {
    return i ? Math.min(d.mix / 1000, (starts[i]! - starts[i - 1]!) * 0.45) : 0;
  }
  function photo(i: number, fade: number) {
    const image = images[i],
      src = photos[i];
    if (!src || !image || !image.naturalWidth) return;
    const begin = starts[i]! - overlap(i),
      end = starts[i + 1] ?? d.seconds;
    const u = clamp((t - begin) / (end - begin));
    const variant =
      theme < 3
        ? { drift: 0, rise: 2, settle: 6 }[info.motion]
        : [4, 5, 8][theme - 3]!;
    const move = movement(i + variant, d.style === 0 ? ease(u) : u, d);
    ctx.save();
    ctx.translate(photoX, top);
    ctx.beginPath();
    ctx.rect(0, 0, photoW, ph);
    ctx.clip();
    if (fade < 1) {
      if (d.transition === 1) {
        ctx.beginPath();
        ctx.rect(photoW * (1 - fade), 0, photoW * fade, ph);
        ctx.clip();
      } else if (d.transition === 2) {
        ctx.translate(0, ph * (1 - fade));
      } else if (d.transition === 3) {
        ctx.beginPath();
        ctx.arc(
          photoW / 2,
          ph / 2,
          Math.hypot(photoW, ph) * 0.51 * fade,
          0,
          Math.PI * 2,
        );
        ctx.clip();
      } else {
        ctx.globalAlpha = fade;
        if (d.transition === 4) {
          ctx.translate((1 - fade) * photoW * 0.13, 0);
        }
      }
    }
    const layer = surface(
      ctx.canvas,
      Math.round((photoW * size.width) / w),
      Math.round((ph * size.height) / h),
    );
    const p = layer.getContext('2d')!;
    p.setTransform(layer.width / photoW, 0, 0, layer.height / ph, 0, 0);
    p.fillStyle = d.solid;
    p.fillRect(0, 0, photoW, ph);
    if (d.background === 0) {
      const bg = softCopy(image);
      const zoom = Math.max(photoW / bg.width, ph / bg.height) * 1.32;
      p.drawImage(
        bg,
        (photoW - bg.width * zoom) / 2 - move.x * photoW * 0.18,
        (ph - bg.height * zoom) / 2 - move.y * ph * 0.18,
        bg.width * zoom,
        bg.height * zoom,
      );
      p.fillStyle = '#08091638';
      p.fillRect(0, 0, photoW, ph);
    } else if (d.background >= 2) {
      const light = d.background === 3 ? 0.5 + 0.4 * Math.sin(t * 1.1) : 0.25;
      const gradient = p.createRadialGradient(
        photoW * light,
        ph * 0.25,
        0,
        photoW * light,
        ph * 0.25,
        Math.max(photoW, ph),
      );
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, d.solid);
      p.fillStyle = gradient;
      p.fillRect(0, 0, photoW, ph);
    }
    const a = normalizeAdjustment(src.adjustment);
    const r = frameImage(
      src,
      { width: photoW, height: ph },
      { scale: a.scale * move.scale, x: a.x + move.x, y: a.y + move.y },
    );
    p.drawImage(image, r.left, r.top, r.width, r.height);
    ctx.drawImage(layer, 0, 0, photoW, ph);
    ctx.restore();
  }
  photo(current, 1);
  const next = starts[current + 1];
  if (next !== undefined && t > next - overlap(current + 1))
    photo(
      current + 1,
      ease((t - next + overlap(current + 1)) / overlap(current + 1)),
    );
  if (!images.length)
    text(
      'تصویر محصول',
      photoX + photoW / 2,
      top + ph / 2,
      photoW - 30,
      15,
      ink,
    );
  if (theme === 0) block(tx, wide ? 12 : top - 4, tw, 2, color);
  if (theme === 1) block(0, 0, 8, h, color, 0);
  if (theme === 2) block(tx, 10, 26, 2, color);
  if (theme === 3) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(7, 7, w - 14, h - 14);
  }
  if (theme === 4) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    block(tx, 10, tw, 2, color);
    ctx.shadowBlur = 0;
  }
  if (theme === 5) {
    block(tx, 8, tw, 3, color);
    block(tx, 14, tw * 0.32, 1, ink);
  }
  const outro = d.outro || d.story;
  const finish = outro ? d.seconds * 0.83 : d.seconds + 0.5;
  const align = d.align;
  const titleX =
    align === 'right' ? tx + tw : align === 'left' ? tx : tx + tw / 2;
  animate(-0.18, finish + 0.1, () =>
    text(
      info.name || 'نام محصول',
      titleX,
      titleY,
      tw,
      Math.min(24, h * 0.055),
      ink,
      align,
      theme === 3 ? 500 : 850,
    ),
  );
  function cue(percent: number, fallback: number) {
    return percent < 0
      ? fallback
      : Math.max(d.story ? d.seconds * 0.17 : 0, (d.seconds * percent) / 100);
  }
  const priceY = wide ? h * 0.405 : h * 0.78;
  if (info.price)
    animate(
      cue(d.priceAt, d.story ? d.seconds * 0.58 : 0.3),
      finish + 0.05,
      () => {
        if (theme === 0 || theme === 1 || theme === 4)
          block(tx, priceY - h * 0.035, tw, h * 0.07, color, 6);
        text(
          info.price,
          tx + tw / 2,
          priceY,
          tw - 12,
          Math.min(18, h * 0.042),
          [0, 1, 4].includes(theme) ? contrast(color) : ink,
        );
      },
    );
  if (info.promotion)
    animate(cue(d.promoAt, d.story ? d.seconds * 0.61 : 0.18), finish, () => {
      block(photoX + 14, top + 12, 120, 26, color, 13);
      text(info.promotion, photoX + 74, top + 25, 107, 12, contrast(color));
    });
  const start = cue(d.specsAt, d.story ? d.seconds * 0.23 : 0.38);
  const pages = Math.max(1, Math.ceil(info.specs.length / 4));
  const span = ((outro ? d.seconds * 0.83 : d.seconds) - start) / pages;
  const page = Math.min(pages - 1, Math.max(0, Math.floor((t - start) / span)));
  const chipH = Math.min(24, h * 0.049);
  info.specs.slice(page * 4, page * 4 + 4).forEach((value, i) => {
    const row = Math.floor(i / 2),
      x = tx + ((1 - (i % 2)) * (tw + 6)) / 2;
    const y = specsStart + row * (chipH + 4);
    animate(
      start + page * span + Math.min(0.07, span / 15) * i,
      page === pages - 1 ? finish : start + (page + 1) * span,
      () => {
        block(x, y, (tw - 6) / 2, chipH, ink + '15', theme === 0 ? 14 : 4);
        text(
          value,
          x + (tw - 6) / 4,
          y + chipH / 2,
          (tw - 6) / 2 - 12,
          Math.min(12, h * 0.027),
          ink,
        );
      },
    );
  });
  if (d.story && progress < 0.17) {
    ctx.save();
    ctx.globalAlpha = 1 - ease((progress - 0.1) / 0.07);
    block(0, 0, w, h, paper, 0);
    block(w * 0.44, h * 0.43, w * 0.12, 3, color);
    text(info.name, w / 2, h * 0.51, w * 0.86, 26, ink);
    ctx.restore();
  }
  if (outro && progress > 0.8) {
    ctx.save();
    ctx.globalAlpha = ease((progress - 0.8) / 0.06);
    block(0, 0, w, h, paper, 0);
    if (assets.logo) {
      const box = frameImage(
        { width: assets.logo.naturalWidth, height: assets.logo.naturalHeight },
        { width: w * 0.32, height: h * 0.18 },
      );
      ctx.drawImage(
        assets.logo,
        w * 0.34 + box.left,
        h * 0.13 + box.top,
        box.width,
        box.height,
      );
    }
    text(d.shop || info.name, w / 2, h * 0.4, w * 0.85, 24, ink);
    text(d.handle, w / 2, h * 0.5, w * 0.8, 15, ink);
    text(d.phone, w / 2, h * 0.59, w * 0.8, 15, ink);
    if (d.cta || info.price) {
      block(w * 0.13, h * 0.67, w * 0.74, h * 0.1, d.brandColor);
      text(
        d.cta || info.price,
        w / 2,
        h * 0.72,
        w * 0.68,
        16,
        contrast(d.brandColor),
      );
    }
    ctx.restore();
  }
  const mark =
    input.watermark === 'none'
      ? outro && progress > 0.86
        ? ''
        : input.shopHandle
      : 'VideoKart.ir';
  if (mark) {
    block(10, h - 19, 104, 16, '#111122d9', 5);
    text(mark, 62, h - 11, 96, 10, '#fff');
  }
  ctx.restore();
}
const cache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function surface(key: HTMLCanvasElement, width: number, height: number) {
  let canvas = cache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    cache.set(key, canvas);
  }
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return canvas;
}
