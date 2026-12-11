import { createContext, useContext } from 'react';
import type { AuthUser, RegisterInput } from '../../api/types.js';

export interface AuthContextValue {
  user: AuthUser | null;
  signIn(email: string, password: string): Promise<AuthUser>;
  /** Creates the account, then signs in. */
  register(input: RegisterInput): Promise<AuthUser>;
  signOut(): void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
