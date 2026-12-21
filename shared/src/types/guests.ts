import type { CeremonyGuestMessage } from './ceremony-invitation';

/** The answers a guest can give on the RSVP form of an invitation. */
export const GUEST_ATTENDANCE_STATUSES = ['attending', 'declined', 'maybe'] as const;
export type GuestAttendanceStatus = (typeof GUEST_ATTENDANCE_STATUSES)[number];

/**
 * One person on a couple's guest list, together with everything the couple and the door staff
 * need to know about them: their invitation, their reply, and their arrival.
 */
export interface ManagedGuest {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  /** Free label such as "Bride Family" or "VIP"; where the guest came from when they replied themselves. */
  category: string | null;
  notes: string | null;
  groupName: string | null;
  /** Seats the couple reserved for this guest and their party. */
  partySizeAllowed: number;
  invitationId: string | null;
  /** The code the guest's QR picture carries; null until the guest has been invited. */
  invitationCode: string | null;
  invitedAt: string | null;
  /** The guest's latest reply, or null while they have not answered. */
  attendance: GuestAttendanceStatus | null;
  /** Seats the reply asked for; zero when the guest declined. */
  partySize: number | null;
  guestMessage: string | null;
  respondedAt: string | null;
  /** When the door staff marked the guest arrived; null until then. */
  checkedInAt: string | null;
}

/** The QR picture of one guest's invitation, ready to show or print. */
export interface GuestQrResponse {
  invitationCode: string;
  /** Where a scan of the QR code opens: the door staff's check-in page for this guest. */
  checkInUrl: string;
  /** The QR picture itself, as an SVG markup string. */
  svg: string;
}

/** What the door staff's scan of a QR code says about the person holding it. */
export interface CheckInVerification {
  /** False when no active invitation carries the scanned code. */
  recognized: boolean;
  wedding: {
    title: string;
    groomName: string | null;
    brideName: string | null;
  } | null;
  guest: {
    fullName: string;
    category: string | null;
    partySizeAllowed: number;
    attendance: GuestAttendanceStatus | null;
    respondedAt: string | null;
    guestMessage: string | null;
  } | null;
  checkedInAt: string | null;
  /** Contact details, shown only to signed-in staff; null for an anonymous scan. */
  contact: { phone: string | null; email: string | null } | null;
}

/** The result of marking the holder of a scanned code arrived. */
export interface CheckInResult {
  recognized: boolean;
  checkedIn: boolean;
  /** True when the guest had already been marked arrived; the earlier time is kept. */
  alreadyCheckedIn: boolean;
  checkedInAt: string | null;
}

/** The couple's attendance picture, from invitations sent to replies received to arrivals. */
export interface RsvpSummary {
  /** Guests on the list with an active invitation. */
  invited: number;
  attending: number;
  /** Guests, parties included, who said they are coming. */
  attendingHeads: number;
  declined: number;
  maybe: number;
  /** Invited guests who have not answered yet. */
  pending: number;
  checkedIn: number;
  latestRespondedAt: string | null;
  perEvent: {
    eventId: string;
    name: string;
    attending: number;
    declined: number;
    maybe: number;
  }[];
}

/** The whole closing report of one wedding: list, replies, wishes, and arrivals. */
export interface WeddingReport {
  wedding: {
    title: string;
    groomName: string | null;
    brideName: string | null;
    organizationSlug: string;
    slug: string;
    /** ISO 8601 instant of the ceremony, when one was scheduled. */
    ceremonyStartsAt: string | null;
    venueName: string | null;
    status: string;
  };
  summary: RsvpSummary;
  guests: ManagedGuest[];
  messages: CeremonyGuestMessage[];
  generatedAt: string;
}

/** Platform-wide counts for the admin console's reports view. */
export interface AdminOverview {
  users: {
    total: number;
    admins: number;
    operators: number;
    customers: number;
    suspended: number;
  };
  organizations: number;
  weddings: { total: number; published: number; draft: number };
  guests: number;
  invitations: number;
  replies: { attending: number; declined: number; maybe: number };
  /** Invited guests who have not answered yet. */
  pendingReplies: number;
  checkIns: number;
  guestMessages: number;
}

/** One wedding as the admin console's report table shows it. */
export interface AdminWeddingSummary {
  id: string;
  organizationSlug: string;
  slug: string;
  title: string;
  groomName: string | null;
  brideName: string | null;
  status: string;
  ceremonyStartsAt: string | null;
  guestCount: number;
  attending: number;
  declined: number;
  checkedIn: number;
}
