import { cx } from '../../lib/cx.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap ' +
  'transition duration-150 ease-out active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-linear-to-r from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/25 ' +
    'hover:brightness-110 hover:shadow-violet-500/40 active:brightness-95 ' +
    'disabled:shadow-none disabled:hover:brightness-100',
  secondary:
    'border border-white/10 bg-white/5 text-slate-100 hover:border-white/20 hover:bg-white/10 active:bg-white/[0.07] ' +
    'disabled:hover:border-white/10 disabled:hover:bg-white/5',
  ghost: 'text-slate-300 hover:bg-white/10 hover:text-white active:bg-white/5 disabled:hover:bg-transparent',
  danger:
    'border border-rose-400/30 bg-rose-500/10 text-rose-200 hover:border-rose-400/50 hover:bg-rose-500/20 ' +
    'active:bg-rose-500/15 disabled:hover:bg-rose-500/10',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

interface ButtonClassOptions {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  fullWidth?: boolean | undefined;
  loading?: boolean | undefined;
  className?: string | undefined;
}

/** Shared by <Button> and <ButtonLink> so buttons and links look identical. */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  className,
}: ButtonClassOptions = {}): string {
  return cx(
    base,
    variants[variant],
    sizes[size],
    fullWidth && 'w-full',
    loading ? 'cursor-wait' : 'disabled:cursor-not-allowed',
    className,
  );
}
