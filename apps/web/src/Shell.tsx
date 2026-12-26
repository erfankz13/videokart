import {
  useEffect,
  useSyncExternalStore,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ArrowUpLeft, ChevronLeft, Moon, Sun, X } from 'lucide-react';

export function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

const subscribe = () => () => undefined;
function ThemeSwitch() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [theme, setTheme] = useState<'dark' | 'light' | null>(() => {
    try {
      if (typeof window === 'undefined') return null;
      const value = localStorage.getItem('videokart.theme');
      if (value === 'dark' || value === 'light') return value;
    } catch {
      /* Session-only theme. */
    }
    return null;
  });
  const [system, setSystem] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const change = () => setSystem(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  const active = mounted ? (theme ?? (system ? 'dark' : 'light')) : 'light';
  useLayoutEffect(() => {
    if (mounted) document.documentElement.dataset.theme = active;
  }, [active, mounted]);
  function toggle() {
    const next = active === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('videokart.theme', next);
    } catch {
      /* Keep the in-memory choice. */
    }
  }
  const label =
    active === 'dark' ? 'تغییر به پوستهٔ روشن' : 'تغییر به پوستهٔ تیره';
  return (
    <button
      type="button"
      className="theme icon-button"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      {active === 'dark' ? <Sun /> : <Moon />}
    </button>
  );
}

export function Header({ studio = false }: { studio?: boolean }) {
  return (
    <header className="top">
      <div className="wrap header-inner">
        <div className="brand-group">
          <a href="/" className="brand" aria-label="خانهٔ ویدیوکارت" dir="ltr">
            <Mark />
            VideoKart
          </a>
          {studio && (
            <>
              <span className="brand-divider" />
              <span className="studio-tag">استودیو</span>
            </>
          )}
        </div>
        <div className="header-actions">
          <a href="/account" className="subtle-link">
            حساب کاربری
          </a>
          {studio ? (
            <>
              <a href="/pricing" className="subtle-link">
                تعرفه‌ها
              </a>
              <a href="/" className="subtle-link">
                صفحهٔ اصلی <ChevronLeft size={16} />
              </a>
            </>
          ) : (
            <>
              <a href="/pricing" className="subtle-link">
                تعرفه اشتراک
              </a>
              <a href="/studio" className="subtle-link">
                ورود به استودیو <ArrowUpLeft size={17} />
              </a>
            </>
          )}
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-label={title}
      className="modal"
    >
      <div className="section-title">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="بستن" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
