import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes } from 'react';
import { cx } from '../../lib/cx.js';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  label: string;
  /** Validation message. Takes priority over `hint`. */
  error?: string | undefined;
  hint?: string | undefined;
}

export function TextField({ label, error, hint, type = 'text', ...rest }: TextFieldProps) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-300">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className={cx(
            'h-11 w-full rounded-xl border bg-white/5 px-3.5 text-sm text-slate-100 transition',
            'placeholder:text-slate-500 hover:border-white/20 focus:bg-white/[0.07] focus:outline-none focus:ring-4',
            'disabled:cursor-not-allowed disabled:opacity-60',
            isPassword && 'pr-11',
            error
              ? 'border-rose-400/60 focus:border-rose-400 focus:ring-rose-500/15'
              : 'border-white/10 focus:border-violet-400/70 focus:ring-violet-500/15',
          )}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
            className="absolute inset-y-0 right-1.5 my-auto grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white active:scale-90"
          >
            {revealed ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>
      {error ? (
        <p id={messageId} className="mt-1.5 text-xs text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1.5 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
