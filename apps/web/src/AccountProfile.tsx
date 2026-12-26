import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { passwordRequirements } from '@videokart/contracts';
import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
} from 'lucide-react';
import { accountRequest } from './studio/useExportAccount';

type Profile = {
  phone: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  hasPassword: boolean;
  canSetPassword: boolean;
};

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'عملیات انجام نشد.';
}

export default function AccountProfile({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const requirements = passwordRequirements(password);
  const score = Object.values(requirements).filter(Boolean).length;
  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const { profile } = await accountRequest<{ profile: Profile | null }>(
        '/account/profile',
      );
      setProfile(profile);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loadError)
    return (
      <p role="alert">
        پروفایل دریافت نشد.{' '}
        <button type="button" onClick={() => void load()}>
          تلاش دوباره
        </button>
      </p>
    );
  if (loading) return <p role="status">در حال دریافت اطلاعات حساب…</p>;
  if (!profile) return <>{children}</>;

  async function submit(
    event: FormEvent<HTMLFormElement>,
    changePassword = false,
  ) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (changePassword) {
        const password = data.get('password');
        if (
          typeof password !== 'string' ||
          !Object.values(passwordRequirements(password)).every(Boolean)
        ) {
          setError('همهٔ شرایط رمز عبور را تکمیل کنید.');
          return;
        }
        if (password !== data.get('passwordConfirmation')) {
          setError('رمز عبور و تکرار آن یکسان نیستند.');
          return;
        }
        await accountRequest('/account/password', { password });
        form.reset();
        setPassword('');
        setVisible(false);
        setProfile((current) => current && { ...current, hasPassword: true });
        setNotice('رمز عبور ذخیره شد.');
      } else {
        const { profile: updated } = await accountRequest<{
          profile: Omit<Profile, 'canSetPassword'>;
        }>('/account/profile', {
          firstName: data.get('firstName'),
          lastName: data.get('lastName'),
          email: data.get('email'),
        });
        setProfile((current) => current && { ...current, ...updated });
        setNotice('اطلاعات پروفایل ذخیره شد.');
      }
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const complete = Boolean(
    profile.firstName && profile.lastName && profile.email,
  );
  return (
    <>
      <section
        className="account-panel account-profile"
        aria-labelledby="account-profile-heading"
      >
        <h2 id="account-profile-heading" className="account-section-title">
          <UserRound size={20} />
          {complete ? 'اطلاعات حساب' : 'تکمیل پروفایل'}
        </h2>
        <form className="profile-form" onSubmit={(event) => void submit(event)}>
          <div className="profile-field">
            <label htmlFor="profile-phone">شماره موبایل</label>
            <input
              id="profile-phone"
              dir="ltr"
              value={profile.phone}
              readOnly
            />
          </div>
          <div className="profile-field">
            <label htmlFor="profile-email">ایمیل</label>
            <input
              id="profile-email"
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              defaultValue={profile.email ?? ''}
              maxLength={254}
              required
            />
          </div>
          <div className="profile-field">
            <label htmlFor="profile-first-name">نام</label>
            <input
              id="profile-first-name"
              name="firstName"
              autoComplete="given-name"
              defaultValue={profile.firstName ?? ''}
              maxLength={80}
              required
            />
          </div>
          <div className="profile-field">
            <label htmlFor="profile-last-name">نام خانوادگی</label>
            <input
              id="profile-last-name"
              name="lastName"
              autoComplete="family-name"
              defaultValue={profile.lastName ?? ''}
              maxLength={80}
              required
            />
          </div>
          <button type="submit" className="primary" disabled={busy}>
            ذخیرهٔ اطلاعات
          </button>
        </form>
        {complete && (
          <details>
            <summary className="account-section-title">
              <LockKeyhole size={18} />
              {profile.hasPassword ? 'تغییر رمز عبور' : 'ساخت رمز عبور'}
            </summary>
            {profile.canSetPassword ? (
              <form onSubmit={(event) => void submit(event, true)}>
                <label htmlFor="profile-password">رمز عبور جدید</label>
                <div className="password-field">
                  <input
                    id="profile-password"
                    name="password"
                    type={visible ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-describedby="password-rules"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={visible ? 'پنهان کردن رمز' : 'نمایش رمز'}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                <div
                  id="password-rules"
                  className="password-rules"
                  data-score={score}
                >
                  <div className="strength-heading">
                    <span>قدرت رمز عبور</span>
                    <strong aria-live="polite">
                      {score === 5 ? 'قوی' : score >= 3 ? 'متوسط' : 'ضعیف'}
                    </strong>
                  </div>
                  <div className="strength-track" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, i) => (
                      <span key={i} className={i < score ? 'filled' : ''} />
                    ))}
                  </div>
                  <ul>
                    {(
                      [
                        ['length', 'حداقل ۸ نویسه'],
                        ['lowercase', 'حرف کوچک (a-z)'],
                        ['uppercase', 'حرف بزرگ (A-Z)'],
                        ['number', 'عدد (0-9)'],
                        ['special', 'علامت خاص (!@#)'],
                      ] as const
                    ).map(([key, label]) => (
                      <li
                        key={key}
                        className={requirements[key] ? 'met' : ''}
                        aria-label={`${label}، ${requirements[key] ? 'تکمیل شده' : 'تکمیل نشده'}`}
                      >
                        {requirements[key] ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <Circle size={16} />
                        )}
                        {label}
                      </li>
                    ))}
                  </ul>
                </div>
                <label htmlFor="profile-password-confirmation">
                  تکرار رمز عبور
                </label>
                <input
                  id="profile-password-confirmation"
                  name="passwordConfirmation"
                  type="password"
                  autoComplete="new-password"
                  dir="ltr"
                  maxLength={128}
                  required
                />
                <button
                  type="submit"
                  className="primary"
                  disabled={busy || score !== 5}
                >
                  ذخیرهٔ رمز عبور
                </button>
              </form>
            ) : (
              <p>
                برای تنظیم رمز، از حساب خارج شوید و دوباره با کد یک‌بارمصرف وارد
                شوید.
              </p>
            )}
          </details>
        )}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </section>
      {complete && children}
    </>
  );
}
