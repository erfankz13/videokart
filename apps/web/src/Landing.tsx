import {
  ArrowLeft,
  Images,
  ShieldCheck,
  Timer,
  Plus,
  SlidersHorizontal,
  Download,
} from 'lucide-react';
import { Header } from './Shell';
import { GuideLinks } from './Guides';

const examples = [
  {
    id: 'headphones',
    template: 'Tech',
    name: 'هدفون بی‌سیم',
    tip: 'برای لوازم دیجیتال، قیمت و یک ویژگی مهم مثل صدای استریو را کنار عکس بگذار.',
  },
  {
    id: 'perfume',
    template: 'Minimal',
    name: 'عطر کهربا',
    tip: 'برای عطر و محصولات زیبایی، کادر را روی بسته‌بندی ببند و حجم محصول را بنویس.',
  },
  {
    id: 'pump',
    template: 'Industrial',
    name: 'پمپ صنعتی',
    tip: 'برای تجهیزات صنعتی، جنس بدنه را مشخص کن و به‌جای مبلغ، «استعلام قیمت» بنویس.',
  },
];
const steps = [
  {
    icon: Images,
    title: 'عکس‌ها را بچین',
    body: 'از ۱ تا ۱۰ عکس انتخاب کن. نمای کامل محصول را اول بگذار و بعد سراغ جزئیات برو.',
  },
  {
    icon: SlidersHorizontal,
    title: 'قالب و نوشته‌ها را تنظیم کن',
    body: 'نام، قیمت و مشخصات را اضافه کن. حرکت تصویر و موسیقی را با پیش‌نمایش هماهنگ کن.',
  },
  {
    icon: Download,
    title: 'ویدیو را دانلود کن',
    body: 'برای ریلز و استوری، کادر عمودی ۹:۱۶ را انتخاب کن. وارد حسابت شو و فایل را روی دستگاهت ذخیره کن.',
  },
];
const questions = [
  [
    'ساخت اولین ویدیو چقدر هزینه دارد؟',
    'اولین خروجی با قالب‌های پایه رایگان است. برای خروجی‌های بیشتر، تعداد ویدیو و مدت اعتبار هر اشتراک را در صفحهٔ تعرفه‌ها ببین.',
  ],
  [
    'آیا عکس‌های محصول روی سرور ذخیره می‌شوند؟',
    'ساخت ویدیو در مرورگر خودت انجام می‌شود و عکس‌ها برای پردازش به سرور ویدیوکارت فرستاده نمی‌شوند. آخرین پیش‌نویس تا ۷ روز پس از ویرایش در همان مرورگر می‌ماند. پاک کردن داده‌های مرورگر ممکن است آن را حذف کند.',
  ],
  [
    'می‌توانم با گوشی و بدون نصب برنامه کلیپ بسازم؟',
    'بله، استودیو در مرورگر باز می‌شود. سرعت ساخت و امکان دریافت MP4 یا WebM به دستگاه و مرورگرت بستگی دارد. تا پایان ساخت، صفحه را باز نگه دار.',
  ],
  [
    'چطور لوگو یا آهنگ خودم را اضافه کنم؟',
    'در تنظیمات استودیو می‌توانی فایل موسیقی خودت را انتخاب کنی. خروجی با آهنگ شخصی به اشتراک Basic یا Pro نیاز دارد. برای درج لوگوی فروشگاه در خروجی، پلن Pro را انتخاب کن.',
  ],
];

function HeroImage({
  name,
  alt,
}: {
  name: 'headphones' | 'perfume' | 'pump';
  alt: string;
}) {
  const base = '/aurora/' + name;
  return (
    <img
      src={base + '-256.webp'}
      srcSet={
        base +
        '-256.webp 256w, ' +
        base +
        '-384.webp 384w, ' +
        base +
        '.webp 512w'
      }
      sizes="(max-width: 680px) min(38vw, 147px), min(21vw, 231px)"
      width="512"
      height="1024"
      fetchPriority={name === 'headphones' ? 'high' : 'auto'}
      alt={alt}
    />
  );
}
export default function Landing() {
  return (
    <>
      <Header />
      <main className="wrap landing">
        <div className="hero">
          <div className="hero-copy">
            <h1>
              از عکس محصولت
              <br />
              <em>ویدیو بساز</em>
            </h1>
            <p>
              با ویدیوکارت، عکس‌ها، قیمت و مشخصات محصولت را به یک کلیپ تبلیغاتی
              برای فروشگاه یا اینستاگرام تبدیل کن. اولین ویدیو رایگان است.
            </p>
            <div className="landing-actions">
              <a className="primary" href="/studio">
                ساخت اولین ویدیو <ArrowLeft />
              </a>
              <a className="landing-pricing-link" href="#examples">
                تماشای نمونه‌ها
              </a>
            </div>
          </div>
          <div className="card-fan" aria-label="نمونه تصاویر محصول">
            <div className="product-card pump">
              <HeroImage name="pump" alt="پمپ صنعتی نارنجی" />
            </div>
            <div className="product-card perfume">
              <HeroImage name="perfume" alt="شیشهٔ عطر طلایی" />
            </div>
            <div className="product-card phones">
              <HeroImage name="headphones" alt="هدفون بنفش" />
              <strong dir="ltr">AURA 01</strong>
              <span>هدفون بی‌سیم</span>
            </div>
          </div>
        </div>
        <div className="feature-strip">
          <span>
            <Images />۱ تا ۱۰ تصویر محصول
          </span>
          <span>
            <Timer />
            ویدیوی ۵ تا ۶۰ ثانیه‌ای
          </span>
          <span>
            <ShieldCheck />
            ذخیرهٔ تصاویر روی دستگاه
          </span>
        </div>
        <section id="examples" className="home-section">
          <h2>نمونه ویدیوهای معرفی محصول</h2>
          <p>
            ببین هر قالب با یک عکس چه خروجی‌ای می‌دهد. برای پخش، روی ویدیو بزن.
          </p>
          <div className="home-grid">
            {examples.map(({ id, name, template, tip }) => (
              <figure key={id}>
                <video
                  controls
                  playsInline
                  preload="none"
                  width="432"
                  height="768"
                  aria-label={`نمونه ویدیوی ${name} با قالب ${template}`}
                  poster={`/aurora/${id}-demo.webp`}
                  src={`/aurora/${id}-demo.mp4`}
                />
                <figcaption>
                  <h3>
                    {name} <bdi>{template}</bdi>
                  </h3>
                  <p>{tip}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section className="home-section">
          <h2>چطور از عکس محصول ویدیو بسازیم؟</h2>
          <ol className="home-grid">
            {steps.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="home-section home-guide">
          <div>
            <h2>یک ریلز فروشگاهی با سه عکس</h2>
            <p>
              برای معرفی یک جفت کفش، سه عکس را در یک ویدیوی ۹ ثانیه‌ای بچین. اول
              مدل کامل را نشان بده، بعد دوخت و بافت رویه را از نزدیک نمایش بده و
              در نمای آخر رنگ‌های موجود و قیمت را بنویس.
            </p>
            <a className="landing-pricing-link" href="/studio">
              ساخت ریلز با عکس محصول <ArrowLeft size={17} />
            </a>
          </div>
          <div>
            <h2>سؤال‌های متداول</h2>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <Plus size={18} aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <GuideLinks />
        <section className="home-plans">
          <h2>اولین ویدیوت را رایگان بساز</h2>
          <p>
            برای تولید منظم، با اشتراک Basic تا ۳۰ ویدیو و با Pro تا ۱۰۰ ویدیو
            در ۳۰ روز بساز.
          </p>
          <div className="landing-actions">
            <a className="primary" href="/studio">
              شروع رایگان <ArrowLeft size={18} />
            </a>
            <a className="landing-pricing-link" href="/pricing">
              مشاهده پلن‌ها و قیمت‌ها
            </a>
          </div>
        </section>
      </main>
    </>
  );
}
