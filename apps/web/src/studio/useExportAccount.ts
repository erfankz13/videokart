import { useCallback, useEffect, useState } from 'react';

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'برای ساخت ویدیو وارد حساب شوید.',
  QUOTA_EXHAUSTED: 'سهمیهٔ ساخت ویدیو تمام شده است.',
  INVALID_PHONE: 'شماره موبایل معتبر وارد کنید.',
  OTP_UNAVAILABLE: 'ورود آزمایشی در این محیط فعال نیست.',
};

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api/v1' + path, {
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  const result = response.status === 204 ? undefined : await response.json();
  if (!response.ok) {
    throw new Error(
      messages[result?.code as string] ?? 'ارتباط با حساب کاربری برقرار نشد.',
    );
  }
  return result as T;
}

export function useExportAccount() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const { entitlement } = await request<{
        entitlement: { allowance: number; used: number };
      }>('/account');
      setRemaining(Math.max(0, entitlement.allowance - entitlement.used));
    } catch {
      setRemaining(null);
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
    phone,
    setPhone,
    busy,
    error,
    refresh,
    signIn: () =>
      changeSession(async () => {
        const { challengeId, developmentCode } = await request<{
          challengeId: string;
          developmentCode: string;
        }>('/auth/otp/start', { phone });
        await request('/auth/otp/verify', {
          challengeId,
          code: developmentCode,
        });
      }),
    signOut: () =>
      changeSession(async () => {
        await request('/auth/logout', {});
      }),
    async reserve() {
      const { attemptId, status } = await request<{
        attemptId: string;
        status: string;
      }>('/renders/reserve', { requestKey: crypto.randomUUID() });
      if (status !== 'reserved') throw new Error('رزرو سهمیه انجام نشد.');
      return attemptId;
    },
    complete: (id: string) => request('/renders/' + id + '/complete', {}),
    release: (id: string) => request('/renders/' + id + '/release', {}),
  };
}
