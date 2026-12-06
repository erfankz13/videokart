import {
  frameImage,
  normalizeAdjustment,
  type ImageAdjustment,
} from './framing.js';
import { VIDEO_OUTPUT } from './index.js';

export const TRANSITION_MS = 350;
export type MotionVariation = 'drift' | 'rise' | 'settle';
export interface SceneImage {
  width: number;
  height: number;
  adjustment?: Partial<ImageAdjustment>;
}
export interface SceneLayer {
  index: number;
  opacity: number;
  rectangle: ReturnType<typeof frameImage>;
}

const ease = (value: number) => value * value * (3 - 2 * value);
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function sceneAt(
  images: readonly SceneImage[],
  timeMs: number,
  area: { width: number; height: number },
  variation: MotionVariation = 'drift',
): SceneLayer[] {
  if (!images.length) return [];
  const time = clamp(
    Number.isFinite(timeMs) ? timeMs : 0,
    0,
    VIDEO_OUTPUT.durationMs,
  );
  const slot = VIDEO_OUTPUT.durationMs / images.length;
  const first = Math.min(images.length - 1, Math.floor(time / slot));
  const local = time - first * slot;
  const current = (index: number, opacity: number): SceneLayer => {
    const image = images[index]!;
    const adjusted = normalizeAdjustment(image.adjustment);
    // An incoming scene starts at the beginning of its overlap, not at the
    // nominal slot boundary. Its transform therefore cannot restart mid-fade.
    const start = index * slot - (index === 0 ? 0 : TRANSITION_MS);
    const end = (index + 1) * slot;
    const progress = ease(clamp((time - start) / (end - start), 0, 1));
    const zoom =
      variation === 'drift' ? 0.12 : variation === 'rise' ? 0.07 : 0.03;
    const scale = adjusted.scale * (1 - zoom + zoom * progress);
    const dx = variation === 'drift' ? 0.22 : variation === 'settle' ? 0.02 : 0;
    const dy =
      variation === 'rise' ? -0.24 : variation === 'drift' ? -0.1 : -0.03;
    const freeX = clamp(adjusted.x + (progress - 0.5) * dx, -1, 1);
    const freeY = clamp(adjusted.y + (progress - 0.5) * dy, -1, 1);
    return {
      index,
      opacity,
      rectangle: frameImage(image, area, { scale, x: freeX, y: freeY }),
    };
  };
  if (first === images.length - 1 || images.length === 1)
    return [current(first, 1)];
  const blendStart = slot - TRANSITION_MS;
  if (local < blendStart) return [current(first, 1)];
  const blend = ease(clamp((local - blendStart) / TRANSITION_MS, 0, 1));
  return [current(first, 1 - blend), current(first + 1, blend)];
}

export function drawScene(
  context: CanvasRenderingContext2D,
  images: readonly HTMLImageElement[],
  adjustments: readonly SceneImage[],
  timeMs: number,
  area: { width: number; height: number },
  variation: MotionVariation = 'drift',
) {
  context.clearRect(0, 0, area.width, area.height);
  const layers = sceneAt(adjustments, timeMs, area, variation);
  for (const [position, layer] of layers.entries()) {
    const image = images[layer.index];
    if (!image?.complete || !image.naturalWidth) continue;
    context.save();
    // Draw the outgoing composition opaque, then blend the complete incoming
    // composition over it. Two partial-alpha layers over a clear canvas would
    // expose transparency and cause a visible brightness jump at the boundary.
    context.globalAlpha = position === 0 ? 1 : layer.opacity;
    context.filter = 'blur(24px) brightness(0.55)';
    context.drawImage(image, -25, -25, area.width + 50, area.height + 50);
    context.filter = 'none';
    const { left, top, width, height } = layer.rectangle;
    context.drawImage(image, left, top, width, height);
    context.restore();
  }
}
