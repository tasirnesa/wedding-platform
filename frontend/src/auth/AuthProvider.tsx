import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type {
  AuthSession,
  AuthUser,
  LoginInput,
  RegisterInput,
  SetupAdminInput,
} from '@wedora/shared';
import {
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  refreshSession,
  registerAccount,
  setupInitialAdmin,
} from '../lib/api/auth';
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  setAuthTokens,
} from '../lib/api/token-storage';
import { AuthContext } from './auth-context';

interface AuthProviderProps {
  children: ReactNode;
  initialUser?: AuthUser | null;
}

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const hasStoredTokens =
    initialUser === undefined && Boolean(getAccessToken() || getRefreshToken());
  const [user, setUser] = useState<AuthUser | null>(initialUser ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(hasStoredTokens);

  const applySession = useCallback((session: AuthSession): AuthUser => {
    setAuthTokens(session.accessToken, session.refreshToken);
    setUser(session.user);
    return session.user;
  }, []);

  const refreshProfile = useCallback(async (): Promise<AuthUser | null> => {
    const access = getAccessToken();
    const refresh = getRefreshToken();
    if (!access && !refresh) {
      setUser(null);
      return null;
    }

    if (access) {
      try {
        const me = await fetchCurrentUser();
        setUser(me);
        return me;
      } catch {
        // Fall back to refresh token if present.
      }
    }

    if (refresh) {
      try {
        const session = await refreshSession(refresh);
        return applySession(session);
      } catch {
        clearAuthTokens();
        setUser(null);
        return null;
      }
    }

    clearAuthTokens();
    setUser(null);
    return null;
  }, [applySession]);

  useEffect(() => {
    if (initialUser !== undefined) {
      return;
    }
    const access = getAccessToken();
    const refresh = getRefreshToken();
    if (!access && !refresh) {
      return;
    }

    let cancelled = false;
    void refreshProfile().finally(() => {
      if (!cancelled) {
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [initialUser, refreshProfile]);

  const login = useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      const session = await loginAccount(input);
      return applySession(session);
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthUser> => {
      const session = await registerAccount(input);
      return applySession(session);
    },
    [applySession],
  );

  const setupAdmin = useCallback(
    async (input: SetupAdminInput): Promise<AuthUser> => {
      const session = await setupInitialAdmin(input);
      return applySession(session);
    },
    [applySession],
  );

  const logout = useCallback(async (): Promise<void> => {
    const refresh = getRefreshToken();
    clearAuthTokens();
    setUser(null);
    if (refresh) {
      try {
        await logoutAccount(refresh);
      } catch {
        // Ignore network errors when tearing down local session.
      }
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        setupAdmin,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
