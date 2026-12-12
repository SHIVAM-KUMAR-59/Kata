import type { ReactNode } from 'react';
import { LogOut, Ticket } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth/auth-context.js';
import { cx } from '../../lib/cx.js';
import { useToast } from '../toast/ToastContext.js';
import { ButtonLink } from '../ui/Button-link.js';
import { Button } from '../ui/Button.js';
import { AmbientBackground } from './AmbientBackground.js';

function NavItem({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cx(
          'rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition active:scale-95 sm:px-3',
          isActive ? 'bg-white/10 text-white' : 'text-neutral-400 hover:bg-white/5 hover:text-white',
        )
      }
    >
      {children}
    </NavLink>
  );
}

export function AppShell() {
  const { user, signOut } = useAuth();
  const toast = useToast();

  function handleSignOut() {
    signOut();
    toast.info('Signed out. See you soon.');
  }

  return (
    <div className="relative flex min-h-dvh flex-col">
      <AmbientBackground />
      <a
        href="#main"
        className="sr-only rounded-lg bg-white px-3 py-2 text-sm font-medium text-ink-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="Encore, home" className="group flex items-center gap-2.5 rounded-xl py-1 pr-2 transition active:scale-95">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-ink-950 shadow-lg shadow-white/10 transition group-hover:rotate-6 group-hover:shadow-white/25">
              <Ticket className="h-5 w-5" aria-hidden />
            </span>
            <span className="text-lg font-semibold tracking-tight max-[420px]:hidden">Encore</span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1.5 sm:gap-2">
            {user ? (
              <>
                <NavItem to="/">Events</NavItem>
                <NavItem to="/bookings">My bookings</NavItem>
                {user.role === 'ADMIN' && <NavItem to="/admin/events">Manage events</NavItem>}
                <div className="ml-1 hidden items-center gap-2 sm:flex">
                  <span
                    aria-hidden
                    className="grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-semibold text-ink-950"
                  >
                    {user.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[10rem] truncate text-sm text-slate-300 sm:inline">{user.name}</span>
                  {user.role === 'ADMIN' && (
                    <span className="rounded-full border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      Admin
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Sign out"
                  onClick={handleSignOut}
                  icon={<LogOut className="h-4 w-4" aria-hidden />}
                >
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </>
            ) : (
              <>
                <ButtonLink to="/login" variant="ghost" size="sm">
                  Sign in
                </ButtonLink>
                <ButtonLink to="/register" size="sm">
                  Get started
                </ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col">
        <Outlet />
      </main>

      <footer className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
        Encore. Find an event, grab your seat.
      </footer>
    </div>
  );
}
