import { ForbiddenException } from '@nestjs/common';
import type { AuthUser, WeddingRole } from '@wedora/shared';

/** The parts of a wedding row that say who may act on it. */
export interface WeddingAccessRow {
  organizations: { owner_user_id: string };
  wedding_members: { user_id: string; role: string }[];
}

/**
 * The role the signed-in user holds for a wedding: platform admins act as owners, the owning
 * organization's owner is the wedding's owner, and everyone else is the member they are.
 */
export function resolveActorWeddingRole(
  actor: AuthUser,
  wedding: WeddingAccessRow,
): WeddingRole | null {
  if (actor.platformRoles.includes('admin')) {
    return 'owner';
  }
  if (wedding.organizations.owner_user_id === actor.id) {
    return 'owner';
  }
  const membership = wedding.wedding_members.find((m) => m.user_id === actor.id);
  return membership ? (membership.role as WeddingRole) : null;
}

/** Throws unless the role held is one of the roles allowed for the action. */
export function assertWeddingRole(role: WeddingRole | null, allowed: WeddingRole[]): void {
  if (!role || !allowed.includes(role)) {
    throw new ForbiddenException('You do not have permission to manage this wedding');
  }
}
