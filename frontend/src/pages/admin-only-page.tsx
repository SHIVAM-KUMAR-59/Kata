import { Lock } from 'lucide-react';
import { ButtonLink } from '../components/ui/Button-link';
import { useDocumentTitle } from '../hooks/use-document-title.js';

/** Shown to signed-in users who are not admins. (The API enforces this too, with a 403.) */
export function AdminOnlyPage() {
  useDocumentTitle('Admins only');
  return (
    <section className="flex flex-1 animate-fade-up flex-col items-center justify-center px-6 py-24 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/5 text-neutral-300">
        <Lock className="h-6 w-6" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">Admins only</h1>
      <p className="mt-2 max-w-sm text-sm text-neutral-400">You need an admin account to manage events.</p>
      <ButtonLink to="/" className="mt-8">
        Back to events
      </ButtonLink>
    </section>
  );
}
