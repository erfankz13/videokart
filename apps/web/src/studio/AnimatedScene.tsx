import { useEffect, useRef } from 'react';
import { drawComposition } from '@videokart/renderer';
import type { Product } from './product';

export function AnimatedScene({
  product,
  time,
}: {
  product: Product;
  time: number;
}) {
  const photos = product.photos;
  const canvas = useRef<HTMLCanvasElement>(null);
  const decoded = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) canvas.current?.dispatchEvent(new Event('scene-ready'));
    });
    return () => {
      active = false;
    };
  }, []);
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
    if (!element || !context) return;
    drawComposition(
      context,
      decoded.current,
      photos,
      time,
      { width: element.width, height: element.height },
      product,
    );
  }, [photos, time, product]);
  useEffect(() => {
    const element = canvas.current;
    const render = () => {
      const context = element?.getContext('2d');
      if (element && context)
        drawComposition(
          context,
          decoded.current,
          photos,
          time,
          { width: element.width, height: element.height },
          product,
        );
    };
    element?.addEventListener('scene-ready', render);
    return () => element?.removeEventListener('scene-ready', render);
  }, [photos, time, product]);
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
