import type { SupportedLocale } from '../constants';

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
  /** The couple's personal note, when they wrote one. */
  message: string | null;
  /** Language the couple wrote the invitation in; the public page is rendered in it. */
  language: SupportedLocale;
  timeZone: string;
  ceremony: {
    /** ISO 8601 instant. */
    startsAt: string;
    venueName: string;
    venueAddress: string | null;
  };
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
