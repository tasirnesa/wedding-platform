import type { CeremonyInvitationSite } from '../types/ceremony-invitation';

/** Designs the invitation site can be shown in. Each one changes ornaments, type and frames. */
export const INVITATION_STYLES = ['classic', 'botanical', 'modern'] as const;
export type InvitationStyle = (typeof INVITATION_STYLES)[number];

/** Which calendars the date of the ceremony is written in. */
export const INVITATION_CALENDARS = ['both', 'gregorian', 'ethiopian'] as const;
export type InvitationCalendar = (typeof INVITATION_CALENDARS)[number];

/** Kinds of celebration a couple can add around the ceremony itself. */
export const CEREMONY_EVENT_TYPES = ['melse', 'reception', 'party', 'other'] as const;
export type CeremonyEventType = (typeof CEREMONY_EVENT_TYPES)[number];

/** The most extra events, gallery photos and guests one RSVP may name. */
export const MAX_SITE_EVENTS = 8;
export const MAX_GALLERY_PHOTOS = 24;
export const MAX_RSVP_GUESTS = 12;

/** The most entries each list of the site holds, so a page never grows out of hand. */
export const MAX_STORY_MILESTONES = 12;
export const MAX_DRESS_CODE_COLORS = 8;
export const MAX_ACCOMMODATIONS = 8;
export const MAX_GIFT_LINKS = 6;
export const MAX_FAQ_ITEMS = 15;
export const MAX_CONTACTS = 8;

/** The site of an invitation whose couple has not added anything beyond the ceremony. */
export const DEFAULT_INVITATION_SITE: CeremonyInvitationSite = {
  calendar: 'both',
  style: 'classic',
  intro: null,
  quote: { text: null, source: null },
  groom: { photoUrl: null, parents: null, about: null },
  bride: { photoUrl: null, parents: null, about: null },
  story: { title: null, intro: null, milestones: [] },
  dressCode: { note: null, colors: [] },
  travel: { directions: null, parking: null, accommodations: [] },
  gifts: { intro: null, note: null, links: [] },
  faq: [],
  contacts: [],
  hashtag: null,
  rsvp: { enabled: false, deadline: null, note: null },
  features: { countdown: true, wishes: true, map: true, share: true },
  cover: { enabled: false, guestName: null },
};
