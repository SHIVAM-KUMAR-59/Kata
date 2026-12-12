import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler } from '../../api/client.js';
import type { LoginResponse, RegisterInput, Session } from '../../api/types.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { clearSession, loadSession, saveSession } from '../../lib/session-storage.js';
import { AuthContext, type AuthContextValue } from './auth-context.js';
import { useQueryClient } from '@tanstack/react-query';

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(() => loadSession());

  // If the API rejects our token, drop the session. The route guards then redirect to login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      queryClient.clear();
      setSession(null);
      toast.error('Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [toast, queryClient]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.post<LoginResponse>('/auth/login', { email, password });
    saveSession(result);
    setSession(result);
    return result.user;
  }, []);

  const register = useCallback(
    async (input: RegisterInput) => {
      await api.post('/auth/register', input);
      return signIn(input.email, input.password);
    },
    [signIn],
  );

  const signOut = useCallback(() => {
    clearSession();
    queryClient.clear();
    setSession(null);
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user: session?.user ?? null, signIn, register, signOut }),
    [session, signIn, register, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
