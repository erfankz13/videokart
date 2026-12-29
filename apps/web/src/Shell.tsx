import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { attachTheme } from './theme';
import { ArrowUpLeft, ChevronLeft, Moon, Sun, X } from 'lucide-react';

export function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

function ThemeSwitch() {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (button.current) return attachTheme(button.current);
  }, []);
  return (
    <button
      ref={button}
      type="button"
      className="theme icon-button"
      aria-label="تغییر به پوستهٔ تیره"
      title="تغییر به پوستهٔ تیره"
    >
      <Sun />
      <Moon />
    </button>
  );
}
export function Header({ studio = false }: { studio?: boolean }) {
  return (
    <header className="top">
      <div className="wrap header-inner">
        <div className="brand-group">
          <a
            href="/"
            className="brand"
            aria-label="VideoKart | خانهٔ ویدیوکارت"
            dir="ltr"
          >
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
