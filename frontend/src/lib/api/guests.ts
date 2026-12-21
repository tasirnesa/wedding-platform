import type {
  AdminOverview,
  AdminWeddingSummary,
  CheckInResult,
  CheckInVerification,
  CreateManagedGuestInput,
  GuestQrResponse,
  ManagedGuest,
  RsvpSummary,
  UpdateManagedGuestInput,
  WeddingReport,
} from '@wedora/shared';
import { api, ApiError } from './client';
import { getAccessToken } from './token-storage';

/** Reads a text answer (the guest-list file) with the same error handling as api(). */
async function apiText(path: string): Promise<string> {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { headers });
  } catch {
    throw new ApiError(0, null);
  }
  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }
  return response.text();
}

function weddingBaseUrl(invitation: { organizationSlug: string; slug: string }): string {
  return `/weddings/${encodeURIComponent(invitation.organizationSlug)}/${encodeURIComponent(
    invitation.slug,
  )}`;
}

/** Where the couple manages one wedding's guest list and invitations. */
export function guestWorkspacePath(invitation: { organizationSlug: string; slug: string }): string {
  return `/guests/${encodeURIComponent(invitation.organizationSlug)}/${encodeURIComponent(
    invitation.slug,
  )}`;
}

export function listManagedGuests(invitation: {
  organizationSlug: string;
  slug: string;
}): Promise<ManagedGuest[]> {
  return api<ManagedGuest[]>(`${weddingBaseUrl(invitation)}/guests`);
}

export function createManagedGuest(
  invitation: { organizationSlug: string; slug: string },
  input: CreateManagedGuestInput,
): Promise<ManagedGuest> {
  return api<ManagedGuest>(`${weddingBaseUrl(invitation)}/guests`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateManagedGuest(
  invitation: { organizationSlug: string; slug: string },
  guestId: string,
  input: UpdateManagedGuestInput,
): Promise<ManagedGuest> {
  return api<ManagedGuest>(`${weddingBaseUrl(invitation)}/guests/${encodeURIComponent(guestId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function removeManagedGuest(
  invitation: { organizationSlug: string; slug: string },
  guestId: string,
): Promise<void> {
  return api<void>(`${weddingBaseUrl(invitation)}/guests/${encodeURIComponent(guestId)}`, {
    method: 'DELETE',
  });
}

/** Invites a guest and returns their QR code with it. */
export function inviteManagedGuest(
  invitation: { organizationSlug: string; slug: string },
  guestId: string,
): Promise<{ guest: ManagedGuest; qr: GuestQrResponse }> {
  return api<{ guest: ManagedGuest; qr: GuestQrResponse }>(
    `${weddingBaseUrl(invitation)}/guests/${encodeURIComponent(guestId)}/invite`,
    { method: 'POST' },
  );
}

export function getGuestQr(
  invitation: { organizationSlug: string; slug: string },
  guestId: string,
): Promise<GuestQrResponse> {
  return api<GuestQrResponse>(
    `${weddingBaseUrl(invitation)}/guests/${encodeURIComponent(guestId)}/qr`,
  );
}

export function getRsvpSummary(invitation: {
  organizationSlug: string;
  slug: string;
}): Promise<RsvpSummary> {
  return api<RsvpSummary>(`${weddingBaseUrl(invitation)}/rsvp-summary`);
}

export function getWeddingReport(invitation: {
  organizationSlug: string;
  slug: string;
}): Promise<WeddingReport> {
  return api<WeddingReport>(`${weddingBaseUrl(invitation)}/report`);
}

/** The guest list as a file the couple can open in any spreadsheet program. */
export function fetchGuestListCsv(invitation: {
  organizationSlug: string;
  slug: string;
}): Promise<string> {
  return apiText(`${weddingBaseUrl(invitation)}/guest-list.csv`);
}

/** What the door staff's scan of a guest's QR code says. */
export function verifyCheckIn(code: string): Promise<CheckInVerification> {
  return api<CheckInVerification>(`/checkins/${encodeURIComponent(code)}`);
}

/** Marks the holder of a scanned code arrived; a second scan keeps the first time. */
export function markGuestArrived(code: string): Promise<CheckInResult> {
  return api<CheckInResult>(`/checkins/${encodeURIComponent(code)}`, { method: 'POST' });
}

export function getAdminOverview(): Promise<AdminOverview> {
  return api<AdminOverview>('/admin/overview');
}

export function listAdminWeddings(): Promise<AdminWeddingSummary[]> {
  return api<AdminWeddingSummary[]>('/admin/weddings');
}
