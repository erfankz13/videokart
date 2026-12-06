import { useEffect, useRef } from 'react';
import { drawScene, type MotionVariation } from '@videokart/renderer';
import type { ProductPhoto } from './product';

export function AnimatedScene({
  photos,
  time,
  variation,
}: {
  photos: ProductPhoto[];
  time: number;
  variation: MotionVariation;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const decoded = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    let active = true;
    const urls = photos.map((photo) => URL.createObjectURL(photo.blob));
    Promise.all(
      urls.map(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
      }),
    )
      .then((images) => {
        if (!active) return;
        decoded.current = images;
        canvas.current?.dispatchEvent(new Event('scene-ready'));
      })
      .catch(() => {
        decoded.current = [];
      });
    return () => {
      active = false;
      decoded.current = [];
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photos.map((photo) => photo.id + ':' + photo.blob.size).join('|')]);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context || !decoded.current.length) return;
    drawScene(
      context,
      decoded.current,
      photos,
      time,
      { width: element.width, height: element.height },
      variation,
    );
  }, [photos, time, variation]);
  useEffect(() => {
    const element = canvas.current;
    const render = () => {
      const context = element?.getContext('2d');
      if (element && context)
        drawScene(
          context,
          decoded.current,
          photos,
          time,
          { width: element.width, height: element.height },
          variation,
        );
    };
    element?.addEventListener('scene-ready', render);
    return () => element?.removeEventListener('scene-ready', render);
  }, [photos, time, variation]);
  return (
    <canvas
      className="animated-scene"
      ref={canvas}
      width={360}
      height={640}
      aria-label="پیش‌نمایش متحرک تصاویر محصول"
    />
  );
}
