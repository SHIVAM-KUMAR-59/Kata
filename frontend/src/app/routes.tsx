import type { RouteObject } from 'react-router-dom';
import { RouteError } from '../components/feedback/RouteError.js';
import { AppShell } from '../components/layout/app-shell.js';
import { PublicOnly, RequireAdmin, RequireAuth } from '../features/auth/Guards.js';
import { HomePage } from '../pages/home-page.js';
import { LoginPage } from '../pages/login-page.js';
import { NotFoundPage } from '../pages/not-found-page.js';
import { RegisterPage } from '../pages/register-page.js';
import { BookingsPage } from '../pages/bookings-page.js';
import { AdminEventsPage } from '../pages/admin-events-page.js';

/** Kept separate from the router so tests can mount the same routes in a memory router. */
export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { element: <RequireAuth />, children: [{ path: '/', element: <HomePage /> }] },
      {
        element: <PublicOnly />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/bookings', element: <BookingsPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/bookings', element: <BookingsPage /> },
          {
            element: <RequireAdmin />,
            children: [{ path: '/admin/events', element: <AdminEventsPage /> }],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
