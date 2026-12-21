import { z } from 'zod';
import {
  CEREMONY_EVENT_TYPES,
  INVITATION_CALENDARS,
  INVITATION_STYLES,
  isGoogleMapsUrl,
  MAX_ACCOMMODATIONS,
  MAX_CONTACTS,
  MAX_DRESS_CODE_COLORS,
  MAX_FAQ_ITEMS,
  MAX_GALLERY_PHOTOS,
  MAX_GIFT_LINKS,
  MAX_RSVP_GUESTS,
  MAX_SITE_EVENTS,
  MAX_STORY_MILESTONES,
  PLATFORM_DEFAULTS,
} from '../constants';

/** A date string can have the right shape and still be 30 February. */
function isOnTheCalendar(isoDate: string): boolean {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === isoDate;
}

// The web form sends the values produced by <input type="date"> and <input type="time">
// (and by a text field in older browsers, which is why the calendar check is needed).
const isoDate = z
  .string()
  // Stop at a badly shaped date, so a field is never reported twice.
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Expected a date as YYYY-MM-DD', abort: true })
  .refine(isOnTheCalendar, 'Enter a real calendar date');
const isoTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected a time as HH:mm');

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Expected a color as #RRGGBB')
  .transform((value) => value.toLowerCase());

/** Reads a field that is blank or only spaces as one the couple left out. */
function blankToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

/** A field the couple may leave out: a blank one counts as absent. */
function blankable<T extends z.ZodType>(schema: T) {
  return z.preprocess(blankToUndefined, schema.optional());
}

/** Text that may arrive padded with spaces, such as an email address pasted into a field. */
function trimmed<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (typeof value === 'string' ? value.trim() : value), schema);
}

/** A field of the invitation site: one left out, or blank, reads back from the API as null. */
function siteField<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    schema.nullable().default(null),
  );
}

const text = (max: number) => z.string().trim().min(1).max(max);
const siteText = (max: number) => siteField(text(max));

/** A group of optional fields: one left out entirely reads as every field left blank. */
function group<T extends z.ZodRawShape>(shape: T) {
  return z.preprocess((value) => (value == null ? {} : value), z.object(shape));
}

/** A link a guest is sent to: it has to be a web address, so it can never be a script. */
const webUrl = z
  .string()
  .trim()
  .max(1000)
  .regex(/^https?:\/\/\S+$/i, 'Enter a web address that starts with http:// or https://');

/** The address of a photo the API saved: /media/ followed by the name the server gave it. */
const savedPhotoUrl = z
  .string()
  .trim()
  .regex(/^\/media\/[0-9a-f-]{36}\.(jpg|png|webp)$/, 'Choose a photo that was uploaded');

// Multipart forms carry a whole list or object as one JSON string; read it before validating.
function jsonField<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => {
    if (typeof value !== 'string') {
      return value;
    }
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return trimmed;
    }
  }, schema.optional());
}

export const invitationColorsSchema = z.object({
  preset: z.string().trim().min(1).max(50),
  cardColor: hexColor,
  accentColor: hexColor,
  textColor: hexColor,
});

const optionalColors = jsonField(invitationColorsSchema);

const optionalGoogleMapsUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => value === '' || isGoogleMapsUrl(value), 'Enter a valid Google Maps link')
  .optional();

const optionalMusicUrl = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => value === '' || value.startsWith('/media/') || /^https?:\/\//i.test(value),
    'Enter a valid audio URL or upload an audio file',
  )
  .optional();

export const ceremonyMusicSchema = z.object({
  preset: z.string().trim().max(60).nullable(),
  title: z.string().trim().max(150).nullable(),
  url: z.string().trim().max(1000).nullable(),
});

/** A celebration besides the ceremony, in the fields the couple fills in. */
export const ceremonyEventSchema = z
  .object({
    /** Names an event that already exists, so it is changed in place instead of added again. */
    id: z.string().trim().min(1).max(60).optional(),
    type: z.enum(CEREMONY_EVENT_TYPES).default('other'),
    name: text(120),
    date: isoDate,
    startTime: isoTime,
    endTime: blankable(isoTime),
    venueName: blankable(text(200)),
    venueAddress: blankable(z.string().trim().max(500)),
    venueMapsUrl: optionalGoogleMapsUrl,
    dressCode: blankable(z.string().trim().max(150)),
    note: blankable(z.string().trim().max(600)),
  })
  .refine((event) => !event.endTime || event.endTime > event.startTime, {
    message: 'The end time must be after the start time',
    path: ['endTime'],
  });

const storyMilestoneSchema = z.object({
  date: siteText(40),
  title: text(120),
  text: siteText(600),
});

const personProfileSchema = group({
  photoUrl: siteField(savedPhotoUrl),
  parents: siteText(200),
  about: siteText(800),
});

const accommodationSchema = z.object({
  name: text(120),
  address: siteText(300),
  phone: siteText(40),
  note: siteText(300),
});

const registryLinkSchema = z.object({
  label: text(80),
  url: webUrl,
});

const faqItemSchema = z.object({
  question: text(200),
  answer: text(1000),
});

const contactPersonSchema = z.object({
  name: text(120),
  role: siteText(60),
  phone: siteText(40),
  email: siteField(trimmed(z.email('Enter a valid email address').max(200))),
});

/**
 * Everything the invitation site shows beyond the ceremony. Parsing always returns every field:
 * one the couple left out comes back as null, an empty list, or the default choice.
 */
export const invitationSiteSchema = z.object({
  calendar: z.enum(INVITATION_CALENDARS).default('both'),
  style: z.enum(INVITATION_STYLES).default('classic'),
  intro: siteText(400),
  quote: group({ text: siteText(500), source: siteText(120) }),
  groom: personProfileSchema,
  bride: personProfileSchema,
  story: group({
    title: siteText(120),
    intro: siteText(600),
    milestones: z.array(storyMilestoneSchema).max(MAX_STORY_MILESTONES).default([]),
  }),
  dressCode: group({
    note: siteText(600),
    colors: z.array(hexColor).max(MAX_DRESS_CODE_COLORS).default([]),
  }),
  travel: group({
    directions: siteText(800),
    parking: siteText(400),
    accommodations: z.array(accommodationSchema).max(MAX_ACCOMMODATIONS).default([]),
  }),
  gifts: group({
    intro: siteText(600),
    note: siteText(800),
    links: z.array(registryLinkSchema).max(MAX_GIFT_LINKS).default([]),
  }),
  faq: z.array(faqItemSchema).max(MAX_FAQ_ITEMS).default([]),
  contacts: z.array(contactPersonSchema).max(MAX_CONTACTS).default([]),
  // The # is typed in front of the tag on the site, so it is not kept twice.
  hashtag: z.preprocess(
    (value) => (typeof value === 'string' ? value.replace(/^#+\s*/, '') : value),
    siteText(40),
  ),
  rsvp: group({
    enabled: z.boolean().default(false),
    deadline: siteField(isoDate),
    note: siteText(400),
  }),
  features: group({
    countdown: z.boolean().default(true),
    wishes: z.boolean().default(true),
    map: z.boolean().default(true),
    share: z.boolean().default(true),
  }),
  cover: group({ enabled: z.boolean().default(false), guestName: siteText(120) }),
});

export const createCeremonyInvitationSchema = z.object({
  groomName: z.string().trim().min(1).max(150),
  brideName: z.string().trim().min(1).max(150),
  ceremonyDate: isoDate,
  ceremonyTime: isoTime,
  venueName: z.string().trim().min(1).max(200),
  venueAddress: z.string().trim().max(500).optional(),
  venueMapsUrl: optionalGoogleMapsUrl,
  message: z.string().trim().max(1000).optional(),
  language: z.enum(PLATFORM_DEFAULTS.SUPPORTED_LOCALES),
  timeZone: z.string().trim().min(1).default(PLATFORM_DEFAULTS.TIMEZONE),
  colors: optionalColors,
  musicPreset: z.string().trim().max(60).optional(),
  musicTitle: z.string().trim().max(150).optional(),
  musicUrl: optionalMusicUrl,
  /** The whole list of celebrations besides the ceremony. Left out, the list is not touched. */
  events: jsonField(z.array(ceremonyEventSchema).max(MAX_SITE_EVENTS)),
  /** The photos of the gallery, in order, each as the API named it when it was uploaded. */
  gallery: jsonField(
    z
      .array(z.object({ url: savedPhotoUrl }))
      .max(MAX_GALLERY_PHOTOS)
      .refine((photos) => new Set(photos.map((photo) => photo.url)).size === photos.length, {
        message: 'A photo is in the gallery twice',
      }),
  ),
  /** The rest of the invitation site. Left out, what is saved stays as it is. */
  site: jsonField(invitationSiteSchema),
});

export type CreateCeremonyInvitationInput = z.infer<typeof createCeremonyInvitationSchema>;
export type CeremonyEventInput = z.infer<typeof ceremonyEventSchema>;
export type CeremonyEventInputFields = z.input<typeof ceremonyEventSchema>;

const booleanFromForm = z.preprocess((value) => {
  if (value === 'true') {
    return true;
  }
  if (value === 'false' || value === '') {
    return false;
  }
  return value;
}, z.boolean().optional());

export const updateCeremonyInvitationSchema = createCeremonyInvitationSchema.extend({
  removePhoto: booleanFromForm,
  removeMusic: booleanFromForm,
});

export type UpdateCeremonyInvitationInput = z.infer<typeof updateCeremonyInvitationSchema>;

export const createGuestMessageSchema = z.object({
  guestName: z.string().trim().min(1, 'Please enter your name').max(120),
  message: z.string().trim().min(1, 'Please write a message for the couple').max(1000),
});

export type CreateGuestMessageInput = z.infer<typeof createGuestMessageSchema>;

/** A guest's answer to the RSVP form of an invitation. */
export const createPublicRsvpSchema = z.object({
  guestName: z.string().trim().min(1, 'Please enter your name').max(120),
  email: blankable(trimmed(z.email('Enter a valid email address').max(200))),
  phone: blankable(trimmed(z.string().min(3, 'Enter a valid phone number').max(40))),
  attendance: z.enum(['attending', 'declined', 'maybe'], {
    message: 'Say whether you will attend',
  }),
  partySize: z.coerce
    .number()
    .int()
    .min(1, 'Count at least one guest')
    .max(MAX_RSVP_GUESTS, `A reply can name at most ${MAX_RSVP_GUESTS} guests`)
    .default(1),
  eventIds: z
    .array(z.string().trim().min(1).max(60))
    .max(MAX_SITE_EVENTS + 1)
    .default([]),
  message: blankable(z.string().trim().max(1000)),
});

export type CreatePublicRsvpInput = z.infer<typeof createPublicRsvpSchema>;

/** What the API accepts for the couple's photo. It travels beside the fields above, as a file. */
export const COUPLE_PHOTO_LIMITS = {
  MAX_BYTES: 5 * 1024 * 1024,
  CONTENT_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
} as const;

/** What the API accepts for custom ceremony background audio. */
export const CEREMONY_AUDIO_LIMITS = {
  MAX_BYTES: 15 * 1024 * 1024,
  CONTENT_TYPES: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/webm'],
} as const;
