import { RotateCw, TriangleAlert } from 'lucide-react';
import { cx } from '../../lib/cx.js';
import { Button } from '../ui/Button.js';

interface ErrorScreenProps {
  title?: string;
  message: string;
  onRetry?: (() => void) | undefined;
  retryLabel?: string;
  /** Shows the retry button as busy while a retry is in flight. */
  retrying?: boolean | undefined;
  fullPage?: boolean;
}

/** The failure screen used whenever a page or a data load cannot complete. */
export function ErrorScreen({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  retrying = false,
  fullPage = false,
}: ErrorScreenProps) {
  return (
    <div
      role="alert"
      className={cx(
        'flex animate-fade-up flex-col items-center justify-center px-6 text-center',
        fullPage ? 'min-h-dvh' : 'py-20',
      )}
    >
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-rose-400/20 bg-rose-500/10 text-rose-300">
        <TriangleAlert className="h-6 w-6" aria-hidden />
      </div>
      <h2 className="mt-5 text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-slate-400">{message}</p>
      {onRetry && (
        <Button
          className="mt-6"
          variant="secondary"
          onClick={onRetry}
          loading={retrying}
          icon={<RotateCw className="h-4 w-4" aria-hidden />}
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
