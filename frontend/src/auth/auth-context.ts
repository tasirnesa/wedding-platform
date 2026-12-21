import { createContext, useContext } from 'react';
import type {
  AuthUser,
  LoginInput,
  PlatformRole,
  RegisterInput,
  SetupAdminInput,
} from '@wedora/shared';

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  setupAdmin: (input: SetupAdminInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<AuthUser | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function hasPlatformRole(user: AuthUser | null, allowed: PlatformRole[]): boolean {
  if (!user) return false;
  return user.platformRoles.some((role) => allowed.includes(role));
}

export function defaultDashboardForUser(user: AuthUser | null): string {
  if (!user) return '/login';
  if (hasPlatformRole(user, ['admin', 'operator'])) {
    return '/admin';
  }
  return '/dashboard';
}
