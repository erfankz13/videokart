import {
  ACCENTS,
  TEMPLATE_IDS,
  TEMPLATE_MOTION,
  resolveComposition,
  specificationCapacity,
  type MotionVariation,
  type TemplateId,
} from '@videokart/renderer';
import type { CSSProperties } from 'react';
import type { Product } from './product';

const names: Record<TemplateId, string> = {
  tech: 'Tech',
  industrial: 'Industrial',
  minimal: 'Minimal',
};
const descriptions: Record<TemplateId, string> = {
  tech: 'درخشان و پرانرژی',
  industrial: 'فنی و استوار',
  minimal: 'آرام و خلوت',
};
const motionNames: Record<MotionVariation, string> = {
  drift: 'حرکت افقی',
  rise: 'حرکت عمودی',
  settle: 'نزدیک‌شدن آرام',
};
const accentNames = {
  violet: 'بنفش',
  blue: 'آبی',
  cyan: 'فیروزه‌ای',
  orange: 'نارنجی',
  rose: 'صورتی',
} as const;
const motions: MotionVariation[] = ['drift', 'rise', 'settle'];

export function TemplateControls({
  product,
  change,
}: {
  product: Product;
  change: (patch: Partial<Product>) => void;
}) {
  const resolved = resolveComposition(product);
  const capacity = specificationCapacity(Boolean(resolved.price));
  return (
    <section className="template-controls panel" aria-label="انتخاب قالب">
      <div className="field-heading">
        <h2>قالب و سبک ویدیو</h2>
        <span>مرحلهٔ ۲</span>
      </div>
      <div className="template-options">
        {TEMPLATE_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={`template-option ${id}`}
            aria-pressed={resolved.template === id}
            onClick={() =>
              change({ template: id, motionStyle: TEMPLATE_MOTION[id] })
            }
          >
            <span
              className="template-sample"
              style={{ '--template-accent': resolved.color } as CSSProperties}
            />
            <strong dir="ltr">{names[id]}</strong>
            <small>{descriptions[id]}</small>
          </button>
        ))}
      </div>
      <h3>رنگ تأکیدی</h3>
      <div className="accent-options" role="group" aria-label="رنگ تأکیدی">
        {(Object.keys(ACCENTS) as (keyof typeof ACCENTS)[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-label={accentNames[id]}
            aria-pressed={resolved.accent === id}
            style={{ backgroundColor: ACCENTS[id] }}
            onClick={() => change({ accent: id })}
          />
        ))}
      </div>
      <button
        className="motion-change"
        type="button"
        onClick={() => {
          const next =
            motions[(motions.indexOf(resolved.motion) + 1) % motions.length]!;
          change({ motionStyle: next });
        }}
      >
        تغییر سبک حرکت <span>{motionNames[resolved.motion]}</span>
      </button>
      {product.specs.length > capacity && (
        <p className="warning" role="status">
          برای خوانایی قالب، حداکثر {capacity.toLocaleString('fa-IR')} مشخصه در
          پیش‌نمایش جا می‌گیرد. مشخصات را کوتاه یا انتخاب کنید؛ تعداد باقی‌مانده
          در ویدیو نشان داده می‌شود.
        </p>
      )}
    </section>
  );
}
