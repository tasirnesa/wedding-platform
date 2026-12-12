import type { CeremonyInvitation, CreateCeremonyInvitationInput } from '@wedora/shared';
import { api } from './client';

export function createInvitation(
  input: CreateCeremonyInvitationInput,
): Promise<CeremonyInvitation> {
  return api<CeremonyInvitation>('/weddings', { method: 'POST', body: JSON.stringify(input) });
}

export function listInvitations(): Promise<CeremonyInvitation[]> {
  return api<CeremonyInvitation[]>('/weddings');
}

export function getInvitation(
  organizationSlug: string,
  weddingSlug: string,
): Promise<CeremonyInvitation> {
  return api<CeremonyInvitation>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}`,
  );
}

/** Where a guest opens an invitation. */
export function invitationPath(
  invitation: Pick<CeremonyInvitation, 'organizationSlug' | 'slug'>,
): string {
  return `/i/${encodeURIComponent(invitation.organizationSlug)}/${encodeURIComponent(invitation.slug)}`;
}
