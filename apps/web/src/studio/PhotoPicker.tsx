import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Ellipsis,
  ImagePlus,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { Modal } from '../Shell';
import { LocalImage } from './LocalImage';
import {
  collectPhotos,
  fa,
  isLowResolution,
  MAX_PHOTOS,
  move,
  type ProductPhoto,
} from './product';

interface Props {
  limit?: number;
  photos: ProductPhoto[];
  change: (photos: ProductPhoto[]) => void;
  busy: boolean;
  onBusy: (busy: boolean) => void;
}
export function PhotoPicker({
  limit = MAX_PHOTOS,
  photos,
  change,
  busy,
  onBusy,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const processing = useRef(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const index = photos.findIndex((p) => p.id === active);
  const selected = photos[index];
  async function add(files: File[]) {
    if (
      !files.length ||
      processing.current ||
      input.current?.matches(':disabled')
    )
      return;
    processing.current = true;
    onBusy(true);
    setErrors([]);
    try {
      const result = await collectPhotos(
        files,
        photos.length,
        undefined,
        limit,
      );
      if (result.photos.length) change([...photos, ...result.photos]);
      setErrors(result.errors);
    } finally {
      processing.current = false;
      onBusy(false);
    }
  }
  return (
    <section
      className="photos"
      onDragOver={(event) => {
        event.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDrag(false);
        void add(Array.from(event.dataTransfer.files));
      }}
    >
      <div className="field-heading">
        <h3>تصاویر محصول</h3>
        <span className="counter">
          {fa(photos.length)} از {fa(limit)}
        </span>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        aria-label="انتخاب تصاویر محصول"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          void add(files);
        }}
      />
      <div className={'photo-row ' + (drag ? 'dragging' : '')}>
        {photos.map((photo, i) => (
          <button
            type="button"
            disabled={busy}
            className={'thumb ' + (i === 0 ? 'cover' : '')}
            onClick={() => setActive(photo.id)}
            key={photo.id}
            aria-label={'تنظیمات تصویر ' + fa(i + 1) + '، ' + photo.name}
          >
            <LocalImage photo={photo} />
            {i === 0 && (
              <span className="cover-label">
                <Check size={11} />
                جلد
              </span>
            )}
            <span className="thumb-menu">
              <Ellipsis size={15} />
            </span>
          </button>
        ))}
        {photos.length < limit && (
          <button
            type="button"
            className={'upload ' + (!photos.length ? 'wide' : '')}
            onClick={() => input.current?.click()}
            disabled={busy}
          >
            {photos.length ? <Plus /> : <ImagePlus />}
            <strong>{busy ? 'در حال بررسی…' : 'افزودن عکس'}</strong>
            {!photos.length && <small>JPG · PNG · WebP</small>}
          </button>
        )}
      </div>
      <p className="field-note">
        {busy
          ? 'در حال بررسی تصاویر…'
          : photos.length
            ? 'تصویر اول، جلد محصول است. برای جابه‌جایی یا حذف، تصویر را انتخاب کنید.'
            : 'تا ' + fa(limit) + ' تصویر انتخاب کنید یا اینجا رها کنید.'}
      </p>
      {photos.some(isLowResolution) && (
        <p className="warning">
          وضوح این تصاویر پایین است و می‌توانید با همین تصاویر ادامه دهید:{' '}
          {photos
            .filter(isLowResolution)
            .map((p) => p.name)
            .join('، ')}
        </p>
      )}
      {errors.length > 0 && (
        <ul className="errors" role="alert">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
      {selected && (
        <Modal
          title={'تنظیم تصویر ' + fa(index + 1)}
          onClose={() => setActive(null)}
        >
          <div className="photo-detail">
            <LocalImage photo={selected} />
            <bdi>{selected.name}</bdi>
          </div>
          <div className="tool-grid">
            <button
              disabled={index === 0}
              onClick={() => {
                change(move(photos, index, 0));
                setActive(null);
              }}
            >
              <Star />
              انتخاب به‌عنوان جلد
            </button>
            <button
              onClick={() => {
                change(photos.filter((p) => p.id !== active));
                setActive(null);
              }}
            >
              <Trash2 />
              حذف تصویر
            </button>
            <button
              disabled={index === 0}
              onClick={() => change(move(photos, index, index - 1))}
            >
              <ArrowRight />
              یک جایگاه قبل
            </button>
            <button
              disabled={index === photos.length - 1}
              onClick={() => change(move(photos, index, index + 1))}
            >
              <ArrowLeft />
              یک جایگاه بعد
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
