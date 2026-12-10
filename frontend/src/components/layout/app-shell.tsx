import { NavLink, Outlet } from 'react-router-dom';

export function AppShell() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <NavLink className="text-lg font-semibold tracking-tight text-slate-900" to="/">
            Event Ticket Booking
          </NavLink>
          <span className="text-sm text-slate-500">Platform foundation</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-12">
        <Outlet />
      </main>
    </div>
  );
}
