import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { apiClient, profileApi } from '../api';
import { authService, authStorage, type AuthSession } from '../auth';
import { disableActivityPush } from '../notifications/service';
import type { User } from '../types/api';

type AuthContextValue = {
  isAuthenticated: boolean;
  isRestoring: boolean;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<User>;
  setupWorkspace: (input: { code: string } | { name: string }) => Promise<void>;
  updateUser: (changes: Partial<Pick<User, 'first_name' | 'last_name' | 'professional_role' | 'bio' | 'timezone'>>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren): React.JSX.Element {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  const clearSession = useCallback(async () => {
    await authService.clearSession();
    setSession(null);
  }, []);

  useEffect(() => {
    apiClient.setUnauthorizedHandler(clearSession);
    apiClient.setTokenRefresher(() => authService.refreshToken());
    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = authService.observeTokenChanges((firebaseUser) => {
        void (async () => {
          try {
            if (!firebaseUser) {
              await clearSession();
              if (active) setIsRestoring(false);
              return;
            }
            const token = await firebaseUser.getIdToken();
            await authStorage.setToken(token);
            const user = await authService.getCurrentUser();
            if (active) setSession({ token, user });
          } catch {
            await clearSession();
          } finally {
            if (active) setIsRestoring(false);
          }
        })();
      });
    } catch {
      setIsRestoring(false);
    }
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    setSession(await authService.login(email.trim(), password));
  }, []);

  const register = useCallback((email: string, password: string) => authService.register(email.trim(), password), []);

  const logout = useCallback(async () => {
    if (session) await disableActivityPush(String(session.user.id)).catch(() => undefined);
    await authService.logout();
    setSession(null);
  }, [session]);

  const updateUser = useCallback(async (changes: Partial<Pick<User, 'first_name' | 'last_name' | 'professional_role' | 'bio' | 'timezone'>>) => {
    if (!session) throw new Error('You must be signed in to update your profile.');
    const user = await profileApi.update(session.user.id, changes);
    setSession((current) => current ? { ...current, user } : current);
  }, [session]);

  const reloadUser = useCallback(async () => {
    await authService.refreshVerification();
    const token = await authService.refreshToken();
    if (!token) throw new Error('Sign in again to continue.');
    await authStorage.setToken(token);
    const user = await authService.getCurrentUser();
    setSession({ token, user });
    return user;
  }, []);

  const setupWorkspace = useCallback(async (input: { code: string } | { name: string }) => {
    const user = await apiClient.post<User>('users/workspace/', input);
    setSession((current) => current ? { ...current, user } : current);
  }, []);

  const value = useMemo(
    () => ({ isAuthenticated: session !== null, isRestoring, user: session?.user ?? null, login, register, logout, reloadUser, setupWorkspace, updateUser }),
    [isRestoring, login, register, logout, reloadUser, setupWorkspace, session, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
