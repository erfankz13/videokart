import {
  moves,
  ratios,
  settings,
  suggested,
  tracks,
  type Direction,
} from '@videokart/renderer';
import { fa, type Product } from './product';
import { useState } from 'react';
export type EditProps = {
  product: Product;
  change: (patch: Partial<Product>) => void;
};
function useDirection({ product, change }: EditProps) {
  const d = settings(product.direction);
  function patch(values: Partial<Direction>) {
    change({ direction: { ...d, ...values } });
  }
  function choice(
    key: keyof Direction,
    label: string,
    items: readonly string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={String(d[key])}
          onChange={(e) => patch({ [key]: Number(e.target.value) })}
        >
          {items.map((item, i) => (
            <option value={i} key={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function range(
    key: keyof Direction,
    label: string,
    min: number,
    max: number,
    step: number,
    unit = '',
  ) {
    const value = Number(d[key]);
    return (
      <label>
        {label}{' '}
        <span className="vk-value">
          {fa(value)} {unit}
        </span>
        <input
          aria-label={label}
          type="range"
          dir="ltr"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => patch({ [key]: Number(e.target.value) })}
        />
      </label>
    );
  }
  return { d, patch, choice, range };
}
export function DirectorControls(props: EditProps) {
  const { product, change } = props;
  const { d, patch, choice, range } = useDirection(props);
  const [fileError, setFileError] = useState('');
  const duration = suggested(product.photos.length, product.specs.length);
  function upload(key: 'logoFile' | 'soundtrackFile', file?: File) {
    if (!file) return;
    const logo = key === 'logoFile';
    if (
      file.size > (logo ? 5 : 35) * 1024 ** 2 ||
      (logo && !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    ) {
      setFileError(
        logo
          ? 'لوگوی PNG، JPG یا WebP تا ۵ مگابایت انتخاب کنید.'
          : 'حجم موسیقی باید کمتر از ۳۵ مگابایت باشد.',
      );
      return;
    }
    setFileError('');
    change({ [key]: file });
  }
  return (
    <div className="director">
      <div className="vk-fields">
        <label>
          قاب نمایش
          <select
            dir="ltr"
            value={d.ratio}
            onChange={(e) =>
              patch({ ratio: e.target.value as Direction['ratio'] })
            }
          >
            {Object.keys(ratios).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          روایت
          <select
            value={Number(d.story)}
            onChange={(e) => patch({ story: e.target.value === '1' })}
          >
            <option value="0">پیوسته</option>
            <option value="1">تبلیغاتی با شروع و پایان</option>
          </select>
        </label>
      </div>
      {range('seconds', 'مدت ویدیو', 5, 60, 1, 'ثانیه')}
      <button
        className="vk-suggest"
        type="button"
        onClick={() => patch({ seconds: duration })}
      >
        اعمال زمان پیشنهادی · {fa(duration)} ثانیه
      </button>
      {product.photos.length >
        d.seconds * (d.story ? 0.63 : d.outro ? 0.8 : 1) && (
        <p className="warning">
          زمان نمایش هر عکس کمتر از یک ثانیه است. زمان پیشنهادی را امتحان کنید.
        </p>
      )}
      {Math.ceil(product.specs.length / 4) * 2 >
        d.seconds *
          ((d.story || d.outro ? 0.83 : 1) -
            (d.specsAt < 0
              ? d.story
                ? 0.23
                : 0.38 / d.seconds
              : Math.max(d.story ? 0.17 : 0, d.specsAt / 100))) && (
        <p className="warning">
          زمان خواندن هر گروه کمتر از دو ثانیه است. مدت را بیشتر کنید.
        </p>
      )}
      <details open>
        <summary>حرکت و انتقال</summary>
        <div className="vk-fields">
          {choice('style', 'ریتم حرکت', ['مینیمال', 'پرانرژی', 'سینمایی'])}
          {choice('motion', 'حرکت تصویر', moves)}
          {choice('transition', 'گذار عکس‌ها', [
            'محوشدن',
            'پرده',
            'لغزش',
            'دایره',
            'محو و حرکت',
          ])}
          {choice('animation', 'ورود نوشته‌ها', [
            'از پایین',
            'از کنار',
            'محو',
            'بزرگ‌شدن',
          ])}
        </div>
        {range('mix', 'زمان گذار', 100, 1200, 50, 'میلی‌ثانیه')}
      </details>
      <details>
        <summary>زمان ورود نوشته‌ها</summary>
        <p>
          در حالت خودکار، زمان ورود با نوع روایت تنظیم می‌شود. در حالت تبلیغاتی
          نوشته‌ها پس از مقدمه ظاهر می‌شوند.
        </p>
        <div className="vk-fields">
          {(['specsAt', 'priceAt', 'promoAt'] as const).map((key, i) => (
            <label key={key}>
              {['مشخصات', 'قیمت', 'نشان تبلیغاتی'][i]}
              <select
                value={d[key]}
                onChange={(e) => patch({ [key]: Number(e.target.value) })}
              >
                <option value="-1">خودکار</option>
                {[0, 20, 30, 40, 50, 60, 70]
                  .filter((n) => !d.story || n >= 20)
                  .map((n) => (
                    <option key={n} value={n}>
                      {fa((d.seconds * n) / 100)} ثانیه
                    </option>
                  ))}
                {d.story && d[key] === 0 && (
                  <option value={0}>پس از مقدمه</option>
                )}
              </select>
            </label>
          ))}
        </div>
      </details>
      <details>
        <summary>رنگ، پس‌زمینه و تایپوگرافی</summary>
        <div className="vk-fields">
          {choice('background', 'پس‌زمینه', [
            'محو',
            'ساده',
            'گرادیانت',
            'نور متحرک',
          ])}
          <label>
            رنگ زمینه
            <input
              type="color"
              value={d.solid}
              onChange={(e) => patch({ solid: e.target.value })}
            />
          </label>
          <label>
            رنگ دلخواه
            <input
              type="color"
              value={d.accent || '#ae35ef'}
              onChange={(e) => patch({ accent: e.target.value })}
            />
          </label>
          <label>
            فونت
            <select
              value={d.font}
              onChange={(e) => patch({ font: e.target.value })}
            >
              {['Vazirmatn', 'Tahoma', 'Arial', 'serif'].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            جای عنوان
            <select
              value={d.align}
              onChange={(e) =>
                patch({ align: e.target.value as Direction['align'] })
              }
            >
              <option value="right">راست</option>
              <option value="center">وسط</option>
              <option value="left">چپ</option>
            </select>
          </label>
        </div>
        {range('textSize', 'اندازهٔ نوشته', 0.8, 1.3, 0.05, '×')}
      </details>
      <details>
        <summary>موسیقی و ضرب‌آهنگ</summary>
        {choice('music', 'آهنگ', tracks)}
        {d.music === 4 && (
          <label>
            آهنگ از دستگاه
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => upload('soundtrackFile', e.target.files?.[0])}
            />
            <bdi>{product.soundtrackFile?.name}</bdi>
          </label>
        )}
        {d.music === 4 && product.soundtrackFile && (
          <button
            className="studio-secondary"
            type="button"
            onClick={() =>
              change({
                soundtrackFile: null,
                direction: { ...d, offset: 0, music: 0 },
              })
            }
          >
            حذف آهنگ شخصی
          </button>
        )}
        {d.music !== 0 && (
          <>
            {d.music === 4 && (
              <>
                <label>
                  شروع از ثانیه
                  <input
                    type="number"
                    min={0}
                    max={3600}
                    value={d.offset}
                    onChange={(e) =>
                      patch({
                        offset: Math.min(
                          3600,
                          Math.max(0, Number(e.target.value)),
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={d.loop}
                    onChange={(e) => patch({ loop: e.target.checked })}
                  />{' '}
                  تکرار آهنگ کوتاه
                </label>
              </>
            )}
            {range('gain', 'شدت صدا', 0, 1, 0.05)}
            <div className="vk-fields">
              {range('fadeIn', 'ورود صدا', 0, 3, 0.1, 'ثانیه')}
              {range('fadeOut', 'خروج صدا', 0, 3, 0.1, 'ثانیه')}
            </div>
            <label>
              <input
                type="checkbox"
                checked={d.sync}
                onChange={(e) => patch({ sync: e.target.checked })}
              />{' '}
              هماهنگی تغییر عکس با ضرب
            </label>
          </>
        )}
      </details>
      <details>
        <summary>هویت فروشگاه · Pro</summary>
        <label>
          <input
            type="checkbox"
            checked={d.outro || d.story}
            disabled={d.story}
            onChange={(e) => patch({ outro: e.target.checked })}
          />{' '}
          صفحهٔ پایانی
        </label>
        {!d.outro && !d.story && (
          <p>برای نمایش اطلاعات فروشگاه در پایان، صفحهٔ پایانی را فعال کنید.</p>
        )}
        <div className="vk-fields">
          {(['shop', 'handle', 'phone', 'cta'] as const).map((key, i) => (
            <label key={key}>
              {
                [
                  'نام فروشگاه',
                  'شناسهٔ شبکه اجتماعی',
                  'شمارهٔ تماس',
                  'دعوت به خرید',
                ][i]
              }
              <input
                dir="auto"
                maxLength={48}
                value={d[key]}
                onChange={(e) => patch({ [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            رنگ برند
            <input
              type="color"
              value={d.brandColor}
              onChange={(e) => patch({ brandColor: e.target.value })}
            />
          </label>
          <label>
            لوگوی فروشگاه
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => upload('logoFile', e.target.files?.[0])}
            />
          </label>
        </div>
        {product.logoFile && (
          <button
            className="studio-secondary"
            type="button"
            onClick={() => change({ logoFile: null })}
          >
            حذف لوگو · <bdi>{product.logoFile.name}</bdi>
          </button>
        )}
      </details>
      {fileError && <p role="alert">{fileError}</p>}
    </div>
  );
}
export function OutputControls(props: EditProps) {
  const { d, patch, choice } = useDirection(props);
  if (d.classic) return <p>استاندارد G3 · ۷۲۰ × ۱۲۸۰ · ۳۰ فریم · ۹ ثانیه</p>;
  return (
    <div className="director vk-fields">
      <label>
        وضوح
        <select
          value={d.resolution}
          onChange={(e) =>
            patch({ resolution: Number(e.target.value) as 720 | 1080 })
          }
        >
          <option value="720">720p HD</option>
          <option value="1080">1080p Full HD</option>
        </select>
      </label>
      <label>
        فریم در ثانیه
        <select
          value={d.fps}
          onChange={(e) =>
            patch({ fps: Number(e.target.value) as Direction['fps'] })
          }
        >
          {[24, 30, 60].map((f) => (
            <option key={f} value={f}>
              {fa(f)}
            </option>
          ))}
        </select>
      </label>
      <label>
        فرمت
        <select
          value={d.format}
          onChange={(e) =>
            patch({ format: e.target.value as Direction['format'] })
          }
        >
          <option value="auto">خودکار</option>
          <option value="mp4">MP4</option>
          <option value="webm">WebM</option>
        </select>
      </label>
      {choice('quality', 'کیفیت', ['اقتصادی', 'استاندارد', 'حرفه‌ای'])}
    </div>
  );
}
