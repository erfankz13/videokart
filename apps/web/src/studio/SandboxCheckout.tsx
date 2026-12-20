import { useCallback, useEffect, useRef, useState } from 'react';
import { accountRequest } from './useExportAccount';

const plans = ['basic', 'pro'] as const;
const names = { basic: 'Basic', pro: 'Pro' };
const labels: Record<string, string> = {
  pending: 'در انتظار',
  paid: 'موفق',
  failed: 'ناموفق',
  cancelled: 'لغوشده',
};
type Payment = {
  id: string;
  plan: keyof typeof names;
  amount: number;
  status: string;
  starts_at: string | null;
};

export function SandboxCheckout({
  onChange,
  initialPlan,
}: {
  onChange: () => Promise<void>;
  initialPlan?: keyof typeof names;
}) {
  const [history, setHistory] = useState<Payment[]>([]);
  const [order, setOrder] = useState<{ id: string; amount: number }>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const initialStarted = useRef(false);
  const refresh = useCallback(async () => {
    setHistory(await accountRequest<Payment[]>('/account/payments'));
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
    void accountRequest<{ id: string; amount: number }>(
      '/account/checkout',
      { plan: initialPlan },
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
      <p>محیط آزمایشی است و مبلغی دریافت نمی‌شود.</p>
      {order ? (
        <>
          <p>مبلغ آزمایشی: {order.amount.toLocaleString('fa-IR')} تومان</p>
          {(['paid', 'failed', 'cancelled'] as const).map((outcome) => (
            <button
              type="button"
              key={outcome}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const result = await accountRequest<{ status: string }>(
                    '/account/checkout/' + order.id + '/resolve',
                    { outcome },
                  );
                  setOrder(undefined);
                  setMessage(labels[result.status] ?? '');
                  await onChange();
                })
              }
            >
              {labels[outcome]}
            </button>
          ))}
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
                  await accountRequest<{ id: string; amount: number }>(
                    '/account/checkout',
                    { plan },
                  ),
                );
              })
            }
          >
            {names[plan]} ·{' '}
            {plan === 'basic'
              ? '۱۹۹٬۰۰۰ تومان / ۳۰ ویدیو'
              : '۴۹۹٬۰۰۰ تومان / ۱۰۰ ویدیو'}
          </button>
        ))
      )}
      {message && <p role="status">{message}</p>}
      <h3>تاریخچهٔ پرداخت آزمایشی</h3>
      {history.length === 0 ? (
        <p>هنوز پرداختی ثبت نشده است.</p>
      ) : (
        <ul>
          {history.map((item) => (
            <li key={item.id}>
              {names[item.plan]} · {item.amount.toLocaleString('fa-IR')} تومان ·{' '}
              {labels[item.status]}
              {item.starts_at &&
                ` · شروع ${new Date(item.starts_at).toLocaleDateString('fa-IR')}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
