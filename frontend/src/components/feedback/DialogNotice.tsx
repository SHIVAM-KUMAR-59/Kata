import { CalendarX } from 'lucide-react';
import { Button } from '../ui/Button.js';

interface DialogNoticeProps {
  title: string;
  message: string;
  onClose: () => void;
}

/** Content for a dialog whose action is no longer possible. */
export function DialogNotice({ title, message, onClose }: DialogNoticeProps) {
  return (
    <div className="flex flex-col items-center py-2 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/5 text-neutral-300">
        <CalendarX className="h-6 w-6" aria-hidden />
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm text-neutral-400">{message}</p>
      <Button className="mt-6" variant="secondary" fullWidth onClick={onClose}>
        Close
      </Button>
    </div>
  );
}
