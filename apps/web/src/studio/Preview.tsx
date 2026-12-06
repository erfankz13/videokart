import { useEffect, useRef, useState } from 'react';
import { renderVideo, VIDEO_OUTPUT } from '@videokart/renderer';
import { ArrowRight, Download, Pause, Play, RotateCcw } from 'lucide-react';
import { AnimatedScene } from './AnimatedScene';
import { Maximize2, Aperture, Ratio, ScanLine } from 'lucide-react';
import { problems, type Product, type ProductPhoto } from './product';
import { useExportAccount } from './useExportAccount';
import { SandboxCheckout } from './SandboxCheckout';
import { Modal } from '../Shell';

export function Preview({
  product,
  photo,
  showOutput,
  onEditProduct,
  onBack,
}: {
  product: Product;
  photo?: ProductPhoto | undefined;
  showOutput: boolean;
  onEditProduct: () => void;
  onBack: () => void;
}) {
  const account = useExportAccount();
  const [checkout, setCheckout] = useState(false);
  const [shopHandle, setShopHandle] = useState('');
  const [download, setDownload] = useState<{ blob: Blob; extension: string }>();
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState('');
  const productNeedsReview =
    problems(product).length > 0 || Boolean(product.specInput.trim());
  const previewProduct = {
    ...product,
    watermark:
      account.plan === 'free'
        ? ('free-placeholder' as const)
        : ('none' as const),
    shopHandle: account.plan === 'pro' ? shopHandle : '',
  };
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
  async function exportVideo() {
    if (productNeedsReview || exporting) return;
    setExporting(true);
    setExportError('');
    setExportProgress(0);
    let attemptId: string | undefined;
    try {
      const reservation = await account.reserve();
      attemptId = reservation.attemptId;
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
        const result = await renderVideo({
          images,
          photos: product.photos,
          composition: {
            ...product,
            watermark: reservation.watermark,
            shopHandle:
              account.plan === 'pro' && reservation.watermark === 'none'
                ? shopHandle
                : '',
          },
          onProgress: setExportProgress,
        });
        await account.complete(attemptId);
        attemptId = undefined;
        setDownload(result);
        saveVideo(result);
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
        error instanceof Error ? error.message : 'ساخت ویدیو انجام نشد.',
      );
    } finally {
      setExporting(false);
      void account.refresh();
    }
  }

  return (
    <>
      <section
        className="panel preview-panel studio-preview"
        aria-label="پیش‌نمایش ویدیو"
      >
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
          <Poster product={previewProduct} time={time} />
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
              <Poster product={previewProduct} time={time} />
            </div>
          </Modal>
        )}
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
          <div className="studio-account">
            {account.remaining === null ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void account.signIn();
                }}
              >
                <label>
                  شماره موبایل آزمایشی
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={account.phone}
                    onChange={(event) => account.setPhone(event.target.value)}
                  />
                </label>
                <button type="submit" disabled={account.busy}>
                  ورود آزمایشی
                </button>
              </form>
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
                {account.plan === 'pro' && (
                  <label>
                    شناسه فروشگاه روی ویدیو
                    <input
                      dir="ltr"
                      value={shopHandle}
                      maxLength={24}
                      onChange={(event) => setShopHandle(event.target.value)}
                    />
                  </label>
                )}
                <p role="status">
                  سهمیهٔ باقی‌مانده: {account.remaining.toLocaleString('fa-IR')}
                </p>
                <button
                  className="studio-secondary"
                  type="button"
                  disabled={exporting || account.busy}
                  onClick={() => {
                    setDownload(undefined);
                    setShopHandle('');
                    void account.signOut();
                  }}
                >
                  خروج
                </button>
              </>
            )}
            {account.error && <p role="alert">{account.error}</p>}
          </div>
          <button
            type="button"
            className="primary export-video"
            onClick={() => void exportVideo()}
            disabled={
              productNeedsReview ||
              exporting ||
              !account.remaining ||
              account.busy
            }
          >
            {exporting
              ? `در حال ساخت ویدیو… ${Math.round(exportProgress * 100)}٪`
              : 'ساخت و دانلود ویدیو'}
          </button>
          {download && (
            <button
              className="studio-secondary"
              type="button"
              onClick={() => saveVideo(download)}
            >
              دانلود دوبارهٔ آخرین ویدیو
            </button>
          )}
          {checkout && (
            <Modal title="پرداخت آزمایشی" onClose={() => setCheckout(false)}>
              <SandboxCheckout onChange={account.refresh} />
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

function Poster({ product, time = 0 }: { product: Product; time?: number }) {
  return (
    <div className="poster">
      <AnimatedScene product={product} time={time} />
    </div>
  );
}

function saveVideo(result: { blob: Blob; extension: string }) {
  const url = URL.createObjectURL(result.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'videokart-product.' + result.extension;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
