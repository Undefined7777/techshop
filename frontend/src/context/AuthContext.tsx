import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authService } from '../services/authService';
import type { AuthResponse, User } from '../types';
import { storage } from '../utils/storage';

interface AuthContextValue {
  user: User | null;
  /** true tant que la session stockée n'a pas été vérifiée */
  initializing: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(() => Boolean(storage.getAuthToken()));

  useEffect(() => {
    if (!storage.getAuthToken()) return;
    let cancelled = false;
    authService
      .me()
      .then((me) => !cancelled && setUser(me))
      .catch(() => storage.setAuthToken(null)) // jeton expiré : on repart en invité
      .finally(() => !cancelled && setInitializing(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuth = useCallback(({ token, user: authUser }: AuthResponse) => {
    storage.setAuthToken(token);
    // Le backend a fusionné le panier invité dans celui du compte.
    storage.setCartToken(null);
    setUser(authUser);
    return authUser;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => handleAuth(await authService.login(email, password)),
    [handleAuth],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) =>
      handleAuth(await authService.register(name, email, password)),
    [handleAuth],
  );

  const logout = useCallback(() => {
    storage.setAuthToken(null);
    storage.setCartToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, initializing, login, register, logout }),
    [user, initializing, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
