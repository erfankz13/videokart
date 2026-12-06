export interface ImageAdjustment {
  scale: number;
  x: number;
  y: number;
}
export const DEFAULT_ADJUSTMENT: Readonly<ImageAdjustment> = {
  scale: 1,
  x: 0,
  y: 0,
};
function bounded(value: number, min: number, max: number, fallback: number) {
  return Math.min(
    max,
    Math.max(min, Number.isFinite(value) ? value : fallback),
  );
}
export function normalizeAdjustment(
  value: Partial<ImageAdjustment> = {},
): ImageAdjustment {
  return {
    scale: bounded(value.scale ?? 1, 0.25, 1, 1),
    x: bounded(value.x ?? 0, -1, 1, 0),
    y: bounded(value.y ?? 0, -1, 1, 0),
  };
}
/** Position spans available slack, so the complete foreground always stays in bounds. */
export function frameImage(
  image: { width: number; height: number },
  area: { width: number; height: number },
  value?: Partial<ImageAdjustment>,
) {
  if (
    ![image.width, image.height, area.width, area.height].every(
      (n) => Number.isFinite(n) && n > 0,
    )
  )
    throw new RangeError('Image and area dimensions must be positive.');
  const adjustment = normalizeAdjustment(value);
  const fit =
    Math.min(area.width / image.width, area.height / image.height) *
    adjustment.scale;
  const width = image.width * fit,
    height = image.height * fit;
  return {
    width,
    height,
    left: ((area.width - width) * (adjustment.x + 1)) / 2,
    top: ((area.height - height) * (adjustment.y + 1)) / 2,
  };
}
