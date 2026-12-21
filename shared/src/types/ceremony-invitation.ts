import type {
  CeremonyEventType,
  InvitationCalendar,
  InvitationStyle,
  SupportedLocale,
} from '../constants';

/** Color palette chosen by the couple for their invitation card. */
export interface InvitationCardColors {
  /** Preset palette identifier, or 'custom' when custom colors were picked. */
  preset: string;
  /** Hex color (#rrggbb) for the invitation card background. */
  cardColor: string;
  /** Hex color (#rrggbb) for the card frame, brand title, and section labels. */
  accentColor: string;
  /** Hex color (#rrggbb) for the couple's names, ceremony details, and message. */
  textColor: string;
}

/** Background music configured by the couple to play when the invitation link opens. */
export interface CeremonyMusic {
  /** Built-in preset identifier or 'custom' for an uploaded/linked track. */
  preset: string | null;
  /** Display title shown in the invitation music player. */
  title: string | null;
  /** Audio file URL (/media/...) or external URL when a custom audio track is set. */
  url: string | null;
}

/** A ceremony blessing or note submitted by an invited guest on the invitation link. */
export interface CeremonyGuestMessage {
  id: string;
  guestName: string;
  message: string;
  createdAt: string;
}

/** Result returned when uploading a custom ceremony audio file. */
export interface CeremonyAudioUploadResponse {
  url: string;
  title: string;
}

/** Result returned when uploading a photo for the invitation site (a portrait or a gallery photo). */
export interface CeremonyPhotoUploadResponse {
  /** The photo's address, relative to the API: /media/ followed by the name the server gave it. */
  url: string;
}

/** A photo the API saved for the invitation, such as one in the gallery. */
export interface CeremonyPhoto {
  id: string;
  url: string;
}

/**
 * One part of the wedding programme: the ceremony itself, or another celebration such as the
 * melse or the reception. `type` is 'ceremony' for the ceremony.
 */
export interface CeremonyEvent {
  id: string;
  type: CeremonyEventType | 'ceremony';
  name: string;
  /** ISO 8601 instant. */
  startsAt: string;
  endsAt: string | null;
  venueName: string | null;
  venueAddress: string | null;
  /** Google Maps URL for the venue, when one could be built from what the couple entered. */
  mapsUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  dressCode: string | null;
  note: string | null;
}

/** A moment in the couple's story, such as the day they met or the proposal. */
export interface CeremonyStoryMilestone {
  /** When it happened, as the couple wrote it: a year, a month, or any short label. */
  date: string | null;
  title: string;
  text: string | null;
}

/** One half of the couple, as introduced on the invitation site. */
export interface CeremonyPersonProfile {
  photoUrl: string | null;
  /** The person's parents, as the couple wants them named on the invitation. */
  parents: string | null;
  about: string | null;
}

/** A hotel or guest house where guests can stay for the wedding. */
export interface CeremonyAccommodation {
  name: string;
  address: string | null;
  phone: string | null;
  note: string | null;
}

/** A place where the couple is registered for gifts. */
export interface CeremonyRegistryLink {
  label: string;
  url: string;
}

export interface CeremonyFaqItem {
  question: string;
  answer: string;
}

/** Someone guests can ask about the wedding, such as a best man or a relative. */
export interface CeremonyContactPerson {
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
}

/**
 * Everything the invitation site shows beyond the ceremony itself. Every field is always present:
 * a field the couple left out is null, an empty list, or the default choice.
 */
export interface CeremonyInvitationSite {
  calendar: InvitationCalendar;
  style: InvitationStyle;
  /** Replaces the standard line under the couple's names. */
  intro: string | null;
  quote: { text: string | null; source: string | null };
  groom: CeremonyPersonProfile;
  bride: CeremonyPersonProfile;
  story: { title: string | null; intro: string | null; milestones: CeremonyStoryMilestone[] };
  dressCode: { note: string | null; colors: string[] };
  travel: {
    directions: string | null;
    parking: string | null;
    accommodations: CeremonyAccommodation[];
  };
  gifts: { intro: string | null; note: string | null; links: CeremonyRegistryLink[] };
  faq: CeremonyFaqItem[];
  contacts: CeremonyContactPerson[];
  /** Without the leading #, such as "AbebeAndAster". */
  hashtag: string | null;
  rsvp: { enabled: boolean; deadline: string | null; note: string | null };
  /** Parts of the site the couple can switch off. */
  features: { countdown: boolean; wishes: boolean; map: boolean; share: boolean };
  cover: { enabled: boolean; guestName: string | null };
}

/** What a guest replies on the RSVP form of a published invitation. */
export type CeremonyRsvpAttendance = 'attending' | 'declined' | 'maybe';

export interface CeremonyRsvpInput {
  guestName: string;
  email?: string;
  phone?: string;
  attendance: CeremonyRsvpAttendance;
  /** How many seats the reply is for, the guest included. */
  partySize: number;
  /** The events the guest will take part in; all of them when empty. */
  eventIds: string[];
  message?: string;
}

/** The API's confirmation of a guest's RSVP. */
export interface CeremonyRsvpReceipt {
  /** The guest's entry on the couple's guest list, which the reply was recorded under. */
  invitationId: string;
  attendance: CeremonyRsvpAttendance;
  /** How many seats were reserved: none when the guest declined. */
  partySize: number;
  eventIds: string[];
  respondedAt: string;
}

/**
 * A published wedding seen as its ceremony invitation: the wedding itself plus its ceremony.
 */
export interface CeremonyInvitation {
  id: string;
  /** Slug of the owning organization. Part of the public link. */
  organizationSlug: string;
  /** Unique within the organization. Part of the public link: /i/{organizationSlug}/{slug}. */
  slug: string;
  title: string;
  groomName: string;
  brideName: string;
  /** Address of the couple's photo, when they added one. Relative to the API, like /media/… */
  photoUrl: string | null;
  /** The couple's personal note, when they wrote one. */
  message: string | null;
  /** Language the couple wrote the invitation in; the public page is rendered in it. */
  language: SupportedLocale;
  timeZone: string;
  /** Color palette applied to the invitation card. */
  colors: InvitationCardColors;
  /** Optional background music configured by the ceremony owner. */
  music?: CeremonyMusic | null;
  ceremony: {
    /** ISO 8601 instant. */
    startsAt: string;
    venueName: string;
    venueAddress: string | null;
    /** Google Maps URL for the venue, when the couple added one. */
    mapsUrl: string | null;
    /** Decimal latitude extracted from the venue location, when available. */
    latitude: number | null;
    /** Decimal longitude extracted from the venue location, when available. */
    longitude: number | null;
  };
  /** The whole programme in order: the ceremony first, then every other public celebration. */
  events: CeremonyEvent[];
  /** Photos of the couple shown in the gallery, in the order they were added. */
  gallery: CeremonyPhoto[];
  /** Everything beyond the ceremony. Absent for an invitation saved before the site existed. */
  site?: CeremonyInvitationSite | null;
  createdAt: string;
}

/** Body of the 400 response the API returns when a request fails validation. */
export interface ValidationErrorResponse {
  message: string;
  errors: {
    path: string;
    message: string;
  }[];
}
