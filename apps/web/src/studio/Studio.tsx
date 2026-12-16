import { DirectorControls } from './DirectorControls';
import { FramingControls } from './FramingControls';
import { TemplateControls } from './TemplateControls';
import { useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  CircleCheck,
  FolderOpen,
  Layers3,
  Download,
  ArrowRight,
  Package,
  Save,
  Trash2,
} from 'lucide-react';
import { Header, Modal } from '../Shell';
import { Preview } from './Preview';
import { PhotoPicker } from './PhotoPicker';
import { Specifications } from './Specifications';
import {
  displayPrice,
  fa,
  problems,
  specifications,
  type Product,
} from './product';
import { useProduct } from './useProduct';

const states = {
  empty: 'پیش‌نویس جدید',
  saving: 'در حال ذخیره…',
  saved: 'ذخیره‌شده روی دستگاه',
  failed: 'ذخیره روی دستگاه انجام نشد. می‌توانید به ویرایش ادامه دهید.',
  conflict:
    'پیش‌نویس در زبانه‌ای دیگر تغییر کرده است. برای دریافت نسخهٔ فعلی صفحه را تازه کنید.',
};
const modes = { amount: 'مبلغ', hidden: 'مخفی', custom: 'متن دلخواه' } as const;
const stages = [
  { label: 'محصول', icon: Package },
  { label: 'قالب', icon: Layers3 },
  { label: 'خروجی', icon: Download },
] as const;

export default function Studio() {
  const { product, loading, status, update, erase, saveForReview } =
    useProduct();
  const [selectedPhoto, setSelectedPhoto] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [modal, setModal] = useState<'delete' | 'review' | null>(null);
  const [pending, setPending] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [pickerVersion, setPickerVersion] = useState(0);
  const [stage, setStage] = useState(0);
  function navigate(next: number) {
    setStage(next);
    requestAnimationFrame(() => {
      document.getElementById('studio-stage-' + next)?.focus();
    });
  }
  const errors = reviewed ? problems(product) : [];
  function change(patch: Partial<Product>) {
    setDeleted(false);
    void update(patch);
  }
  async function review() {
    const next = {
      ...product,
      specs: [...product.specs, ...specifications(product.specInput)],
      specInput: '',
    };
    setReviewed(true);
    if (problems(next).length) {
      if (product.specInput.trim()) change(next);
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('#validation')?.focus(),
      );
      return;
    }
    setPending(true);
    if (product.specInput) await update(next);
    else await saveForReview();
    setPending(false);
    setModal('review');
  }
  async function remove() {
    setPending(true);
    const ok = await erase();
    setPending(false);
    setModal(null);
    setReviewed(false);
    setDeleted(ok);
    setPickerVersion((v) => v + 1);
  }
  return (
    <>
      <Header studio />
      <main className="wrap workspace">
        <div className="page-title">
          <div>
            <div className="breadcrumb">
              <a href="/">خانه</a>
              <span>/</span>استودیو
            </div>
            <h1>استودیوی ساخت ویدیو</h1>
          </div>
          <div className="vk-mode" role="group" aria-label="نسخهٔ استودیو">
            {[false, true].map((classic) => (
              <button
                type="button"
                key={String(classic)}
                disabled={
                  loading || busy || (classic && product.photos.length > 5)
                }
                aria-pressed={Boolean(product.direction?.classic) === classic}
                onClick={() =>
                  change({ direction: { ...product.direction, classic } })
                }
              >
                {classic ? 'استاندارد G3' : 'استودیو V2'}
              </button>
            ))}
          </div>
        </div>
        <nav className="studio-navigation" aria-label="مراحل ساخت ویدیو">
          <ol>
            {stages.map(({ label, icon: Icon }, index) => (
              <li key={label}>
                <button
                  type="button"
                  aria-current={stage === index ? 'step' : undefined}
                  aria-controls={'studio-panel-' + index}
                  onClick={() => navigate(index)}
                >
                  <Icon aria-hidden="true" size={18} />
                  <span>{label}</span>
                  <small aria-hidden="true">{fa(index + 1)}</small>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="studio-grid studio-flow">
          <section
            className="panel editor studio-stage"
            id="studio-panel-0"
            hidden={stage !== 0}
          >
            <div className="section-title">
              <div className="heading-with-icon">
                <Package />
                <h2 id="studio-stage-0" tabIndex={-1}>
                  اطلاعات و مشخصات محصول
                </h2>
              </div>
              <button
                className="icon-button delete"
                type="button"
                title="پاک کردن پیش‌نویس"
                aria-label="پاک کردن پیش‌نویس"
                disabled={loading || busy || pending}
                onClick={() => setModal('delete')}
              >
                <Trash2 size={17} />
              </button>
            </div>
            <fieldset disabled={loading || pending}>
              <PhotoPicker
                limit={product.direction?.classic ? 5 : 10}
                key={pickerVersion}
                photos={product.photos}
                change={(photos) => change({ photos })}
                busy={busy}
                onBusy={setBusy}
              />
              <div className="two-fields">
                <label>
                  نام محصول <span className="required">*</span>
                  <input
                    aria-required="true"
                    dir="auto"
                    autoComplete="off"
                    placeholder="نام و مدل محصول"
                    value={product.name}
                    onChange={(e) => change({ name: e.target.value })}
                  />
                </label>
                <label>
                  نشان تبلیغاتی <small>اختیاری</small>
                  <input
                    dir="auto"
                    placeholder="مثلاً فروش ویژه"
                    value={product.promotion}
                    onChange={(e) => change({ promotion: e.target.value })}
                  />
                </label>
              </div>
              <section>
                <div className="field-heading">
                  <h3>قیمت محصول</h3>
                  <div
                    className="segments"
                    role="group"
                    aria-label="نحوهٔ نمایش قیمت"
                  >
                    {(Object.keys(modes) as Product['priceMode'][]).map(
                      (mode) => (
                        <button
                          type="button"
                          key={mode}
                          aria-pressed={product.priceMode === mode}
                          onClick={() => change({ priceMode: mode })}
                        >
                          {modes[mode]}
                        </button>
                      ),
                    )}
                  </div>
                </div>
                {product.priceMode === 'amount' && (
                  <div className="money-field">
                    <input
                      aria-label="مبلغ به تومان"
                      inputMode="numeric"
                      dir="auto"
                      placeholder="۰"
                      value={product.amount}
                      onChange={(e) => change({ amount: e.target.value })}
                    />
                    <span>تومان</span>
                  </div>
                )}
                {product.priceMode === 'custom' && (
                  <input
                    dir="auto"
                    aria-label="متن جایگزین قیمت"
                    placeholder="مثلاً تماس بگیرید"
                    value={product.priceText}
                    onChange={(e) => change({ priceText: e.target.value })}
                  />
                )}
              </section>
              <Specifications product={product} update={change} />
              {errors.length > 0 && (
                <ul
                  id="validation"
                  tabIndex={-1}
                  role="alert"
                  className="errors"
                >
                  {errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="primary review"
                disabled={busy || pending || loading}
                onClick={() => void review()}
              >
                <Save size={18} />
                ذخیره و بازبینی محصول <ArrowLeft size={19} />
              </button>
            </fieldset>
            <div
              className={
                'save-status ' +
                (status === 'failed' || status === 'conflict' ? 'warning' : '')
              }
              role="status"
            >
              <CheckCheck size={16} />
              {loading
                ? 'در حال بازیابی پیش‌نویس…'
                : deleted
                  ? 'پیش‌نویس پاک شد.'
                  : states[status]}
            </div>
          </section>
          <section
            className="panel editor studio-stage"
            id="studio-panel-1"
            hidden={stage !== 1}
          >
            <div className="section-title">
              <div className="heading-with-icon">
                <Layers3 />
                <h2 id="studio-stage-1" tabIndex={-1}>
                  قالب و قاب‌بندی
                </h2>
              </div>
            </div>
            <fieldset disabled={loading || busy || pending}>
              <TemplateControls product={product} change={change} />
              {!product.direction?.classic && (
                <DirectorControls product={product} change={change} />
              )}
              {product.photos.length > 0 && <h3>قاب‌بندی تصاویر</h3>}
              <FramingControls
                photos={product.photos}
                selected={selectedPhoto}
                onSelect={setSelectedPhoto}
                onChange={(photos) => change({ photos })}
              />
            </fieldset>
            <div className="studio-stage-actions">
              <button
                type="button"
                className="studio-secondary"
                onClick={() => navigate(0)}
              >
                <ArrowRight size={17} /> اطلاعات محصول
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => navigate(2)}
              >
                مرحلهٔ خروجی <ArrowLeft size={17} />
              </button>
            </div>
          </section>
          <Preview
            change={change}
            product={product}
            photo={product.photos.find((p) => p.id === selectedPhoto)}
            showOutput={stage === 2}
            onEditProduct={() => navigate(0)}
            onBack={() => navigate(1)}
          />
        </div>
        {modal === 'delete' && (
          <Modal
            title="پیش‌نویس پاک شود؟"
            onClose={() => {
              if (!pending) setModal(null);
            }}
          >
            <p>همهٔ تصاویر و اطلاعات این پیش‌نویس از این دستگاه پاک می‌شوند.</p>
            <div className="tool-grid">
              <button disabled={pending} onClick={() => setModal(null)}>
                انصراف
              </button>
              <button
                className="danger"
                disabled={pending}
                onClick={() => void remove()}
              >
                بله، پاک شود
              </button>
            </div>
          </Modal>
        )}
        {modal === 'review' && (
          <Modal title="بازبینی محصول" onClose={() => setModal(null)}>
            <div className="review-summary">
              <CircleCheck />
              <h3>
                <bdi>{product.name}</bdi>
              </h3>
              <span>
                <FolderOpen size={16} />
                {fa(product.photos.length)} تصویر
              </span>
              {displayPrice(product) && (
                <p>
                  <bdi>{displayPrice(product)}</bdi>
                </p>
              )}
              {product.promotion && (
                <p>
                  <bdi>{product.promotion}</bdi>
                </p>
              )}
              {product.specs.length > 0 && (
                <ul>
                  {product.specs.map((s, i) => (
                    <li key={i}>
                      <bdi>{s}</bdi>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="field-note">{states[status]}</p>
            <div className="studio-stage-actions">
              <button
                type="button"
                className="studio-secondary"
                onClick={() => setModal(null)}
              >
                بازگشت به ویرایش
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setModal(null);
                  navigate(1);
                }}
              >
                انتخاب قالب <ArrowLeft size={17} />
              </button>
            </div>
          </Modal>
        )}
      </main>
    </>
  );
}
