import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ToastProvider } from '../components/toast/ToastProvider.js';
import { AuthProvider } from '../features/auth/AuthProvider.js';
import { createQueryClient } from '../lib/query-client.js';

interface ProvidersProps {
  children: ReactNode;
  /** Tests pass their own client. The app creates one. */
  queryClient?: QueryClient | undefined;
}

/** Everything the app needs above the router. Toasts wrap auth because auth shows toasts. */
export function Providers({ children, queryClient }: ProvidersProps) {
  const [client] = useState(() => queryClient ?? createQueryClient());

  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
