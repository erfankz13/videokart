import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Film,
  LogOut,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { Header, Mark } from './Shell';
import AccountProfile from './AccountProfile';
import {
  paidPlanNames,
  paymentStatusLabels,
  type SandboxPayment,
} from './studio/SandboxCheckout';
import {
  accountRequest,
  AccountRequestError,
  type AccountSummary,
} from './studio/useExportAccount';

type AuthMethods = {
  otp: boolean;
  demo: boolean;
  password?: boolean;
  testRegistration?: boolean;
};
type Challenge = { challengeId: string; developmentCode?: string };
type AccountState =
  | { kind: 'loading' | 'error' }
  | { kind: 'guest'; methods: AuthMethods }
  | { kind: 'signed-in'; summary: AccountSummary };

const formatNumber = new Intl.NumberFormat('fa-IR').format;
const formatDate = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeZone: 'Asia/Tehran',
}).format;
const planNames: Record<string, string> = { free: 'رایگان', ...paidPlanNames };

function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) =>
    String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10),
  );
}

function Orders() {
  const [orders, setOrders] = useState<SandboxPayment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setOrders(await accountRequest<SandboxPayment[]>('/account/payments'));
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="account-panel" aria-labelledby="orders-heading">
      <h2 id="orders-heading">سابقهٔ سفارش و پرداخت</h2>
      <p>تا ۲۰ سفارش اخیر. سفارش‌های آزمایشی با برچسب جداگانه مشخص شده‌اند.</p>
      {failed ? (
        <div role="alert">
          تاریخچه دریافت نشد.{' '}
          <button type="button" onClick={() => void load()}>
            تلاش دوباره
          </button>
        </div>
      ) : orders === null ? (
        <p role="status">در حال دریافت سفارش‌ها…</p>
      ) : orders.length === 0 ? (
        <p>هنوز سفارشی ثبت نشده است.</p>
      ) : (
        <div className="account-table-scroll">
          <table aria-labelledby="orders-heading">
            <thead>
              <tr>
                <th scope="col">پلن</th>
                <th scope="col">تاریخ ثبت</th>
                <th scope="col">مبلغ</th>
                <th scope="col">وضعیت</th>
                <th scope="col">شماره پیگیری</th>
                <th scope="col">دورهٔ اشتراک</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    {order.amount === 10000
                      ? 'Basic (تست)'
                      : paidPlanNames[order.plan]}{' '}
                    · {order.live ? 'واقعی' : 'آزمایشی'}
                  </td>
                  <td>{formatDate(new Date(order.created_at))}</td>
                  <td>{formatNumber(order.amount)} تومان</td>
                  <td>{paymentStatusLabels[order.status] ?? 'نامشخص'}</td>
                  <td dir="ltr">{order.ref_id ?? '—'}</td>
                  <td>
                    {order.starts_at && order.ends_at
                      ? `${formatDate(new Date(order.starts_at))} تا ${formatDate(new Date(order.ends_at))}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SignIn({
  methods,
  onSignIn,
}: {
  methods: AuthMethods;
  onSignIn: () => Promise<void>;
}) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [register, setRegister] = useState(false);
  const [details, setDetails] = useState({
    firstName: '',
    lastName: '',
    email: '',
  });
  const [verified, setVerified] = useState(false);
  const [challenge, setChallenge] = useState<Challenge>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [method, setMethod] = useState<'otp' | 'password'>(
    methods.otp ? 'otp' : 'password',
  );

  async function submit(
    event: FormEvent<HTMLFormElement>,
    method: 'otp' | 'password' = 'otp',
  ) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (method === 'password') {
        const fields = new FormData(event.currentTarget);
        await accountRequest('/auth/password/login', {
          phone: normalizeDigits(String(fields.get('phone') ?? '')),
          password: fields.get('password'),
        });
      } else if (challenge || verified) {
        if (!verified && challenge) {
          await accountRequest('/auth/otp/verify', {
            challengeId: challenge.challengeId,
            code: normalizeDigits(code.trim()),
          });
          setVerified(true);
        }
        if (register) {
          const { profile } = await accountRequest<{
            profile: {
              firstName: string | null;
              lastName: string | null;
              email: string | null;
            } | null;
          }>('/account/profile');
          if (
            profile &&
            !(profile.firstName && profile.lastName && profile.email)
          )
            await accountRequest('/account/profile', details);
        }
      } else {
        setChallenge(
          await accountRequest<Challenge>('/auth/otp/start', {
            phone: normalizeDigits(phone.trim()),
          }),
        );
        return;
      }
      await onSignIn();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'ورود انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-brand-panel">
        <div className="auth-brand" dir="ltr">
          <Mark /> VideoKart
        </div>
        <div className="auth-showcase">
          <img src="/aurora/headphones.webp" alt="هدفون بی‌سیم" />
          <div>
            <Film size={19} /> <span>استودیوی ویدیوکارت</span>
          </div>
        </div>
        <h2>ایده‌هات رو به ویدیو تبدیل کن.</h2>
        <p>ویدیوهای محصولت رو بساز و اشتراک و سفارش‌هات رو مدیریت کن.</p>
      </aside>
      <section className="account-panel account-sign-in">
        <div className="auth-heading">
          <span className="account-icon">
            <UserRound size={25} />
          </span>
          <h2>{register ? 'ساخت حساب کاربری' : 'به ویدیوکارت خوش اومدی'}</h2>
          <p>
            {register
              ? 'مشخصات خود را وارد و شماره موبایل را تأیید کنید.'
              : 'برای ادامه وارد حساب کاربری خود شوید.'}
          </p>
        </div>
        <div className="auth-switch" aria-label="ورود یا ثبت‌نام">
          <button
            type="button"
            disabled={busy || verified}
            aria-pressed={!register}
            onClick={() => {
              setRegister(false);
              setMethod(methods.otp ? 'otp' : 'password');
              setChallenge(undefined);
              setCode('');
              setError('');
            }}
          >
            ورود
          </button>
          <button
            type="button"
            disabled={busy || verified}
            aria-pressed={register}
            onClick={() => {
              setRegister(true);
              setMethod('otp');
              setChallenge(undefined);
              setCode('');
              setError('');
            }}
          >
            ثبت‌نام
          </button>
        </div>
        {!register && methods.otp && methods.password && (
          <div className="auth-methods" aria-label="روش ورود">
            <button
              type="button"
              aria-pressed={method === 'otp'}
              onClick={() => {
                setMethod('otp');
                setError('');
              }}
            >
              کد پیامکی
            </button>
            <button
              type="button"
              aria-pressed={method === 'password'}
              onClick={() => {
                setMethod('password');
                setError('');
              }}
            >
              رمز عبور
            </button>
          </div>
        )}
        {(methods.otp || register) && method === 'otp' && (
          <form onSubmit={(event) => void submit(event)}>
            {register && (!challenge || verified) && (
              <>
                {' '}
                {(
                  [
                    ['firstName', 'نام', 'given-name'],
                    ['lastName', 'نام خانوادگی', 'family-name'],
                    ['email', 'ایمیل', 'email'],
                  ] as const
                ).map(([field, label, autocomplete]) => (
                  <label key={field}>
                    {label}
                    <input
                      type={field === 'email' ? 'email' : 'text'}
                      autoComplete={autocomplete}
                      value={details[field]}
                      maxLength={field === 'email' ? 254 : 80}
                      onChange={(e) =>
                        setDetails({ ...details, [field]: e.target.value })
                      }
                      required
                    />
                  </label>
                ))}{' '}
              </>
            )}{' '}
            {verified ? (
              <button type="submit" className="primary" disabled={busy}>
                ادامه و ذخیره اطلاعات
              </button>
            ) : challenge ? (
              <>
                <label htmlFor="account-code">کد ورود</label>
                <input
                  id="account-code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  dir="ltr"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
                {challenge.developmentCode && (
                  <p>کد آزمایشی {challenge.developmentCode}</p>
                )}
                {!challenge.developmentCode && (
                  <>
                    <p>
                      کد ورود به شماره موبایل شما ارسال شد و تا ۵ دقیقه اعتبار
                      دارد.
                    </p>
                    <p>
                      پیامک را دریافت نکردید؟ پوشه هرزنامه (Spam) یا پیام‌های
                      مسدودشده گوشی را بررسی کنید.
                    </p>
                  </>
                )}
                <button type="submit" className="primary" disabled={busy}>
                  تأیید و ورود
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setChallenge(undefined);
                    setCode('');
                    setError('');
                  }}
                >
                  تغییر شماره یا دریافت دوبارهٔ کد
                </button>
              </>
            ) : (
              <>
                <label htmlFor="account-phone">شماره موبایل</label>
                <input
                  id="account-phone"
                  type="tel"
                  autoComplete="tel"
                  dir="ltr"
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  maxLength={25}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />
                <button
                  type="submit"
                  className="primary"
                  disabled={busy || !methods.otp}
                >
                  {register ? 'دریافت کد تأیید ثبت‌نام' : 'دریافت کد ورود'}
                </button>
              </>
            )}
          </form>
        )}
        {!register && methods.password && method === 'password' && (
          <form onSubmit={(event) => void submit(event, 'password')}>
            <label htmlFor="password-phone">شماره موبایل</label>
            <input
              id="password-phone"
              name="phone"
              type="tel"
              autoComplete="username"
              dir="ltr"
              placeholder="09xxxxxxxxx"
              maxLength={25}
              required
            />
            <label htmlFor="current-password">رمز عبور</label>
            <div className="password-field">
              <input
                id="current-password"
                name="password"
                type={visiblePassword ? 'text' : 'password'}
                autoComplete="current-password"
                dir="ltr"
                maxLength={128}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={visiblePassword ? 'پنهان کردن رمز' : 'نمایش رمز'}
                onClick={() => setVisiblePassword(!visiblePassword)}
              >
                {visiblePassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            <button type="submit" className="primary" disabled={busy}>
              ورود با رمز عبور <ArrowLeft size={17} />
            </button>
            {methods.otp && (
              <button
                type="button"
                className="studio-secondary"
                disabled={busy}
                onClick={() => {
                  setMethod('otp');
                  setChallenge(undefined);
                  setCode('');
                  setError('');
                }}
              >
                فراموشی رمز عبور؟ بازیابی با کد پیامکی
              </button>
            )}
          </form>
        )}
        {!methods.otp && (
          <p className="auth-status">
            <ShieldCheck size={16} /> ورود پیامکی فعلاً در دسترس نیست.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}

export default function Account() {
  const [account, setAccount] = useState<AccountState>({ kind: 'loading' });
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const load = useCallback(async () => {
    try {
      const summary = await accountRequest<AccountSummary>('/account');
      setAccount({ kind: 'signed-in', summary });
    } catch (error) {
      if (
        error instanceof AccountRequestError &&
        error.code === 'AUTH_REQUIRED'
      ) {
        try {
          const methods = await accountRequest<AuthMethods>('/auth/methods');
          setAccount({ kind: 'guest', methods });
          return;
        } catch {
          // An unavailable login endpoint can be retried with the account.
        }
      }
      setAccount({ kind: 'error' });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      await accountRequest('/auth/logout', {});
      setAccount({ kind: 'loading' });
      await load();
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  const entitlement =
    account.kind === 'signed-in' ? account.summary.entitlement : null;
  const remaining = entitlement
    ? Math.max(0, entitlement.allowance - entitlement.used)
    : 0;

  return (
    <>
      <Header />
      <main className="wrap account-page">
        <div className="account-heading">
          <h1>حساب کاربری</h1>
          {entitlement && (
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void signOut()}
            >
              <LogOut size={17} /> خروج از حساب
            </button>
          )}
        </div>
        {new URLSearchParams(location.search).has('payment') && (
          <p role="status">
            از درگاه پرداخت برگشتید. نتیجه تأیید پرداخت و شماره پیگیری را در
            سوابق سفارش مشاهده کنید.
          </p>
        )}
        {account.kind === 'loading' && <p role="status">در حال بررسی حساب…</p>}
        {account.kind === 'error' && (
          <div role="alert">
            ارتباط با حساب برقرار نشد.{' '}
            <button type="button" onClick={() => void load()}>
              تلاش دوباره
            </button>
          </div>
        )}
        {account.kind === 'guest' && (
          <SignIn methods={account.methods} onSignIn={load} />
        )}
        {entitlement && (
          <>
            {signOutError && (
              <p role="alert">خروج انجام نشد. دوباره تلاش کنید.</p>
            )}
            <AccountProfile>
              <section className="account-panel" aria-labelledby="plan-heading">
                <h2 id="plan-heading">اشتراک و سهمیه</h2>
                <dl className="account-metrics">
                  <div>
                    <dt>پلن فعال</dt>
                    <dd>{planNames[entitlement.plan] ?? entitlement.plan}</dd>
                  </div>
                  <div>
                    <dt>اعتبار باقی‌مانده</dt>
                    <dd>
                      {formatNumber(remaining)} از{' '}
                      {formatNumber(entitlement.allowance)} ویدیو
                    </dd>
                  </div>
                  <div>
                    <dt>پایان اعتبار</dt>
                    <dd>
                      {entitlement.expires_at
                        ? formatDate(new Date(entitlement.expires_at))
                        : 'بدون تاریخ پایان'}
                    </dd>
                  </div>
                </dl>
                <a href="/pricing" className="subtle-link">
                  مشاهدهٔ تعرفه‌ها
                </a>
              </section>
              <Orders />
            </AccountProfile>
          </>
        )}
      </main>
    </>
  );
}
