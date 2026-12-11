import { useAuth } from '../features/auth/auth-context.js';
import { firstName } from '../lib/format.js';

export function HomePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="animate-fade-up rounded-3xl border border-white/10 bg-white/[0.04] p-8 backdrop-blur-xl sm:p-12">
        <p className="text-sm font-medium text-neutral-400">Dashboard</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{`Welcome, ${firstName(user.name)}`}</h1>
        <p className="mt-3 max-w-xl text-slate-400">
          You are signed in as {user.email}. Upcoming events will appear here in the next step.
        </p>
      </div>
    </section>
  );
}
