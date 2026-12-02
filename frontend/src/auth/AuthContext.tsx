import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, getToken, setToken, setUnauthorizedHandler, TOKEN_KEY } from '../api/client';
import { authApi } from '../api/endpoints';
import type { User } from '../api/types';

// Auth state for the whole app. The token sits in localStorage (contract: opaque
// bearer token). On start we ask /auth/me to turn a saved token back into a user;
// `loading` stays true until then so route guards don't redirect too early.

type AuthValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => getToken() !== null);

  // Orders and keys belong to one account. Drop them whenever the account changes,
  // so the previous user's orders never flash on screen for the next one.
  const forgetPrivateData = useCallback(() => {
    queryClient.removeQueries({ queryKey: ['orders'] });
    queryClient.removeQueries({ queryKey: ['order'] });
  }, [queryClient]);

  const signedOut = useCallback(() => {
    setUser(null);
    forgetPrivateData();
  }, [forgetPrivateData]);

  /** Turns the stored token (if any) into a user via /auth/me. */
  const restore = useCallback(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    authApi
      .me()
      .then((r) => setUser(r.user))
      .catch((e) => {
        // Only a 401 means the token is bad. On a network or 5xx error keep it,
        // so a flaky connection doesn't log the user out.
        if (e instanceof ApiError && e.status === 401) setToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(restore, [restore]);

  // Any request answered 401 → clear the user (RequireAuth then sends them to /login).
  useEffect(() => {
    setUnauthorizedHandler(signedOut);
    return () => setUnauthorizedHandler(null);
  }, [signedOut]);

  // Keep tabs in sync: localStorage changes in another tab fire a `storage` event here.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TOKEN_KEY && e.key !== null) return; // null = storage cleared
      forgetPrivateData();
      if (getToken()) restore(); // logged in (maybe as someone else) elsewhere
      else setUser(null); // logged out elsewhere
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [restore, forgetPrivateData]);

  const login = useCallback(async (email: string, password: string) => {
    const r = await authApi.login(email, password);
    forgetPrivateData();
    setToken(r.token);
    setUser(r.user);
  }, [forgetPrivateData]);

  const register = useCallback(async (email: string, password: string, displayName: string) => {
    const r = await authApi.register(email, password, displayName);
    forgetPrivateData();
    setToken(r.token);
    setUser(r.user);
  }, [forgetPrivateData]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Even if the server call fails, forget the token locally.
    }
    setToken(null);
    signedOut();
  }, [signedOut]);

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
