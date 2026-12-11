import type { ReactNode } from 'react';
import { ToastProvider } from '../components/toast/ToastProvider.js';
import { AuthProvider } from '../features/auth/AuthProvider.js';

/** Everything the app needs above the router. Toasts wrap auth because auth shows toasts. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>{children}</AuthProvider>
    </ToastProvider>
  );
}
