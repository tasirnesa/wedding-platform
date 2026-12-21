export const PLATFORM_ROLES = ['admin', 'operator', 'customer'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const WEDDING_ROLES = ['owner', 'editor', 'viewer'] as const;
export type WeddingRole = (typeof WEDDING_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ORGANIZATION_TYPES = ['individual', 'planner', 'agency'] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

/** Normalizes 09.../07.../251... Ethiopian mobile numbers into E.164 (+251...). */
export function normalizePhoneNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[\s()-]/g, '').trim();
  if (!cleaned) return null;
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }
  if (/^251[79]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
}
