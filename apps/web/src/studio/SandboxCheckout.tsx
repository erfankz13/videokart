import { useCallback, useEffect, useRef, useState } from 'react';
import { accountRequest } from './useExportAccount';

const plans = ['basic', 'pro'] as const;
export const paidPlanNames = { basic: 'Basic', pro: 'Pro' };
export const paymentStatusLabels: Record<string, string> = {
  pending: 'در انتظار',
  paid: 'موفق',
  failed: 'ناموفق',
  cancelled: 'لغوشده',
};
export type SandboxPayment = {
  id: string;
  plan: keyof typeof paidPlanNames;
  amount: number;
  status: string;
  starts_at: string | null;
  created_at: string;
  ends_at: string | null;
  live?: boolean;
  ref_id?: string | null;
};

export function SandboxCheckout({
  initialPlan,
  live = false,
}: {
  live?: boolean;
  initialPlan?: keyof typeof paidPlanNames | 'test';
}) {
  const [history, setHistory] = useState<SandboxPayment[]>([]);
  const [order, setOrder] = useState<{
    id: string;
    amount: number;
    paymentUrl: string;
  }>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const initialStarted = useRef(false);
  const refresh = useCallback(async () => {
    setHistory(await accountRequest<SandboxPayment[]>('/account/payments'));
  }, []);
  useEffect(() => {
    void refresh().catch(() => setMessage('تاریخچه دریافت نشد.'));
  }, [refresh]);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'عملیات انجام نشد.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!initialPlan || initialStarted.current) return;
    initialStarted.current = true;
    lock.current = true;
    setBusy(true);
    void accountRequest<{ id: string; amount: number; paymentUrl: string }>(
      '/account/checkout',
      {
        plan: initialPlan,
      },
    )
      .then(setOrder)
      .catch((error: unknown) =>
        setMessage(
          error instanceof Error ? error.message : 'عملیات انجام نشد.',
        ),
      )
      .finally(() => {
        lock.current = false;
        setBusy(false);
      });
  }, [initialPlan]);

  return (
    <div>
      <p>
        {live
          ? 'مبلغ سفارش پس از تأیید شما در درگاه پرداخت دریافت می‌شود.'
          : 'محیط آزمایشی است و مبلغی دریافت نمی‌شود.'}{' '}
        <a
          className="landing-pricing-link"
          href="/refund"
          target="_blank"
          rel="noopener"
        >
          بازگشت وجه
        </a>
      </p>
      {order ? (
        <>
          <p>مبلغ سفارش: {order.amount.toLocaleString('fa-IR')} تومان</p>
          <a className="primary" href={order.paymentUrl}>
            ورود به درگاه زرین‌پال
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={() => setOrder(undefined)}
          >
            بازگشت به انتخاب پلن
          </button>{' '}
        </>
      ) : (
        plans.map((plan) => (
          <button
            type="button"
            key={plan}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setOrder(
                  await accountRequest<{
                    id: string;
                    amount: number;
                    paymentUrl: string;
                  }>('/account/checkout', { plan }),
                );
              })
            }
          >
            {paidPlanNames[plan]} ·{' '}
            {plan === 'basic'
              ? '۱۹۹٬۰۰۰ تومان / ۳۰ ویدیو'
              : '۴۹۹٬۰۰۰ تومان / ۱۰۰ ویدیو'}
          </button>
        ))
      )}
      {message && <p role="status">{message}</p>}
      <h3>تاریخچهٔ پرداخت</h3>
      {history.length === 0 ? (
        <p>هنوز پرداختی ثبت نشده است.</p>
      ) : (
        <ul>
          {history.map((item) => (
            <li key={item.id}>
              {item.amount === 10000 ? 'Basic (تست)' : paidPlanNames[item.plan]}{' '}
              · {item.amount.toLocaleString('fa-IR')} تومان ·{' '}
              {item.live ? 'واقعی' : 'آزمایشی'} ·{' '}
              {paymentStatusLabels[item.status]}
              {item.starts_at &&
                ` · شروع ${new Date(item.starts_at).toLocaleDateString('fa-IR')}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
