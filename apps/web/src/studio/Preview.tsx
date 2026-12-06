import { useEffect, useRef, useState } from 'react';
import { VIDEO_OUTPUT, type MotionVariation } from '@videokart/renderer';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { AnimatedScene } from './AnimatedScene';
import {
  Maximize2,
  Aperture,
  Image as ImageIcon,
  Ratio,
  ScanLine,
} from 'lucide-react';
import { LocalImage } from './LocalImage';
import { displayPrice, type Product, type ProductPhoto } from './product';
import { Mark, Modal } from '../Shell';

export function Preview({
  product,
  photo,
}: {
  product: Product;
  photo?: ProductPhoto | undefined;
}) {
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [variation, setVariation] = useState<MotionVariation>('drift');
  const clock = useRef({ started: 0, at: 0 });
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    clock.current = { started: performance.now(), at: time };
    const tick = (now: number) => {
      const next = Math.min(
        VIDEO_OUTPUT.durationMs,
        clock.current.at + now - clock.current.started,
      );
      setTime(Math.round(next));
      if (next < VIDEO_OUTPUT.durationMs) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    setPlaying(false);
    setTime(0);
  }, [product.photos.map((photo) => photo.id).join('|')]);
  useEffect(() => {
    if (!photo) return;
    const index = product.photos.findIndex((item) => item.id === photo.id);
    if (index < 0) return;
    setPlaying(false);
    setTime(
      Math.round((index * VIDEO_OUTPUT.durationMs) / product.photos.length),
    );
  }, [photo?.id]);
  return (
    <section className="panel preview-panel" aria-label="پیش‌نمایش ویدیو">
      <div className="preview-heading">
        <div className="heading-with-icon">
          <ScanLine />
          <h2>پیش‌نمایش</h2>
        </div>
        <span className="static-tag">
          <i />۹ ثانیه
        </span>
      </div>
      <div className="viewfinder">
        <i className="corner a" />
        <i className="corner b" />
        <i className="corner c" />
        <i className="corner d" />
        <button
          type="button"
          className="expand-preview"
          aria-label="بزرگ‌نمایی پیش‌نمایش"
          onClick={() => setExpanded(true)}
        >
          <Maximize2 size={16} />
        </button>
        <Poster
          product={product}
          photo={photo}
          time={time}
          variation={variation}
        />
      </div>
      <div className="playback-controls">
        <button
          type="button"
          aria-label={playing ? 'مکث' : 'پخش'}
          onClick={() => {
            if (time >= VIDEO_OUTPUT.durationMs) setTime(0);
            setPlaying(!playing);
          }}
          disabled={!product.photos.length}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button
          type="button"
          aria-label="پخش دوباره"
          onClick={() => {
            setTime(0);
            setPlaying(false);
            requestAnimationFrame(() => setPlaying(true));
          }}
          disabled={!product.photos.length}
        >
          <RotateCcw />
        </button>
        <input
          aria-label="جابه‌جایی زمان پیش‌نمایش"
          type="range"
          min="0"
          max={VIDEO_OUTPUT.durationMs}
          step="1"
          value={time}
          onChange={(event) => {
            setPlaying(false);
            setTime(Number(event.target.value));
          }}
          disabled={!product.photos.length}
        />
        <span dir="ltr">{(time / 1000).toFixed(1)} / 9.0</span>
      </div>
      <label className="motion-variation">
        حالت حرکت{' '}
        <select
          value={variation}
          onChange={(event) => {
            setVariation(event.target.value as MotionVariation);
            setPlaying(false);
          }}
        >
          <option value="drift">حرکت آرام</option>
          <option value="rise">حرکت رو به بالا</option>
          <option value="settle">نزدیک‌شدن آرام</option>
        </select>
      </label>
      <div className="preview-meta">
        <span>
          <Ratio size={17} />
          قاب عمودی <bdi>۹:۱۶</bdi>
        </span>
        <span dir="ltr">
          <Aperture size={15} />
          720 × 1280
        </span>
      </div>
      {expanded && (
        <Modal title="پیش‌نمایش ویدیو" onClose={() => setExpanded(false)}>
          <div className="expanded-poster">
            <Poster
              product={product}
              photo={photo}
              time={time}
              variation={variation}
            />
          </div>
        </Modal>
      )}
    </section>
  );
}

function Poster({
  product,
  photo,
  time = 0,
  variation = 'drift',
}: {
  product: Product;
  photo?: ProductPhoto | undefined;
  time?: number;
  variation?: MotionVariation;
}) {
  const cover = photo ?? product.photos[0];
  const price = displayPrice(product);
  return (
    <div className={'poster' + (cover ? ' populated' : '')}>
      {cover && (
        <LocalImage
          key={cover.id}
          className="backdrop"
          photo={cover}
          decorative
        />
      )}
      <div className="poster-content">
        <div className="poster-top">
          {product.promotion.trim() && (
            <span className="promotion">
              <bdi>{product.promotion}</bdi>
            </span>
          )}
          {product.name.trim() && (
            <h3>
              <bdi>{product.name}</bdi>
            </h3>
          )}
          {product.specs.length > 0 && (
            <div className="poster-specs">
              {product.specs.map((s, i) => (
                <bdi key={i}>{s}</bdi>
              ))}
            </div>
          )}
        </div>
        <div className="poster-image">
          {cover ? (
            <AnimatedScene
              photos={product.photos}
              time={time}
              variation={variation}
            />
          ) : (
            <div className="empty-image">
              <ImageIcon />
              <span>تصویر محصول شما</span>
            </div>
          )}
        </div>
        <div className="poster-bottom">
          {price && (
            <strong>
              <bdi>{price}</bdi>
            </strong>
          )}
          <span className="poster-brand" dir="ltr">
            <Mark />
            VideoKart
          </span>
        </div>
      </div>
    </div>
  );
}
