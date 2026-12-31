import { useState, useEffect } from 'react';
import { Header, Modal } from './Shell';
import Traffic from './Traffic';
import {
  paymentStatusLabels,
  type SandboxPayment,
} from './studio/SandboxCheckout';

type Member = {
  id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  is_demo: boolean;
  is_test: boolean;
  plan: string;
  period: string | null;
  allowance: number;
  used: number;
  expires: string | null;
  created_at: string;
};
type Order = SandboxPayment & { phone: string };
type View = 'users' | 'orders';
type Report = {
  items: (Member | Order)[];
  more: boolean;
  stats: Record<
    | 'users'
    | 'active'
    | 'orders'
    | 'paid'
    | 'pending'
    | 'cancelled'
    | 'total'
    | 'month'
    | 'today',
    string
  >;
  view: View;
  page: number;
  search: string;
};
const date = (v: string | null) =>
  v ? new Date(v).toLocaleDateString('fa-IR') : '—';
const number = (n: string | number) => Number(n).toLocaleString('fa-IR');
export default function Admin() {
  const [key, setKey] = useState('');
  const [data, setData] = useState<Report>();
  const [member, setMember] = useState<Member>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const clear = () => window.location.replace('/admin');
    const hide = () => {
      setKey('');
      setMember(undefined);
      setData(undefined);
    };
    window.addEventListener('pagehide', hide);
    const timeout = data ? setTimeout(clear, 900000) : undefined;
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('pagehide', hide);
    };
  }, [data]);
  async function load(view: View, page = 0, search = '', credit?: object) {
    setBusy(true);
    setMessage('');
    const send = (path: string, body: object) =>
      fetch('/api/v1/admin/' + path, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + key.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        redirect: 'error',
      });
    let saved = false;
    try {
      if (credit) {
        const result = await send('credit', credit);
        if (result.status === 409) {
          setMessage(
            'سهمیه تغییر کرده یا کمتر از مصرف است. فهرست را تازه کنید.',
          );
          return;
        }
        if (!result.ok) throw Error();
        saved = true;
        setMember(undefined);
      }
      const response = await send('list', { view, page, search });
      if (response.status === 429) {
        setMessage(
          'تلاش‌های ناموفق زیاد بود. یک دقیقه دیگر دوباره امتحان کنید.',
        );
        return;
      }
      if (response.status === 401) {
        setData(undefined);
        setKey('');
        setMessage('کلید مدیریت معتبر نیست.');
        return;
      }
      if (!response.ok) throw Error();
      setData({ ...(await response.json()), view, page, search });
      if (saved) setMessage('سهمیه به‌روز شد.');
    } catch {
      setMessage(
        saved
          ? 'تغییر ثبت شد. فهرست را تازه کنید.'
          : 'درخواست انجام نشد. اتصال و دسترسی را بررسی کنید.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="wrap console-page">
        <div className="console-row">
          <h1>مدیریت ویدیوکارت</h1>
          {data && (
            <button
              className="studio-secondary"
              onClick={() => window.location.replace('/admin')}
            >
              خروج از مدیریت
            </button>
          )}
        </div>
        {!member && message && <p role="status">{message}</p>}
        {!data ? (
          <form
            className="panel console-form"
            onSubmit={(e) => {
              e.preventDefault();
              void load('users');
            }}
          >
            <label>
              کلید خصوصی مدیریت
              <input
                type="password"
                dir="ltr"
                autoComplete="off"
                required
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              ورود به پنل
            </button>
          </form>
        ) : (
          <>
            <section className="metrics">
              {(
                [
                  ['users', 'کل کاربران'],
                  ['active', 'اشتراک فعال'],
                  ['orders', 'کل سفارش‌ها'],
                  ['paid', 'پرداخت موفق'],
                  ['pending', 'در انتظار پرداخت'],
                  ['cancelled', 'لغوشده'],
                  ['total', 'فروش واقعی کل (تومان)'],
                  ['month', 'فروش این ماه (تومان)'],
                  ['today', 'فروش امروز (تومان)'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="panel">
                  <span>{label}</span>
                  <strong>{number(data.stats[field])}</strong>
                </div>
              ))}
            </section>
            <Traffic token={key} />
            <p>
              آمار فروش فقط پرداخت‌های واقعی تأییدشده را محاسبه می‌کند؛
              پرداخت‌های آزمایشی در این مبالغ وارد نمی‌شوند.
            </p>
            <div className="console-row">
              <div className="vk-mode">
                {(['users', 'orders'] as const).map((view) => (
                  <button
                    key={view}
                    disabled={busy}
                    aria-pressed={data.view === view}
                    onClick={() => void load(view, 0, data.search)}
                  >
                    {view === 'users' ? 'کاربران و سهمیه' : 'سفارش‌ها'}
                  </button>
                ))}
              </div>
              <button
                className="studio-secondary"
                disabled={busy}
                onClick={() => void load(data.view, data.page, data.search)}
              >
                تازه‌سازی
              </button>
            </div>
            <form
              key={data.search}
              className="console-row"
              onSubmit={(e) => {
                e.preventDefault();
                void load(
                  data.view,
                  0,
                  String(new FormData(e.currentTarget).get('search')).trim(),
                );
              }}
            >
              <input
                type="search"
                aria-label="جستجو"
                name="search"
                maxLength={100}
                defaultValue={data.search}
                placeholder="نام، موبایل، ایمیل یا شناسه"
              />
              <button className="primary" disabled={busy}>
                جستجو
              </button>
            </form>
            {!data.items.length && <p>موردی پیدا نشد.</p>}
            {data.items.map((item) => (
              <article className="panel console-item" key={item.id}>
                {'used' in item ? (
                  <>
                    <div>
                      <strong>
                        {item.first_name} {item.last_name}{' '}
                        {item.is_demo
                          ? 'نمایشی'
                          : item.is_test
                            ? 'آزمایشی'
                            : ''}
                      </strong>
                      <bdi>{item.phone}</bdi>
                      <bdi>{item.email}</bdi>
                      <small>عضویت {date(item.created_at)}</small>
                    </div>
                    <div>
                      <strong>
                        {item.plan === 'free' ? 'رایگان' : item.plan}
                      </strong>
                      پایان دوره {date(item.expires)}
                      <span>
                        مانده {number(item.allowance - item.used)} از{' '}
                        {number(item.allowance)}
                      </span>
                    </div>
                    <div>
                      <button
                        className="studio-secondary"
                        disabled={busy}
                        onClick={() => {
                          setMessage('');
                          setMember(item);
                        }}
                      >
                        تغییر سهمیه
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => void load('orders', 0, item.id)}
                      >
                        سفارش‌های کاربر
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <strong>
                        {item.live ? 'واقعی' : 'آزمایشی'} ·{' '}
                        {paymentStatusLabels[item.status]} ·{' '}
                        {item.amount === 10000 ? 'Basic (تست)' : item.plan}
                      </strong>
                      <bdi>{item.phone}</bdi>
                      {date(item.created_at)}
                    </div>
                    <div>
                      <strong>{number(item.amount)} تومان</strong>پیگیری{' '}
                      {item.ref_id ?? '—'}
                      <small>
                        دوره {date(item.starts_at)} تا {date(item.ends_at)}
                      </small>
                    </div>
                    <bdi>{item.id}</bdi>
                  </>
                )}
              </article>
            ))}
            <div className="console-row">
              <button
                className="studio-secondary"
                disabled={busy || !data.page}
                onClick={() => void load(data.view, data.page - 1, data.search)}
              >
                قبلی
              </button>
              صفحه {number(data.page + 1)}
              <button
                className="studio-secondary"
                disabled={busy || !data.more}
                onClick={() => void load(data.view, data.page + 1, data.search)}
              >
                بعدی
              </button>
            </div>
            {member && (
              <Modal
                title="تغییر سهمیهٔ دورهٔ جاری"
                onClose={() => {
                  if (!busy) setMember(undefined);
                }}
              >
                <form
                  className="console-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    void load('users', data.page, data.search, {
                      id: member.id,
                      period: member.period,
                      previous: member.allowance,
                      allowance: Number(form.get('allowance')),
                      reason: form.get('reason'),
                    });
                  }}
                >
                  <p>
                    <bdi>{member.phone}</bdi> · مصرف و رزرو{' '}
                    {number(member.used)} از {number(member.allowance)}
                  </p>
                  <label>
                    سهمیه کل جدید
                    <input
                      name="allowance"
                      type="number"
                      min={member.used}
                      max={10000}
                      required
                      defaultValue={member.allowance}
                    />
                  </label>
                  <label>
                    دلیل تغییر
                    <input
                      name="reason"
                      minLength={3}
                      maxLength={200}
                      required
                    />
                  </label>
                  {message && <p role="alert">{message}</p>}
                  <button className="primary" disabled={busy}>
                    ثبت تغییر سهمیه
                  </button>
                </form>
              </Modal>
            )}
          </>
        )}
      </main>
    </>
  );
}
