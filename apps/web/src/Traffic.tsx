import { useEffect, useState } from 'react';

type Day = { day: string; counts: Record<string, number> };
const sources = {
  google: 'گوگل',
  instagram: 'اینستاگرام',
  direct: 'مستقیم یا نامشخص',
  other: 'سایر سایت‌ها',
  internal: 'داخلی',
};
const templates = [
  'Tech',
  'Industrial',
  'Minimal',
  'Luxury',
  'Neon',
  'Editorial',
];
const fa = (n: number) => n.toLocaleString('fa-IR');
const sum = (days: Day[], ...keys: string[]) =>
  days.reduce(
    (total, d) => total + keys.reduce((n, k) => n + (d.counts[k] ?? 0), 0),
    0,
  );
const visits = (days: Day[]) =>
  sum(days, ...Object.keys(sources).map((k) => 'first_' + k));
function Bars({
  title,
  values,
}: {
  title: string;
  values: Record<string, number>;
}) {
  const max = Math.max(1, ...Object.values(values));
  return (
    <div className="panel">
      <h3>{title}</h3>
      {Object.entries(values)
        .sort((a, b) => b[1] - a[1])
        .map(([label, n]) => (
          <div className="traffic-bar" key={label}>
            <bdi>{label}</bdi>
            <meter aria-label={label} min="0" max={max} value={n} />
            <strong>{fa(n)}</strong>
          </div>
        ))}
    </div>
  );
}
export default function Traffic({ token }: { token: string }) {
  const [rows, setRows] = useState<Day[]>();
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void fetch('/api/v1/admin/analytics', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token.trim() },
      redirect: 'error',
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return (await r.json()) as Day[];
      })
      .then((data) => {
        if (!abort.signal.aborted) setRows(data);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, [token, refresh]);
  return (
    <details className="panel traffic" open>
      <summary>رفتار کاربران در ۷ روز اخیر · به وقت تهران</summary>
      <button
        className="studio-secondary"
        onClick={() => {
          setError(false);
          setRefresh((n) => n + 1);
        }}
      >
        تازه‌سازی آمار
      </button>
      {error ? (
        <p role="alert">آمار در دسترس نیست. دوباره تلاش کنید.</p>
      ) : !rows ? (
        <p>در حال دریافت آمار…</p>
      ) : (
        <>
          <div className="traffic-table">
            <table>
              <thead>
                <tr>
                  {[
                    'روز',
                    'مرورگرها',
                    'بازدید استودیو',
                    'حساب جدید',
                    'شروع خروجی',
                    'خروجی موفق',
                    'درخواست درگاه*',
                    'پرداخت موفق',
                    'لغوشده',
                    'سایر پرداخت‌نشده‌ها',
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ day, counts: c }) => (
                  <tr key={day}>
                    <th>
                      {new Date(day + 'T12:00:00Z').toLocaleDateString(
                        'fa-IR',
                        {
                          timeZone: 'Asia/Tehran',
                          month: 'short',
                          day: 'numeric',
                        },
                      )}
                    </th>
                    <td>
                      {visits([{ day, counts: c }])
                        ? fa(visits([{ day, counts: c }]))
                        : '—'}
                    </td>
                    {[
                      c.view_studio,
                      c.signup,
                      (c.completed ?? 0) + (c.unfinished ?? 0),
                      c.completed,
                      (c.paid ?? 0) + (c.cancelled ?? 0) + (c.unpaid ?? 0),
                      c.paid,
                      c.cancelled,
                      c.unpaid,
                    ].map((n, i) => (
                      <td key={i}>{fa(n ?? 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            * تعداد سفارش‌هایی که از درگاه واقعی شناسه گرفته‌اند. وضعیت فعلی
            سفارش و خروجی به روز شروع آن نسبت داده می‌شود. حساب‌های آزمایشی و
            نمایشی در آمار سرور محاسبه نمی‌شوند.
          </p>
          <div className="traffic-charts">
            <Bars
              title="منبع اولین بازدید روزانه"
              values={Object.fromEntries(
                Object.entries(sources).map(([k, label]) => [
                  label,
                  sum(rows, 'first_' + k),
                ]),
              )}
            />
            <Bars
              title="تعداد بازدید صفحه‌ها"
              values={{
                خانه: sum(rows, 'view_home'),
                استودیو: sum(rows, 'view_studio'),
                تعرفه: sum(rows, 'view_pricing'),
                وبلاگ: sum(rows, 'view_blog'),
                راهنماها: sum(rows, 'view_guide'),
                حساب: sum(rows, 'view_account'),
                'درباره ما': sum(rows, 'view_about'),
                تماس: sum(rows, 'view_contact'),
                سایر: sum(rows, 'view_other'),
              }}
            />
            <Bars
              title="قالب خروجی‌های گزارش‌شده"
              values={Object.fromEntries(
                templates.map((t) => [
                  t,
                  sum(rows, 'template_' + t.toLowerCase()),
                ]),
              )}
            />
          </div>
          <p>
            بازدید و قالب از زمان فعال‌سازی به‌صورت تقریبی از مرورگر گزارش
            می‌شوند. هر مرورگر با حافظهٔ فعال روزی یک بار شمرده می‌شود. بازدید
            مجدد صفحه جداگانه حساب می‌شود. خط تیره یعنی مرورگری ثبت نشده است.
          </p>
        </>
      )}
    </details>
  );
}
