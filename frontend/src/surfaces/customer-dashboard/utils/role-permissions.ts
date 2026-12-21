import type { WeddingRole } from '../types/dashboard';

export interface RoleCapabilities {
  canEditContent: boolean;
  canManageGuests: boolean;
  canPublish: boolean;
  canViewBilling: boolean;
  canManageTeam: boolean;
  isReadOnly: boolean;
}

export function capabilitiesForRole(role: WeddingRole): RoleCapabilities {
  switch (role) {
    case 'owner':
      return {
        canEditContent: true,
        canManageGuests: true,
        canPublish: true,
        canViewBilling: true,
        canManageTeam: true,
        isReadOnly: false,
      };
    case 'editor':
      return {
        canEditContent: true,
        canManageGuests: true,
        canPublish: true,
        canViewBilling: false,
        canManageTeam: false,
        isReadOnly: false,
      };
    case 'viewer':
      return {
        canEditContent: false,
        canManageGuests: false,
        canPublish: false,
        canViewBilling: false,
        canManageTeam: false,
        isReadOnly: true,
      };
  }
}

/** Masks Ethiopian and international phone numbers for read-only Viewer accounts. */
export function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 6)} •••• ${trimmed.slice(-3)}`;
}

/** Masks email addresses for read-only Viewer accounts. */
export function maskEmail(email: string | null): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return '•••@•••';
  return `${local.charAt(0)}•••@${domain}`;
}
