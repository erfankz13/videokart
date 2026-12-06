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
              تا ۵ عکس انتخاب کن و ساخت ویدیوی تبلیغاتی ۹ ثانیه‌ای محصولت را از
              استودیو شروع کن.
            </p>
            <a className="primary" href="/studio">
              ساخت اولین ویدیو <ArrowLeft />
            </a>
          </div>
          <div className="card-fan" aria-label="نمونه تصاویر محصول">
            <div className="product-card pump">
              <img src="/aurora/pump.webp" alt="پمپ صنعتی نارنجی" />
            </div>
            <div className="product-card perfume">
              <img src="/aurora/perfume.webp" alt="شیشهٔ عطر طلایی" />
            </div>
            <div className="product-card phones">
              <img src="/aurora/headphones.webp" alt="هدفون بنفش" />
              <strong dir="ltr">AURA 01</strong>
              <span>هدفون بی‌سیم</span>
            </div>
          </div>
        </div>
        <div className="feature-strip">
          <span>
            <Images />۱ تا ۵ تصویر محصول
          </span>
          <span>
            <Timer />
            ویدیوی عمودی ۹ ثانیه‌ای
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
