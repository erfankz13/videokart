import { useEffect, useRef } from 'react';
import {
  drawDirected,
  dimensions,
  settings,
  type SceneAssets,
} from '@videokart/renderer';
import type { Product } from './product';

export function AnimatedScene({
  product,
  assets,
  time,
}: {
  product: Product;
  assets: SceneAssets;
  time: number;
}) {
  const direction = settings(product.direction);
  const size = dimensions(direction);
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
        if (!active) return;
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
    const render = () => {
      const context = element?.getContext('2d');
      if (element && context)
        drawDirected(
          context,
          decoded.current,
          photos,
          time,
          element,
          product,
          direction,
          assets,
        );
    };
    render();
    element?.addEventListener('scene-ready', render);
    return () => element?.removeEventListener('scene-ready', render);
  }, [photos, time, product, assets]);
  return (
    <canvas
      className="animated-scene"
      ref={canvas}
      width={size.width / 2}
      height={size.height / 2}
      aria-label="پیش‌نمایش متحرک تصاویر محصول"
    />
  );
}
