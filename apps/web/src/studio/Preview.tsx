import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { OutputControls, type EditProps } from './DirectorControls';
import { useMedia, usePlayback } from './useMedia';
import {
  encode,
  checkPlayback,
  dimensions,
  cuts,
  settings,
  type SceneAssets,
} from '@videokart/renderer';
import { ArrowRight, Download, Pause, Play, RotateCcw } from 'lucide-react';
import { AnimatedScene } from './AnimatedScene';
import { Maximize2, Aperture, Ratio, ScanLine } from 'lucide-react';
import { problems, type Product, type ProductPhoto } from './product';
import { useExportAccount } from './useExportAccount';
import { SandboxCheckout } from './SandboxCheckout';
import { Modal } from '../Shell';

export function Preview({
  product,
  change,
  photo,
  showOutput,
  onEditProduct,
  onBack,
}: {
  product: Product;
  change: EditProps['change'];
  photo?: ProductPhoto | undefined;
  showOutput: boolean;
  onEditProduct: () => void;
  onBack: () => void;
}) {
  const account = useExportAccount();
  const [checkout, setCheckout] = useState(false);
  const planParam = new URLSearchParams(location.search).get('plan');
  const initialPlan: 'basic' | 'pro' | undefined =
    planParam === 'basic' || planParam === 'pro' ? planParam : undefined;
  const checkoutAutoOpened = useRef(false);
  const [download, setDownload] = useState<{
    blob: Blob;
    extension: string;
    name: string;
    engine: string;
  }>();
  const [expanded, setExpanded] = useState(false);
  const d = settings(product.direction);
  const { width, height } = dimensions(d);
  const duration = d.seconds * 1000;
  const { assets, buffer, pending, error } = useMedia(product, d);
  const { time, playing, setPlaying, seek, play, speed, setSpeed } =
    usePlayback(buffer, duration);
  const starts = cuts(product.photos.length, d, assets.beats);
  const [demoAvailable, setDemoAvailable] = useState(false);
  const [normal, setNormal] = useState(false);
  const demo = demoAvailable && !normal;
  const [url, setUrl] = useState('');
  const [eta, setEta] = useState(0);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    if (
      !checkoutAutoOpened.current &&
      account.remaining !== null &&
      account.sandbox &&
      !account.profileRequired &&
      initialPlan
    ) {
      checkoutAutoOpened.current = true;
      setCheckout(true);
    }
  }, [
    account.remaining,
    account.sandbox,
    account.profileRequired,
    initialPlan,
  ]);
  const [finishing, setFinishing] = useState(false);
  useEffect(() => {
    if (['localhost', '127.0.0.1'].includes(location.hostname))
      void fetch('/api/v1/presentation')
        .then((r) => r.json())
        .then((data) => setDemoAvailable(data.enabled === true))
        .catch(() => undefined);
    return () => abort.current?.abort();
  }, []);
  useEffect(() => {
    if (!download) {
      setUrl('');
      return;
    }
    const href = URL.createObjectURL(download.blob);
    setUrl(href);
    return () => URL.revokeObjectURL(href);
  }, [download]);
  const pro =
    d.fps === 60 || product.logoFile || d.handle || d.phone || d.shop || d.cta;
  const basic = d.resolution === 1080 || d.theme >= 3 || d.music === 4;
  const locked = demo
    ? ''
    : pro && account.plan !== 'pro'
      ? 'لوگو، اطلاعات برند و ۶۰ فریم به پلن Pro نیاز دارند.'
      : basic && account.plan === 'free'
        ? 'قالب‌های جدید، آهنگ شخصی و ۱۰۸۰ به پلن Basic یا Pro نیاز دارند.'
        : '';
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState('');
  const productNeedsReview =
    problems(product).length > 0 || Boolean(product.specInput.trim());
  const previewProduct = {
    ...product,
    watermark:
      !demo && account.plan === 'free'
        ? ('free-placeholder' as const)
        : ('none' as const),
    shopHandle: demo || account.plan === 'pro' ? d.handle : '',
  };
  useEffect(() => {
    seek(0);
  }, [duration, product.photos.map((p) => p.id).join('|')]);
  useEffect(() => {
    if (!photo) return;
    const i = product.photos.findIndex((p) => p.id === photo.id);
    if (i >= 0) seek(Math.ceil(starts[i]! * 1000));
  }, [photo?.id]);
  async function exportVideo() {
    if (productNeedsReview || exporting || pending || locked || abort.current)
      return;
    setPlaying(false);
    setEta(0);
    const controller = new AbortController();
    abort.current = controller;
    const signal = controller.signal;
    setExporting(true);
    setExportError('');
    setExportProgress(0);
    let renewal: number | undefined;
    let attemptId: string | undefined;
    try {
      const reservation = demo
        ? { attemptId: undefined, watermark: 'none' as const }
        : await account.reserve();
      attemptId = reservation.attemptId;
      if (attemptId) {
        const id = attemptId;
        renewal = window.setInterval(() => {
          void account.renew(id).catch(() => undefined);
        }, 45000);
      }
      signal.throwIfAborted();
      const urls = product.photos.map((photo) =>
        URL.createObjectURL(photo.blob),
      );
      try {
        const images = await Promise.all(
          urls.map(async (url) => {
            const image = new Image();
            image.src = url;
            await image.decode();
            return image;
          }),
        );
        const start = performance.now();
        let previousUpdate = -Infinity;
        const result = await encode({
          images,
          photos: product.photos,
          direction: d,
          assets,
          audio: buffer,
          signal,
          composition: { ...previewProduct, watermark: reservation.watermark },
          onProgress: (value) => {
            const now = performance.now();
            if (value > 0 && value < 1 && now - previousUpdate < 150) return;
            previousUpdate = now;
            setExportProgress(value);
            setEta(
              value > 0.03
                ? Math.ceil(
                    ((performance.now() - start) * (1 - value)) / value / 1000,
                  )
                : 0,
            );
          },
        });
        signal.throwIfAborted();
        await checkPlayback(result.blob, signal, d);
        signal.throwIfAborted();
        setFinishing(true);
        window.clearInterval(renewal);
        if (attemptId) await account.complete(attemptId);
        attemptId = undefined;
        const file = {
          ...result,
          name:
            product.name
              .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '')
              .trim()
              .slice(0, 70) || 'product',
        };
        setDownload(file);
        saveVideo(file);
      } finally {
        urls.forEach((url) => URL.revokeObjectURL(url));
      }
    } catch (error) {
      if (attemptId) {
        try {
          await account.release(attemptId);
        } catch {
          setExportError('وضعیت سهمیه تأیید نشد. اتصال را بررسی کنید.');
          return;
        }
      }
      setExportError(
        signal.aborted
          ? 'ساخت لغو شد. می‌توانید دوباره تلاش کنید.'
          : error instanceof Error
            ? error.message
            : 'ساخت ویدیو انجام نشد.',
      );
    } finally {
      window.clearInterval(renewal);
      setExporting(false);
      abort.current = null;
      setFinishing(false);
      if (!demo) void account.refresh();
    }
  }

  const controls = (
    <>
      <div className="playback-controls">
        <button
          type="button"
          aria-label={playing ? 'مکث' : 'پخش'}
          onClick={() => {
            if (playing) setPlaying(false);
            else play();
          }}
          disabled={!product.photos.length || pending || exporting}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button
          type="button"
          aria-label="پخش دوباره"
          onClick={() => {
            play(true);
          }}
          disabled={!product.photos.length || pending || exporting}
        >
          <RotateCcw />
        </button>
        <input
          aria-label="جابه‌جایی زمان پیش‌نمایش"
          type="range"
          min="0"
          max={duration}
          step="1"
          value={time}
          onChange={(event) => {
            setPlaying(false);
            seek(Number(event.target.value));
          }}
          disabled={!product.photos.length || pending || exporting}
        />
        <span dir="ltr">
          {(time / 1000).toFixed(1)} / {d.seconds.toFixed(1)}
        </span>
      </div>

      <div className="vk-scenes">
        <select
          aria-label="سرعت پیش‌نمایش"
          dir="ltr"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        >
          {[0.5, 1, 1.5, 2].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
        {starts.map((start, i) => (
          <button
            type="button"
            key={i}
            aria-label={'رفتن به تصویر ' + (i + 1)}
            aria-pressed={
              time >= start * 1000 && time < (starts[i + 1] ?? Infinity) * 1000
            }
            onClick={() => seek(Math.ceil(start * 1000))}
          >
            {(i + 1).toLocaleString('fa-IR')}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {pending && !error && <p role="status">در حال آماده‌سازی رسانه…</p>}
    </>
  );
  return (
    <>
      <section
        id="studio-preview"
        className="panel preview-panel studio-preview"
        aria-label="پیش‌نمایش ویدیو"
      >
        <div className="preview-heading">
          <div className="heading-with-icon">
            <ScanLine />
            <h2>پیش‌نمایش</h2>
          </div>
          <span className="static-tag">
            <i />
            {d.seconds.toLocaleString('fa-IR')} ثانیه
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
          {!expanded && (
            <Poster assets={assets} product={previewProduct} time={time} />
          )}
        </div>
        {!expanded && controls}
        <div className="preview-meta">
          <span>
            <Ratio size={17} />
            قاب <bdi dir="ltr">{d.ratio}</bdi>
          </span>
          <span dir="ltr">
            <Aperture size={15} />
            {width} × {height}
          </span>
        </div>
        {expanded && (
          <Modal title="پیش‌نمایش ویدیو" onClose={() => setExpanded(false)}>
            <div
              className="vk-cinema"
              style={{ '--vk-ratio': width / height } as CSSProperties}
            >
              <div className="expanded-poster">
                <Poster assets={assets} product={previewProduct} time={time} />
              </div>
              {controls}
              {document.fullscreenEnabled && (
                <button
                  className="studio-secondary"
                  type="button"
                  onClick={(e) => {
                    if (document.fullscreenElement)
                      void document.exitFullscreen();
                    else
                      void e.currentTarget.parentElement
                        ?.requestFullscreen()
                        .catch(() => undefined);
                  }}
                >
                  تمام‌صفحه
                </button>
              )}
            </div>
          </Modal>
        )}
        <a className="jump-preview return-editor" href="#studio-start">
          بازگشت به تنظیمات ↑
        </a>
      </section>
      <section
        className="panel editor studio-stage"
        id="studio-panel-2"
        hidden={!showOutput}
      >
        <div className="section-title">
          <div className="heading-with-icon">
            <Download />
            <h2 id="studio-stage-2" tabIndex={-1}>
              خروجی و سهمیه
            </h2>
          </div>
        </div>
        <div className="studio-output">
          {productNeedsReview && (
            <p className="studio-output-note">
              برای ساخت ویدیو، اطلاعات و تصاویر محصول را تکمیل و بازبینی کنید.
              <button
                type="button"
                className="studio-secondary"
                onClick={onEditProduct}
              >
                بازبینی محصول
              </button>
            </p>
          )}
          <fieldset disabled={exporting}>
            <OutputControls product={product} change={change} />
          </fieldset>
          {demoAvailable && (
            <label className="vk-demo">
              <input
                type="checkbox"
                checked={demo}
                disabled={exporting}
                onChange={(e) => setNormal(!e.target.checked)}
              />{' '}
              حالت ارائهٔ محلی · بدون محدودیت و واترمارک
            </label>
          )}
          {d.format === 'mp4' && (
            <p className="studio-output-note">
              اگر مرورگر از H.264 پشتیبانی نکند، فایل MP4 ممکن است با VP9 ساخته
              شود و در بعضی پخش‌کننده‌ها باز نشود.
            </p>
          )}
          {locked && <p className="warning">{locked}</p>}
          {!demo && (
            <div className="studio-account">
              {account.remaining === null ? (
                <>
                  <a href="/account" className="subtle-link">
                    ورود و ثبت‌نام در حساب کاربری
                  </a>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void account.signInDemo();
                    }}
                  >
                    <label>
                      کد محرمانهٔ ورود ارائه
                      <input
                        type="password"
                        dir="ltr"
                        autoComplete="one-time-code"
                        required
                        minLength={16}
                        maxLength={128}
                        value={account.demoCode}
                        onChange={(event) =>
                          account.setDemoCode(event.target.value)
                        }
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={account.busy || !account.demoCode}
                    >
                      ورود به حساب نمایشی استاد
                    </button>
                  </form>
                </>
              ) : account.profileRequired ? (
                <a href="/account" className="subtle-link">
                  ابتدا اطلاعات حساب کاربری را تکمیل کنید
                </a>
              ) : (
                <>
                  <p>
                    پلن{' '}
                    {account.plan === 'free'
                      ? 'رایگان'
                      : account.plan === 'basic'
                        ? 'Basic'
                        : 'Pro'}
                    {account.expiry &&
                      ` تا ${new Date(account.expiry).toLocaleDateString('fa-IR')}`}
                  </p>
                  {account.sandbox && (
                    <button
                      className="studio-secondary"
                      type="button"
                      disabled={exporting || account.busy}
                      onClick={() => setCheckout(true)}
                    >
                      ارتقا، تمدید و تاریخچه پرداخت
                    </button>
                  )}
                  <p role="status">
                    سهمیهٔ باقی‌مانده:{' '}
                    {account.remaining.toLocaleString('fa-IR')}
                  </p>
                  <button
                    className="studio-secondary"
                    type="button"
                    disabled={exporting || account.busy}
                    onClick={() => {
                      setDownload(undefined);
                      void account.signOut();
                    }}
                  >
                    خروج
                  </button>
                </>
              )}
              {account.error && <p role="alert">{account.error}</p>}
            </div>
          )}
          <button
            type="button"
            className="primary export-video"
            onClick={() => void exportVideo()}
            disabled={
              productNeedsReview ||
              exporting ||
              pending ||
              Boolean(locked) ||
              (!demo &&
                (!account.remaining || account.busy || account.profileRequired))
            }
          >
            {exporting
              ? `در حال ساخت ویدیو… ${Math.round(exportProgress * 100)}٪`
              : 'ساخت و دانلود ویدیو'}
          </button>
          {exporting && (
            <div className="vk-progress" role="status">
              <progress value={exportProgress} max="1" />
              {finishing
                ? 'ثبت خروجی…'
                : eta > 0
                  ? 'حدود ' + eta.toLocaleString('fa-IR') + ' ثانیه مانده'
                  : 'در حال پردازش…'}
              <button
                type="button"
                className="studio-secondary"
                disabled={finishing}
                onClick={() => abort.current?.abort()}
              >
                لغو ساخت
              </button>
            </div>
          )}
          {download && (
            <div className="vk-result">
              {download.engine === 'MediaRecorder' && (
                <p>
                  ضبط زنده انجام شد. نرخ فریم واقعی به سرعت دستگاه بستگی دارد.
                </p>
              )}
              {url && (
                <video
                  controls
                  playsInline
                  src={url}
                  aria-label="آخرین ویدیوی ساخته‌شده"
                />
              )}
              <p>
                <bdi>
                  {download.name}.{download.extension}
                </bdi>{' '}
                · {(download.blob.size / 1048576).toFixed(2)} مگابایت ·{' '}
                {download.engine}
              </p>
              <button
                className="studio-secondary"
                type="button"
                onClick={() => saveVideo(download)}
              >
                دانلود دوبارهٔ آخرین ویدیو
              </button>
            </div>
          )}
          {checkout && (
            <Modal title="پرداخت آزمایشی" onClose={() => setCheckout(false)}>
              <SandboxCheckout {...(initialPlan ? { initialPlan } : {})} />
            </Modal>
          )}
          {exportError && (
            <p className="errors" role="alert">
              {exportError}
            </p>
          )}
        </div>
        <div className="studio-stage-actions">
          <button type="button" className="studio-secondary" onClick={onBack}>
            <ArrowRight size={17} /> بازگشت به قالب
          </button>
        </div>
      </section>
    </>
  );
}

function Poster({
  product,
  assets,
  time = 0,
}: {
  product: Product;
  assets: SceneAssets;
  time?: number;
}) {
  const size = dimensions(settings(product.direction));
  return (
    <div
      className="poster"
      style={{
        aspectRatio: size.width + '/' + size.height,
        ...(size.width / size.height > 0.7
          ? { width: 'min(100%, 62dvh)' }
          : {}),
      }}
    >
      <AnimatedScene assets={assets} product={product} time={time} />
    </div>
  );
}

function saveVideo(result: { name: string; blob: Blob; extension: string }) {
  const url = URL.createObjectURL(result.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'videokart-' + result.name + '.' + result.extension;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
