import {
  DEFAULT_ADJUSTMENT,
  normalizeAdjustment,
  type ImageAdjustment,
} from '@videokart/renderer';
import type { ProductPhoto } from './product';

export function FramingControls({
  photos,
  selected,
  onSelect,
  onChange,
}: {
  photos: ProductPhoto[];
  selected: string;
  onSelect: (id: string) => void;
  onChange: (photos: ProductPhoto[]) => void;
}) {
  const photo = photos.find((p) => p.id === selected) ?? photos[0];
  if (!photo) return null;
  const value = normalizeAdjustment(photo.adjustment);
  function adjust(patch: Partial<ImageAdjustment>) {
    onChange(
      photos.map((p) =>
        p.id === photo!.id
          ? { ...p, adjustment: normalizeAdjustment({ ...value, ...patch }) }
          : p,
      ),
    );
  }
  return (
    <section className="framing-controls" aria-label="قاب‌بندی تصویر">
      <label htmlFor="frame-photo">تصویر پیش‌نمایش</label>
      <select
        id="frame-photo"
        value={photo.id}
        onChange={(e) => onSelect(e.target.value)}
      >
        {photos.map((p, i) => (
          <option value={p.id} key={p.id}>
            {i + 1} ـ {p.name}
            {i === 0 ? ' (جلد)' : ''}
          </option>
        ))}
      </select>
      <p className="field-note">
        تصویر را جابه‌جا یا کوچک کنید؛ تمام تصویر داخل قاب می‌ماند.
      </p>
      {(
        [
          { key: 'scale', label: 'اندازهٔ تصویر', min: 0.25, max: 1 },
          { key: 'x', label: 'جایگاه افقی', min: -1, max: 1 },
          { key: 'y', label: 'جایگاه عمودی', min: -1, max: 1 },
        ] as const
      ).map((control) => (
        <label key={control.key}>
          {control.label}
          <input
            aria-label={control.label}
            type="range"
            dir="ltr"
            min={control.min}
            max={control.max}
            step=".01"
            value={value[control.key]}
            onChange={(e) => adjust({ [control.key]: Number(e.target.value) })}
          />
        </label>
      ))}
      <button
        className="reset-framing"
        type="button"
        onClick={() => adjust(DEFAULT_ADJUSTMENT)}
      >
        بازنشانی قاب‌بندی
      </button>
    </section>
  );
}
