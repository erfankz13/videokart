import { useState } from 'react';
import {
  Maximize2,
  Aperture,
  Image as ImageIcon,
  Ratio,
  ScanLine,
} from 'lucide-react';
import { FramedPhoto } from './FramedPhoto';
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
  return (
    <section className="panel preview-panel" aria-label="پیش‌نمایش ثابت">
      <div className="preview-heading">
        <div className="heading-with-icon">
          <ScanLine />
          <h2>پیش‌نمایش</h2>
        </div>
        <span className="static-tag">
          <i />
          نمای ثابت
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
        <Poster product={product} photo={photo} />
      </div>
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
        <Modal title="پیش‌نمایش ثابت" onClose={() => setExpanded(false)}>
          <div className="expanded-poster">
            <Poster product={product} photo={photo} />
          </div>
        </Modal>
      )}
    </section>
  );
}

function Poster({
  product,
  photo,
}: {
  product: Product;
  photo?: ProductPhoto | undefined;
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
            <FramedPhoto key={cover.id} photo={cover} />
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
