import { ArrowLeft, Images, ShieldCheck, Timer } from 'lucide-react';
import { Header } from './Shell';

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
              تا ۱۰ عکس انتخاب کن، قالب و موسیقی را تنظیم کن و ویدیوی محصولت را
              روی همین دستگاه بساز.
            </p>
            <div className="landing-actions">
              <a className="primary" href="/studio">
                ساخت اولین ویدیو <ArrowLeft />
              </a>
              <a className="landing-pricing-link" href="/pricing">
                مشاهده پلن‌ها و قیمت‌ها
              </a>
            </div>
          </div>
          <div className="card-fan" aria-label="نمونه تصاویر محصول">
            <div className="product-card pump">
              <img src="/aurora/pump.webp" alt="پمپ صنعتی نارنجی" />
            </div>
            <div className="product-card perfume">
              <img src="/aurora/perfume.webp" alt="شیشهٔ عطر طلایی" />
            </div>
            <div className="product-card phones">
              <img
                fetchPriority="high"
                src="/aurora/headphones.webp"
                alt="هدفون بنفش"
              />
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
      </main>
    </>
  );
}
