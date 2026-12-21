import type { OrganizationType, PlatformRole, UserStatus, WeddingRole } from '../constants/auth';

export interface UserOrganizationMembership {
  id: string;
  name: string;
  slug: string;
  organizationType: OrganizationType;
  role: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  platformRoles: PlatformRole[];
  organizations: UserOrganizationMembership[];
  createdAt: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface AuthSetupStatus {
  hasAdmin: boolean;
}

export interface ManagedUserSummary {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  platformRoles: PlatformRole[];
  weddingCount: number;
  createdAt: string;
}

export interface WeddingMemberSummary {
  id: string;
  weddingId: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: WeddingRole;
  status: string;
  createdAt: string;
}
