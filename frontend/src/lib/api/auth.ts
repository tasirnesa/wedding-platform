import type {
  AddWeddingMemberInput,
  AuthSession,
  AuthSetupStatus,
  AuthUser,
  CreateUserAdminInput,
  LoginInput,
  ManagedUserSummary,
  RegisterInput,
  SetupAdminInput,
  UpdateUserAdminInput,
  UpdateWeddingMemberInput,
  WeddingMemberSummary,
} from '@wedora/shared';
import { api } from './client';

export function getSetupStatus(): Promise<AuthSetupStatus> {
  return api<AuthSetupStatus>('/auth/setup-status');
}

export function setupInitialAdmin(input: SetupAdminInput): Promise<AuthSession> {
  return api<AuthSession>('/auth/setup-admin', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function registerAccount(input: RegisterInput): Promise<AuthSession> {
  return api<AuthSession>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loginAccount(input: LoginInput): Promise<AuthSession> {
  return api<AuthSession>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function refreshSession(refreshToken: string): Promise<AuthSession> {
  return api<AuthSession>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export function logoutAccount(refreshToken: string): Promise<void> {
  return api<void>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export function fetchCurrentUser(): Promise<AuthUser> {
  return api<AuthUser>('/auth/me');
}

export function listUsers(search?: string): Promise<ManagedUserSummary[]> {
  const query = search && search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return api<ManagedUserSummary[]>(`/users${query}`);
}

export function createAdminUser(input: CreateUserAdminInput): Promise<ManagedUserSummary> {
  return api<ManagedUserSummary>('/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateAdminUser(
  userId: string,
  input: UpdateUserAdminInput,
): Promise<ManagedUserSummary> {
  return api<ManagedUserSummary>(`/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function listWeddingMembers(
  organizationSlug: string,
  weddingSlug: string,
): Promise<WeddingMemberSummary[]> {
  return api<WeddingMemberSummary[]>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}/members`,
  );
}

export function addWeddingMember(
  organizationSlug: string,
  weddingSlug: string,
  input: AddWeddingMemberInput,
): Promise<WeddingMemberSummary> {
  return api<WeddingMemberSummary>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}/members`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export function updateWeddingMemberRole(
  organizationSlug: string,
  weddingSlug: string,
  memberId: string,
  input: UpdateWeddingMemberInput,
): Promise<WeddingMemberSummary> {
  return api<WeddingMemberSummary>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export function removeWeddingMember(
  organizationSlug: string,
  weddingSlug: string,
  memberId: string,
): Promise<void> {
  return api<void>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'DELETE',
    },
  );
}
