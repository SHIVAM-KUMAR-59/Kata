import { Minus, Plus } from 'lucide-react';
import type { KeyboardEvent } from 'react';

interface TicketStepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

const stepButton =
  'grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-white transition ' +
  'hover:border-white/30 hover:bg-white/10 active:scale-90 ' +
  'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/15 disabled:hover:bg-white/5 disabled:active:scale-100';

export function TicketStepper({ value, min, max, onChange, disabled = false }: TicketStepperProps) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const targets: Record<string, number> = {
      ArrowUp: value + 1,
      ArrowRight: value + 1,
      ArrowDown: value - 1,
      ArrowLeft: value - 1,
      Home: min,
      End: max,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Decrease tickets"
        disabled={disabled || value <= min}
        onClick={() => set(value - 1)}
        className={stepButton}
      >
        <Minus className="h-4 w-4" aria-hidden />
      </button>

      <div
        role="spinbutton"
        aria-label="Number of tickets"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : 0}
        data-autofocus
        onKeyDown={handleKeyDown}
        className="grid h-10 min-w-12 select-none place-items-center rounded-xl px-2 text-lg font-semibold tabular-nums"
      >
        {value}
      </div>

      <button
        type="button"
        aria-label="Increase tickets"
        disabled={disabled || value >= max}
        onClick={() => set(value + 1)}
        className={stepButton}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
