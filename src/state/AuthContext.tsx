import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { apiClient, profileApi } from '../api';
import { authService, authStorage, type AuthSession } from '../auth';
import type { User } from '../types/api';

type AuthContextValue = {
  isAuthenticated: boolean;
  isRestoring: boolean;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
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
    await authService.logout();
    setSession(null);
  }, []);

  const updateUser = useCallback(async (changes: Partial<Pick<User, 'first_name' | 'last_name' | 'professional_role' | 'bio' | 'timezone'>>) => {
    if (!session) throw new Error('You must be signed in to update your profile.');
    const user = await profileApi.update(session.user.id, changes);
    setSession((current) => current ? { ...current, user } : current);
  }, [session]);

  const value = useMemo(
    () => ({ isAuthenticated: session !== null, isRestoring, user: session?.user ?? null, login, register, logout, updateUser }),
    [isRestoring, login, register, logout, session, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
