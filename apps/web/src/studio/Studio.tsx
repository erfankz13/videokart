import { FramingControls } from './FramingControls';
import { TemplateControls } from './TemplateControls';
import { useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  CircleCheck,
  FolderOpen,
  Layers3,
  LockKeyhole,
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
          <ol className="steps" aria-label="مراحل ساخت">
            <li aria-current="step">
              <b>۱</b>محصول
            </li>
            <li aria-label="قالب، در دسترس">
              <b>۲</b>قالب
            </li>
            <li aria-label="خروجی، در مرحلهٔ بعد">
              <b>۳</b>خروجی <LockKeyhole />
            </li>
          </ol>
        </div>
        <div className="studio-grid">
          <section className="panel editor">
            <div className="section-title">
              <div className="heading-with-icon">
                <Package />
                <h2>اطلاعات محصول</h2>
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
          <div className="preview-column">
            <Preview
              product={product}
              photo={product.photos.find((p) => p.id === selectedPhoto)}
            />
            <fieldset disabled={loading || busy || pending}>
              <FramingControls
                photos={product.photos}
                selected={selectedPhoto}
                onSelect={setSelectedPhoto}
                onChange={(photos) => change({ photos })}
              />
              <TemplateControls product={product} change={change} />
            </fieldset>
          </div>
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
            <p className="field-note">
              <Layers3 size={15} /> انتخاب قالب در مرحلهٔ بعد در دسترس خواهد بود.
            </p>
            <button className="primary" onClick={() => setModal(null)}>
              بازگشت به ویرایش
            </button>
          </Modal>
        )}
      </main>
    </>
  );
}
