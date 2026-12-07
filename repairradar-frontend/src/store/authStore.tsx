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
import { isRoleAllowedInCurrentApp } from '@/config/appTarget';
import type { LoginRequest } from '@/api/types';
import type { User, UserRole } from '@/types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (payload: LoginRequest) => Promise<User>;
  loginWithGoogle: (credential: string) => Promise<User>;
  establishOAuthSession: (access: string, refresh: string | undefined, resolvedUser: User) => User;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(() => {
    const token = tokenStorage.getAccessToken();
    const cached = token ? tokenStorage.getCachedUser<User>() : null;
    if (cached && !isRoleAllowedInCurrentApp(cached.role)) {
      tokenStorage.clear();
      return null;
    }
    return cached;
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
      if (!isRoleAllowedInCurrentApp(profile.role)) {
        clearSession();
        return null;
      }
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
        if (!isRoleAllowedInCurrentApp(profile.role)) {
          clearSession();
          return;
        }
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
    const resolvedUser = response.user;
    if (!isRoleAllowedInCurrentApp(resolvedUser.role)) {
      tokenStorage.clear();
      throw new Error('This account role is not authorized to access this application.');
    }
    tokenStorage.setTokens(response.access, response.refresh);
    const verifiedUser = resolvedUser || (await authService.getMe());
    tokenStorage.setCachedUser(verifiedUser);
    setUser(verifiedUser);
    return verifiedUser;
  }, []);

  const establishOAuthSession = useCallback(
    (access: string, refresh: string | undefined, resolvedUser: User): User => {
      if (!isRoleAllowedInCurrentApp(resolvedUser.role)) {
        tokenStorage.clear();
        throw new Error('This account role is not authorized to access this application.');
      }
      tokenStorage.setTokens(access, refresh);
      tokenStorage.setCachedUser(resolvedUser);
      setUser(resolvedUser);
      return resolvedUser;
    },
    []
  );

  const loginWithGoogle = useCallback(async (credential: string): Promise<User> => {
    const response = await authService.googleLogin({ credential });
    if (response.requires_name_completion || !response.access) {
      throw new Error('Complete your Admin profile name to continue.');
    }
    const resolvedUser = response.user || (await authService.getMe());
    return establishOAuthSession(response.access, response.refresh, resolvedUser);
  }, [establishOAuthSession]);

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
      isAuthenticated: Boolean(user && tokenStorage.getAccessToken() && isRoleAllowedInCurrentApp(user.role)),
      isInitializing,
      login,
      loginWithGoogle,
      establishOAuthSession,
      logout,
      refreshUser,
      hasRole,
    }),
    [user, isInitializing, login, loginWithGoogle, establishOAuthSession, logout, refreshUser, hasRole]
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
