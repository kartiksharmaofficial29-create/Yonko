import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AUTH_EXPIRED_EVENT, tokenStorage } from '@/api/client';
import { authService } from '@/api/services';
import type { LoginRequest, RegisterRequest } from '@/api/types';
import type { User, UserRole } from '@/types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (payload: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<{ user: User | null; requiresLogin: boolean; message?: string }>;
  loginWithGoogle: (credential: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(() => {
    const token = tokenStorage.getAccessToken();
    return token ? tokenStorage.getCachedUser<User>() : null;
  });
  const [isInitializing, setIsInitializing] = useState<boolean>(() => {
    return Boolean(tokenStorage.getAccessToken());
  });

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const profile = await authService.getMe();
      tokenStorage.setCachedUser(profile);
      setUser(profile);
      return profile;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession]);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();

    const bootstrap = async () => {
      const token = tokenStorage.getAccessToken();
      if (!token) {
        if (mounted) setIsInitializing(false);
        return;
      }

      try {
        const profile = await authService.getMe(controller.signal);
        if (!mounted) return;
        tokenStorage.setCachedUser(profile);
        setUser(profile);
      } catch {
        if (!mounted) return;
        clearSession();
      } finally {
        if (mounted) setIsInitializing(false);
      }
    };

    bootstrap();

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [clearSession]);

  useEffect(() => {
    const handleExpired = () => {
      clearSession();
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [clearSession]);

  const login = useCallback(async (payload: LoginRequest): Promise<User> => {
    const response = await authService.login(payload);
    tokenStorage.setTokens(response.access, response.refresh);
    const resolvedUser = response.user || (await authService.getMe());
    tokenStorage.setCachedUser(resolvedUser);
    setUser(resolvedUser);
    return resolvedUser;
  }, []);

  const register = useCallback(async (payload: RegisterRequest) => {
    const response = await authService.register(payload);
    if (response.access) {
      tokenStorage.setTokens(response.access, response.refresh);
      const resolvedUser = response.user || (await authService.getMe());
      tokenStorage.setCachedUser(resolvedUser);
      setUser(resolvedUser);
      return { user: resolvedUser, requiresLogin: false, message: response.message };
    }
    return {
      user: response.user || null,
      requiresLogin: true,
      message: response.message,
    };
  }, []);

  const loginWithGoogle = useCallback(async (credential: string): Promise<User> => {
    const response = await authService.googleLogin({ credential });
    tokenStorage.setTokens(response.access, response.refresh);
    const resolvedUser = response.user || (await authService.getMe());
    tokenStorage.setCachedUser(resolvedUser);
    setUser(resolvedUser);
    return resolvedUser;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      await authService.logout(refreshToken);
    } catch {
      // Clear session regardless
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && tokenStorage.getAccessToken()),
      isInitializing,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshUser,
      hasRole,
    }),
    [
      user,
      isInitializing,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshUser,
      hasRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
