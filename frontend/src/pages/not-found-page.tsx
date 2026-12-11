import { ButtonLink } from '../components/ui/Button-link';

export function NotFoundPage() {
  return (
    <section className="flex flex-1 animate-fade-up flex-col items-center justify-center px-6 py-24 text-center">
      <p className="bg-linear-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-7xl font-bold text-transparent">404</p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        The page you are looking for does not exist or has moved.
      </p>
      <ButtonLink to="/" className="mt-8">
        Back to home
      </ButtonLink>
    </section>
  );
}
