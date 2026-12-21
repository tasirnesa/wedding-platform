import type {
  CeremonyAudioUploadResponse,
  CeremonyGuestMessage,
  CeremonyInvitation,
  CeremonyPhotoUploadResponse,
  CeremonyRsvpInput,
  CeremonyRsvpReceipt,
  CreateCeremonyInvitationInput,
  CreateGuestMessageInput,
  UpdateCeremonyInvitationInput,
} from '@wedora/shared';
import { api } from './client';

function serializeInvitationBody(
  input: CreateCeremonyInvitationInput | UpdateCeremonyInvitationInput,
  photo?: File,
): string | FormData {
  if (!photo) {
    return JSON.stringify(input);
  }

  const form = new FormData();
  // Every field is sent, the empty ones too, so the API reads the same thing either way.
  for (const [name, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    if (value && typeof value === 'object') {
      form.append(name, JSON.stringify(value));
    } else {
      form.append(name, String(value));
    }
  }
  form.append('photo', photo);
  return form;
}

/**
 * Creates the invitation. A photo, when the couple chose one, travels with the fields as a
 * single form; otherwise the fields go as JSON.
 */
export function createInvitation(
  input: CreateCeremonyInvitationInput,
  photo?: File,
): Promise<CeremonyInvitation> {
  return api<CeremonyInvitation>('/weddings', {
    method: 'POST',
    body: serializeInvitationBody(input, photo),
  });
}

/** Updates an existing invitation's details, colors, and optional photo. */
export function updateInvitation(
  organizationSlug: string,
  weddingSlug: string,
  input: UpdateCeremonyInvitationInput,
  photo?: File,
): Promise<CeremonyInvitation> {
  return api<CeremonyInvitation>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}`,
    {
      method: 'PATCH',
      body: serializeInvitationBody(input, photo),
    },
  );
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

/** Where the couple edits an existing invitation. */
export function editInvitationPath(
  invitation: Pick<CeremonyInvitation, 'organizationSlug' | 'slug'>,
): string {
  return `/edit/${encodeURIComponent(invitation.organizationSlug)}/${encodeURIComponent(invitation.slug)}`;
}

export function uploadCeremonyAudio(file: File): Promise<CeremonyAudioUploadResponse> {
  const form = new FormData();
  form.append('audio', file);
  return api<CeremonyAudioUploadResponse>('/weddings/audio', {
    method: 'POST',
    body: form,
  });
}

export function listGuestMessages(
  organizationSlug: string,
  weddingSlug: string,
): Promise<CeremonyGuestMessage[]> {
  return api<CeremonyGuestMessage[]>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}/messages`,
  );
}

export function createGuestMessage(
  organizationSlug: string,
  weddingSlug: string,
  input: CreateGuestMessageInput,
): Promise<CeremonyGuestMessage> {
  return api<CeremonyGuestMessage>(
    `/weddings/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(weddingSlug)}/messages`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

/**
 * Saves one photo for the invitation site, such as a portrait or a gallery photo, and says where
 * it can be reached. It becomes part of the invitation when the couple saves it and names that
 * address.
 */
export function uploadCeremonyPhoto(file: File): Promise<CeremonyPhotoUploadResponse> {
  const form = new FormData();
  form.append('photo', file);
  return api<CeremonyPhotoUploadResponse>('/weddings/photos', {
    method: 'POST',
    body: form,
  });
}

/** Sends a guest's answer to the RSVP form of an invitation. */
export function submitRsvp(
  invitation: Pick<CeremonyInvitation, 'organizationSlug' | 'slug'>,
  input: CeremonyRsvpInput,
): Promise<CeremonyRsvpReceipt> {
  return api<CeremonyRsvpReceipt>(`${invitationBaseUrl(invitation)}/rsvp`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

function invitationBaseUrl(
  invitation: Pick<CeremonyInvitation, 'organizationSlug' | 'slug'>,
): string {
  return `/weddings/${encodeURIComponent(invitation.organizationSlug)}/${encodeURIComponent(invitation.slug)}`;
}
