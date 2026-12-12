import { CircleAlert, CircleCheck, Info, X, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx.js';
import { ToastContext, type ToastApi } from './ToastContext.js';

type ToastKind = 'success' | 'error' | 'info';

interface ToastData {
  id: number;
  kind: ToastKind;
  message: string;
}

const TOAST_DURATION_MS = 5000;
const MAX_VISIBLE_TOASTS = 4;

interface KindStyle {
  icon: LucideIcon;
  /** Short word shown above the message, so colour is never the only cue. */
  title: string;
  /** Border and the soft tinted glow on the left of the card. */
  card: string;
  /** Background and colour of the icon chip. */
  chip: string;
  titleText: string;
  /** The accent bar on the left edge and the countdown bar. */
  bar: string;
}

// Full class names are written out so Tailwind can find them.
const KIND_STYLES: Record<ToastKind, KindStyle> = {
  success: {
    icon: CircleCheck,
    title: 'Success',
    card: 'border-emerald-400/25 from-emerald-500/15',
    chip: 'bg-emerald-400/15 text-emerald-300',
    titleText: 'text-emerald-300',
    bar: 'bg-emerald-400',
  },
  error: {
    icon: CircleAlert,
    title: 'Error',
    card: 'border-rose-400/30 from-rose-500/15',
    chip: 'bg-rose-400/15 text-rose-300',
    titleText: 'text-rose-300',
    bar: 'bg-rose-400',
  },
  info: {
    icon: Info,
    title: 'Info',
    card: 'border-sky-400/25 from-sky-500/15',
    chip: 'bg-sky-400/15 text-sky-300',
    titleText: 'text-sky-300',
    bar: 'bg-sky-400',
  },
};

function ToastCard({ toast, onDismiss }: { toast: ToastData; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(TOAST_DURATION_MS);
  const style = KIND_STYLES[toast.kind];
  const Icon = style.icon;
  const dismiss = useCallback(() => onDismiss(toast.id), [onDismiss, toast.id]);

  // Count down while not paused. Pausing (hover or focus) keeps the time that is left.
  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(dismiss, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, dismiss]);

  return (
    <div
      role={toast.kind === 'error' ? 'alert' : 'status'}
      data-kind={toast.kind}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cx(
        'pointer-events-auto relative flex w-full animate-toast-in items-start gap-3 overflow-hidden rounded-2xl border',
        'bg-ink-800/95 bg-linear-to-r via-transparent to-transparent py-3.5 pl-5 pr-2.5',
        'shadow-2xl shadow-black/50 backdrop-blur-xl',
        style.card,
      )}
    >
      <span aria-hidden className={cx('absolute inset-y-0 left-0 w-1', style.bar)} />
      <span aria-hidden className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-xl', style.chip)}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className={cx('text-[11px] font-semibold uppercase tracking-wider', style.titleText)}>{style.title}</p>
        <p className="mt-0.5 text-sm leading-snug text-slate-100">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification"
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white active:scale-90"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
      <span
        aria-hidden
        className={cx('absolute inset-x-0 bottom-0 h-0.5 origin-left opacity-70', style.bar)}
        style={{
          animation: `toast-progress ${TOAST_DURATION_MS}ms linear forwards`,
          animationPlayState: paused ? 'paused' : 'running',
        }}
      />
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = ++nextId.current;
    setToasts((current) => {
      // Identical messages are not stacked (for example several requests failing at once).
      if (current.some((toast) => toast.kind === kind && toast.message === message)) return current;
      return [...current.slice(-(MAX_VISIBLE_TOASTS - 1)), { id, kind, message }];
    });
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message: string) => push('success', message),
      error: (message: string) => push('error', message),
      info: (message: string) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-96"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
