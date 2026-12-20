import { ArrowLeft, Check, Sparkles, ShieldCheck } from 'lucide-react';
import { Header } from './Shell';

const plans = [
  {
    name: 'رایگان',
    price: '۰',
    period: 'برای شروع',
    description: 'برای آشنایی با ساخت ویدیوی محصول',
    allowance: '۱ ویدیو',
    features: [
      'ساخت یک ویدیوی محصول',
      'قالب‌های پایه',
      'پیش‌نمایش و خروجی روی دستگاه',
    ],
    action: 'شروع رایگان',
    href: '/studio?stage=output&plan=basic',
    featured: false,
  },
  {
    name: 'Basic',
    price: '۱۹۹٬۰۰۰',
    period: '۳۰ روز',
    description: 'برای فروشگاه‌هایی که مرتب محتوا تولید می‌کنند',
    allowance: '۳۰ ویدیو',
    features: [
      'بدون واترمارک',
      'قالب‌های Tech، Industrial و Minimal',
      'خروجی HD با ۳۰ فریم بر ثانیه',
      '۳۰ روز اعتبار اشتراک',
    ],
    action: 'انتخاب Basic',
    href: '/studio?stage=output',
    featured: false,
  },
  {
    name: 'Pro',
    price: '۴۹۹٬۰۰۰',
    period: '۳۰ روز',
    description: 'برای تولید محتوای بیشتر و برندینگ فروشگاه',
    allowance: '۱۰۰ ویدیو',
    features: [
      'تمام امکانات Basic',
      'برندینگ اختصاصی فروشگاه',
      'سهمیه بیشتر تولید ویدیو',
      '۳۰ روز اعتبار اشتراک',
    ],
    action: 'انتخاب Pro',
    href: '/studio?stage=output&plan=pro',
    featured: true,
  },
];

export default function Pricing() {
  return (
    <>
      <Header />
      <main className="wrap pricing-page">
        <div className="pricing-intro">
          <span className="pricing-eyebrow">
            <Sparkles size={16} /> پلن‌های VideoKart
          </span>
          <h1>پلن مناسب فروشگاهت را انتخاب کن</h1>
          <p>
            با عکس‌های محصولاتت ویدیوهای معرفی بساز. از پلن رایگان شروع کن و هر
            زمان نیاز داشتی اشتراکت را ارتقا بده.
          </p>
        </div>
        <section className="pricing-grid" aria-label="مقایسه پلن‌های اشتراک">
          {plans.map((plan) => (
            <article
              className={
                plan.featured ? 'pricing-card featured' : 'pricing-card'
              }
              key={plan.name}
            >
              {plan.featured && (
                <span className="pricing-popular">پیشنهاد ویژه</span>
              )}
              <div className="pricing-card-heading">
                <h2>{plan.name}</h2>
                <p>{plan.description}</p>
              </div>
              <div className="pricing-price">
                <strong>{plan.price}</strong>
                <span>تومان</span>
                <small>{plan.period}</small>
              </div>
              <div className="pricing-allowance">
                <strong>{plan.allowance}</strong>
                <span>سهمیه ساخت ویدیو</span>
              </div>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check size={17} />
                    {feature}
                  </li>
                ))}
              </ul>
              <a
                className={
                  plan.featured
                    ? 'primary pricing-action'
                    : 'pricing-secondary pricing-action'
                }
                href={plan.href}
              >
                {plan.action}
                <ArrowLeft size={17} />
              </a>
            </article>
          ))}
        </section>
        <div className="pricing-note">
          <ShieldCheck size={19} />
          <p>
            پرداخت اشتراک در حال حاضر در محیط آزمایشی انجام می‌شود و هیچ مبلغ
            واقعی از حساب شما کسر نخواهد شد. برای خرید، ابتدا وارد استودیو شوید
            و از بخش «خروجی و سهمیه» گزینه ارتقا و تمدید را انتخاب کنید.
          </p>
        </div>
        <div className="pricing-faq">
          <h2>چطور اشتراک بخرم؟</h2>
          <p>
            پس از ورود به استودیو، در مرحله خروجی و سهمیه، پلن موردنظر را انتخاب
            کنید. نتیجه پرداخت آزمایشی و تاریخچه سفارش‌ها در همان بخش قابل
            مشاهده است.
          </p>
        </div>
      </main>
    </>
  );
}
