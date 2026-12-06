import { useLayoutEffect, useRef, useState } from 'react';
import { frameImage } from '@videokart/renderer';
import { LocalImage } from './LocalImage';
import type { ProductPhoto } from './product';

export function FramedPhoto({ photo }: { photo: ProductPhoto }) {
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1, height: 1 });
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const rect = frameImage(photo, size, photo.adjustment);
  return (
    <div ref={container} className="foreground-area">
      <div
        className="foreground-image"
        style={{
          width: rect.width,
          height: rect.height,
          left: rect.left,
          top: rect.top,
        }}
      >
        <LocalImage photo={photo} />
      </div>
    </div>
  );
}
