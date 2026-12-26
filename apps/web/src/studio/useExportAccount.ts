import { useCallback, useEffect, useState } from 'react';

const messages: Record<string, string> = {
  PAYMENT_GATEWAY_UNAVAILABLE:
    'ارتباط با درگاه زرین‌پال برقرار نشد. دوباره تلاش کنید.',
  AUTH_REQUIRED: 'برای ساخت ویدیو وارد حساب شوید.',
  QUOTA_EXHAUSTED: 'سهمیهٔ ساخت ویدیو تمام شده است.',
  INVALID_RESERVATION:
    'اعتبار رزرو پایان یافت. وضعیت سهمیه را بررسی و دوباره تلاش کنید.',
  INVALID_PHONE: 'شماره موبایل معتبر وارد کنید.',
  INVALID_OTP: 'کد ورود نامعتبر است یا اعتبارش تمام شده.',
  INVALID_LOGIN: 'شماره موبایل یا رمز عبور درست نیست.',
  LOGIN_RATE_LIMITED: 'تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.',
  INVALID_PROFILE: 'نام، نام خانوادگی و یک ایمیل معتبر وارد کنید.',
  PROFILE_REQUIRED: 'ابتدا اطلاعات پروفایل خود را در حساب کاربری تکمیل کنید.',
  PROFILE_UNAVAILABLE: 'این حساب امکان ویرایش پروفایل ندارد.',
  INVALID_PASSWORD:
    'رمز عبور باید حداقل ۸ نویسه، حرف کوچک و بزرگ، عدد و علامت خاص داشته باشد.',
  PASSWORD_SETUP_REQUIRED:
    'برای تنظیم رمز، پروفایل را تکمیل کنید و دوباره با کد یک‌بارمصرف وارد شوید.',
  OTP_UNAVAILABLE: 'ورود با شماره موبایل فعلاً در دسترس نیست.',
  OTP_RATE_LIMITED: 'تعداد درخواست کد زیاد است. کمی بعد دوباره تلاش کنید.',
  SMS_SEND_FAILED: 'ارسال پیامک انجام نشد. کمی بعد دوباره امتحان کنید.',
  INVALID_DEMO_CODE: 'کد ورود ارائه نامعتبر است.',
  DEMO_LOGIN_RATE_LIMITED:
    'تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.',
  DEMO_ACCOUNT_CONFLICT:
    'حساب نمایشی با یک حساب کاربری دیگر تداخل دارد. تنظیمات حساب نمایشی باید اصلاح شود.',
};

export type AccountSummary = {
  entitlement: {
    allowance: number;
    used: number;
    plan: string;
    expires_at: string | null;
  };
  sandbox: boolean;
  livePayment?: boolean;
  profileRequired?: boolean;
};

export class AccountRequestError extends Error {
  constructor(public readonly code: string) {
    super(messages[code] ?? 'ارتباط با حساب کاربری برقرار نشد.');
  }
}

export async function accountRequest<T>(
  path: string,
  body?: object,
): Promise<T> {
  const response = await fetch('/api/v1' + path, {
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  const result = response.status === 204 ? undefined : await response.json();
  if (!response.ok) {
    throw new AccountRequestError(result?.code);
  }
  return result as T;
}

export function useExportAccount() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [plan, setPlan] = useState('free');
  const [expiry, setExpiry] = useState<string | null>(null);
  const [sandbox, setSandbox] = useState(false);
  const [livePayment, setLivePayment] = useState(false);
  const [profileRequired, setProfileRequired] = useState(false);
  const [phone, setPhone] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const { entitlement, sandbox, profileRequired, livePayment } =
        await accountRequest<AccountSummary>('/account');
      setPlan(entitlement.plan);
      setExpiry(entitlement.expires_at);
      setSandbox(sandbox);
      setLivePayment(Boolean(livePayment));
      setProfileRequired(Boolean(profileRequired));
      setRemaining(Math.max(0, entitlement.allowance - entitlement.used));
    } catch {
      setRemaining(null);
      setProfileRequired(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function changeSession(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      await refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'عملیات انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  return {
    remaining,
    plan,
    expiry,
    sandbox,
    livePayment,
    profileRequired,
    phone,
    setPhone,
    demoCode,
    setDemoCode,
    busy,
    error,
    refresh,
    signInDemo: () =>
      changeSession(async () => {
        await accountRequest('/auth/demo/login', { code: demoCode });
        setDemoCode('');
      }),
    signIn: () =>
      changeSession(async () => {
        const { challengeId, developmentCode } = await accountRequest<{
          challengeId: string;
          developmentCode: string;
        }>('/auth/otp/start', { phone });
        await accountRequest('/auth/otp/verify', {
          challengeId,
          code: developmentCode,
        });
      }),
    signOut: () =>
      changeSession(async () => {
        await accountRequest('/auth/logout', {});
      }),
    async reserve() {
      const { attemptId, status, watermark } = await accountRequest<{
        attemptId: string;
        status: string;
        watermark: 'none' | 'free-placeholder';
      }>('/renders/reserve', { requestKey: crypto.randomUUID() });
      if (status !== 'reserved') throw new Error('رزرو سهمیه انجام نشد.');
      return { attemptId, watermark };
    },
    renew: (id: string) => accountRequest('/renders/' + id + '/renew', {}),
    complete: (id: string) =>
      accountRequest('/renders/' + id + '/complete', {}),
    release: (id: string) => accountRequest('/renders/' + id + '/release', {}),
  };
}
