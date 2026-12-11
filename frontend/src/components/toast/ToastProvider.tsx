import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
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

const kindStyles: Record<ToastKind, { icon: typeof Info; accent: string }> = {
  success: { icon: CircleCheck, accent: 'border-emerald-400/25 text-emerald-300' },
  error: { icon: CircleAlert, accent: 'border-rose-400/30 text-rose-300' },
  info: { icon: Info, accent: 'border-sky-400/25 text-sky-300' },
};

function ToastCard({ toast, onDismiss }: { toast: ToastData; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(TOAST_DURATION_MS);
  const { icon: Icon, accent } = kindStyles[toast.kind];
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
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cx(
        'pointer-events-auto relative flex w-full animate-toast-in items-start gap-3 overflow-hidden rounded-2xl',
        'border bg-ink-800/90 p-3.5 pr-2.5 shadow-2xl shadow-black/40 backdrop-blur-xl',
        accent,
      )}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <p className="flex-1 text-sm leading-snug text-slate-100">{toast.message}</p>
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
        className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-current opacity-60"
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
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-96"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
