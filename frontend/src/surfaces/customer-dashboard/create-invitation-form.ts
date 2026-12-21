import {
  CEREMONY_EVENT_TYPES,
  COUPLE_PHOTO_LIMITS,
  createCeremonyInvitationSchema,
  DEFAULT_INVITATION_COLORS,
  MAX_GALLERY_PHOTOS,
  MAX_SITE_EVENTS,
  PLATFORM_DEFAULTS,
  type CeremonyEvent,
  type CeremonyEventType,
  type CeremonyInvitation,
  type CeremonyInvitationSite,
  type CeremonyPhoto,
  type CreateCeremonyInvitationInput,
  type InvitationCalendar,
  type InvitationCardColors,
  type InvitationStyle,
  type SupportedLocale,
} from '@wedora/shared';
import { dictionaryFor, type Dictionary } from '../../i18n/locale';
import { ApiError } from '../../lib/api/client';
import { formatDateInputValue, formatTimeInputValue } from '../../lib/date-time';

/** One celebration besides the ceremony, in the fields the couple fills in. */
export interface EventFormValues {
  /** Names an event that is already saved, so it is changed in place instead of added again. */
  id?: string;
  type: CeremonyEventType;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  venueName: string;
  venueAddress: string;
  venueMapsUrl: string;
  dressCode: string;
  note: string;
}

export interface MilestoneFormValues {
  date: string;
  title: string;
  text: string;
}

export interface AccommodationFormValues {
  name: string;
  address: string;
  phone: string;
  note: string;
}

export interface RegistryLinkFormValues {
  label: string;
  url: string;
}

export interface FaqFormValues {
  question: string;
  answer: string;
}

export interface ContactFormValues {
  name: string;
  role: string;
  phone: string;
  email: string;
}

/**
 * The rest of the invitation site as the form holds it: plain text and booleans, each group
 * flattened out so that a field is one `update()` away.
 */
export interface SiteFormValues {
  calendar: InvitationCalendar;
  style: InvitationStyle;
  intro: string;
  quoteText: string;
  quoteSource: string;
  groomParents: string;
  brideParents: string;
  groomAbout: string;
  brideAbout: string;
  groomPhotoUrl: string;
  bridePhotoUrl: string;
  storyTitle: string;
  storyIntro: string;
  milestones: MilestoneFormValues[];
  dressCodeNote: string;
  dressCodeColors: string[];
  directions: string;
  parking: string;
  accommodations: AccommodationFormValues[];
  giftsIntro: string;
  giftsNote: string;
  registryLinks: RegistryLinkFormValues[];
  faq: FaqFormValues[];
  contacts: ContactFormValues[];
  hashtag: string;
  rsvpEnabled: boolean;
  rsvpDeadline: string;
  rsvpNote: string;
  showCountdown: boolean;
  showWishes: boolean;
  showMap: boolean;
  showShare: boolean;
  coverEnabled: boolean;
  coverGuestName: string;
}

/** What the form holds. The time zone is always the platform default and is not asked for. */
export type FormValues = Omit<
  CreateCeremonyInvitationInput,
  'timeZone' | 'colors' | 'events' | 'gallery' | 'site'
> & {
  colors: InvitationCardColors;
  events: EventFormValues[];
  gallery: CeremonyPhoto[];
  site: SiteFormValues;
};

export type Validation =
  | { ok: true; values: CreateCeremonyInvitationInput }
  | { ok: false; errors: Record<string, string> };

/** The most photos a gallery holds, and the most celebrations besides the ceremony. */
export const GALLERY_LIMIT = MAX_GALLERY_PHOTOS;
export const EVENTS_LIMIT = MAX_SITE_EVENTS;

/** The rest of the site of a new invitation: nothing written yet, and the RSVP form switched on. */
export function emptySite(): SiteFormValues {
  return {
    calendar: 'both',
    style: 'classic',
    intro: '',
    quoteText: '',
    quoteSource: '',
    groomParents: '',
    brideParents: '',
    groomAbout: '',
    brideAbout: '',
    groomPhotoUrl: '',
    bridePhotoUrl: '',
    storyTitle: '',
    storyIntro: '',
    milestones: [],
    dressCodeNote: '',
    dressCodeColors: [],
    directions: '',
    parking: '',
    accommodations: [],
    giftsIntro: '',
    giftsNote: '',
    registryLinks: [],
    faq: [],
    contacts: [],
    hashtag: '',
    rsvpEnabled: true,
    rsvpDeadline: '',
    rsvpNote: '',
    showCountdown: true,
    showWishes: true,
    showMap: true,
    showShare: true,
    coverEnabled: false,
    coverGuestName: '',
  };
}

export function emptyForm(language: SupportedLocale): FormValues {
  return {
    groomName: '',
    brideName: '',
    ceremonyDate: '',
    ceremonyTime: '',
    venueName: '',
    venueAddress: '',
    venueMapsUrl: '',
    message: '',
    language,
    colors: { ...DEFAULT_INVITATION_COLORS },
    musicPreset: 'none',
    musicTitle: '',
    musicUrl: '',
    events: [],
    gallery: [],
    site: emptySite(),
  };
}

function isEventType(type: string): type is CeremonyEventType {
  return (CEREMONY_EVENT_TYPES as readonly string[]).includes(type);
}

/** An event as the form shows it: its date and time in the wedding's time zone. */
function eventForm(event: CeremonyEvent, timeZone: string): EventFormValues {
  const date = formatDateInputValue(event.startsAt, timeZone);
  const endDate = event.endsAt ? formatDateInputValue(event.endsAt, timeZone) : null;
  return {
    id: event.id,
    type: isEventType(event.type) ? event.type : 'other',
    name: event.name,
    date,
    startTime: formatTimeInputValue(event.startsAt, timeZone),
    // The end is kept only when it falls on the same day, which is all the form can ask for.
    endTime: endDate === date && event.endsAt ? formatTimeInputValue(event.endsAt, timeZone) : '',
    venueName: event.venueName ?? '',
    venueAddress: event.venueAddress ?? '',
    venueMapsUrl: event.mapsUrl ?? '',
    dressCode: event.dressCode ?? '',
    note: event.note ?? '',
  };
}

/** A new celebration to fill in: named after its kind, and on the day of the ceremony. */
export function blankEvent(
  type: CeremonyEventType,
  language: SupportedLocale,
  ceremonyDate = '',
): EventFormValues {
  return {
    type,
    name: dictionaryFor(language).invitation.eventTypes[type],
    date: ceremonyDate,
    startTime: '',
    endTime: '',
    venueName: '',
    venueAddress: '',
    venueMapsUrl: '',
    dressCode: '',
    note: '',
  };
}

export function blankMilestone(): MilestoneFormValues {
  return { date: '', title: '', text: '' };
}

export function blankAccommodation(): AccommodationFormValues {
  return { name: '', address: '', phone: '', note: '' };
}

export function blankRegistryLink(): RegistryLinkFormValues {
  return { label: '', url: '' };
}

export function blankFaq(): FaqFormValues {
  return { question: '', answer: '' };
}

export function blankContact(): ContactFormValues {
  return { name: '', role: '', phone: '', email: '' };
}

/**
 * The site as the form shows it. An invitation saved before the site existed starts empty, with
 * the RSVP form off: nothing is added to it that the couple did not ask for.
 */
function siteForm(site: CeremonyInvitationSite | null | undefined): SiteFormValues {
  if (!site) {
    return { ...emptySite(), rsvpEnabled: false };
  }
  return {
    calendar: site.calendar,
    style: site.style,
    intro: site.intro ?? '',
    quoteText: site.quote.text ?? '',
    quoteSource: site.quote.source ?? '',
    groomParents: site.groom.parents ?? '',
    brideParents: site.bride.parents ?? '',
    groomAbout: site.groom.about ?? '',
    brideAbout: site.bride.about ?? '',
    groomPhotoUrl: site.groom.photoUrl ?? '',
    bridePhotoUrl: site.bride.photoUrl ?? '',
    storyTitle: site.story.title ?? '',
    storyIntro: site.story.intro ?? '',
    milestones: site.story.milestones.map((milestone) => ({
      date: milestone.date ?? '',
      title: milestone.title,
      text: milestone.text ?? '',
    })),
    dressCodeNote: site.dressCode.note ?? '',
    dressCodeColors: [...site.dressCode.colors],
    directions: site.travel.directions ?? '',
    parking: site.travel.parking ?? '',
    accommodations: site.travel.accommodations.map((place) => ({
      name: place.name,
      address: place.address ?? '',
      phone: place.phone ?? '',
      note: place.note ?? '',
    })),
    giftsIntro: site.gifts.intro ?? '',
    giftsNote: site.gifts.note ?? '',
    registryLinks: site.gifts.links.map((link) => ({ label: link.label, url: link.url })),
    faq: site.faq.map((item) => ({ question: item.question, answer: item.answer })),
    contacts: site.contacts.map((person) => ({
      name: person.name,
      role: person.role ?? '',
      phone: person.phone ?? '',
      email: person.email ?? '',
    })),
    hashtag: site.hashtag ?? '',
    rsvpEnabled: site.rsvp.enabled,
    rsvpDeadline: site.rsvp.deadline ?? '',
    rsvpNote: site.rsvp.note ?? '',
    showCountdown: site.features.countdown,
    showWishes: site.features.wishes,
    showMap: site.features.map,
    showShare: site.features.share,
    coverEnabled: site.cover.enabled,
    coverGuestName: site.cover.guestName ?? '',
  };
}

export function formFromInvitation(invitation: CeremonyInvitation): FormValues {
  const { timeZone } = invitation;
  return {
    groomName: invitation.groomName,
    brideName: invitation.brideName,
    ceremonyDate: formatDateInputValue(invitation.ceremony.startsAt, timeZone),
    ceremonyTime: formatTimeInputValue(invitation.ceremony.startsAt, timeZone),
    venueName: invitation.ceremony.venueName,
    venueAddress: invitation.ceremony.venueAddress ?? '',
    venueMapsUrl: invitation.ceremony.mapsUrl ?? '',
    message: invitation.message ?? '',
    language: invitation.language,
    colors: { ...invitation.colors },
    musicPreset: invitation.music?.preset ?? (invitation.music?.url ? 'custom' : 'none'),
    musicTitle: invitation.music?.title ?? '',
    musicUrl: invitation.music?.url ?? '',
    events: invitation.events
      .filter((event) => event.type !== 'ceremony')
      .map((event) => eventForm(event, timeZone)),
    gallery: invitation.gallery.map((photo) => ({ ...photo })),
    site: siteForm(invitation.site),
  };
}

/** True when the couple left a row alone: nothing written in it beyond what a new row starts with. */
function isBlankRow(row: object): boolean {
  // A celebration starts with its kind, and a saved one with its name at the API.
  return Object.entries(row).every(
    ([key, value]) =>
      key === 'id' || key === 'type' || value === '' || value === undefined || value === null,
  );
}

/**
 * A list of rows with the blank ones left out. Each row that is kept remembers the place it had
 * in the form, so a message about the third saved row can be shown under the third row on screen
 * even when a blank one was skipped before it.
 */
interface SplitRows<T> {
  kept: T[];
  /** For each kept row, its index in the form. */
  places: number[];
}

function splitRows<T extends object>(rows: T[]): SplitRows<T> {
  const kept: T[] = [];
  const places: number[] = [];
  rows.forEach((row, index) => {
    if (!isBlankRow(row)) {
      kept.push(row);
      places.push(index);
    }
  });
  return { kept, places };
}

/** Every list of the form with its blank rows left out. */
interface FormLists {
  events: SplitRows<EventFormValues>;
  milestones: SplitRows<MilestoneFormValues>;
  accommodations: SplitRows<AccommodationFormValues>;
  registryLinks: SplitRows<RegistryLinkFormValues>;
  faq: SplitRows<FaqFormValues>;
  contacts: SplitRows<ContactFormValues>;
}

function splitLists(site: SiteFormValues, events: EventFormValues[]): FormLists {
  return {
    events: splitRows(events),
    milestones: splitRows(site.milestones),
    accommodations: splitRows(site.accommodations),
    registryLinks: splitRows(site.registryLinks),
    faq: splitRows(site.faq),
    contacts: splitRows(site.contacts),
  };
}

const optional = (value: string | null | undefined): string | null => value?.trim() || null;

/** The rest of the site as the API takes it, for the rows of each list that are not blank. */
function siteValueOf(site: SiteFormValues, lists: FormLists): CeremonyInvitationSite {
  return {
    calendar: site.calendar,
    style: site.style,
    intro: optional(site.intro),
    quote: { text: optional(site.quoteText), source: optional(site.quoteSource) },
    groom: {
      photoUrl: optional(site.groomPhotoUrl),
      parents: optional(site.groomParents),
      about: optional(site.groomAbout),
    },
    bride: {
      photoUrl: optional(site.bridePhotoUrl),
      parents: optional(site.brideParents),
      about: optional(site.brideAbout),
    },
    story: {
      title: optional(site.storyTitle),
      intro: optional(site.storyIntro),
      milestones: lists.milestones.kept.map((milestone) => ({
        date: optional(milestone.date),
        title: milestone.title,
        text: optional(milestone.text),
      })),
    },
    dressCode: {
      note: optional(site.dressCodeNote),
      // Only whole colour codes belong in the palette; anything else the state may briefly hold
      // is left out, so saving can never fail over a half-entered colour.
      colors: site.dressCodeColors.filter(
        (color): color is string => typeof color === 'string' && color.trim() !== '',
      ),
    },
    travel: {
      directions: optional(site.directions),
      parking: optional(site.parking),
      accommodations: lists.accommodations.kept.map((place) => ({
        name: place.name,
        address: optional(place.address),
        phone: optional(place.phone),
        note: optional(place.note),
      })),
    },
    gifts: {
      intro: optional(site.giftsIntro),
      note: optional(site.giftsNote),
      links: lists.registryLinks.kept.map((link) => ({ label: link.label, url: link.url })),
    },
    faq: lists.faq.kept.map((item) => ({ question: item.question, answer: item.answer })),
    contacts: lists.contacts.kept.map((person) => ({
      name: person.name,
      role: optional(person.role),
      phone: optional(person.phone),
      email: optional(person.email),
    })),
    hashtag: optional(site.hashtag),
    rsvp: {
      enabled: site.rsvpEnabled,
      deadline: optional(site.rsvpDeadline),
      note: optional(site.rsvpNote),
    },
    features: {
      countdown: site.showCountdown,
      wishes: site.showWishes,
      map: site.showMap,
      share: site.showShare,
    },
    cover: { enabled: site.coverEnabled, guestName: optional(site.coverGuestName) },
  };
}

/** The celebrations besides the ceremony as the API takes them, without the blank rows. */
function eventValuesOf(lists: FormLists): NonNullable<CreateCeremonyInvitationInput['events']> {
  return lists.events.kept.map((event) => ({
    id: event.id,
    type: event.type,
    name: event.name,
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime || undefined,
    venueName: event.venueName || undefined,
    venueAddress: event.venueAddress || undefined,
    venueMapsUrl: event.venueMapsUrl || undefined,
    dressCode: event.dressCode || undefined,
    note: event.note || undefined,
  }));
}

/** The site as it is sent to the API: blank fields read as left out, and blank rows are dropped. */
export function siteOfForm(site: SiteFormValues): CeremonyInvitationSite {
  return siteValueOf(site, splitLists(site, []));
}

/** Each list as it is named in what is sent to the API, and where its rows are in the form. */
const LISTS: { sent: string; form: string; rows: keyof FormLists }[] = [
  { sent: 'events', form: 'events', rows: 'events' },
  { sent: 'site.story.milestones', form: 'site.milestones', rows: 'milestones' },
  { sent: 'site.travel.accommodations', form: 'site.accommodations', rows: 'accommodations' },
  { sent: 'site.gifts.links', form: 'site.registryLinks', rows: 'registryLinks' },
  { sent: 'site.faq', form: 'site.faq', rows: 'faq' },
  { sent: 'site.contacts', form: 'site.contacts', rows: 'contacts' },
];

/** Where a field of the site is in the form, by where it is in what is sent. */
const FIELDS: Record<string, string> = {
  'site.groom.parents': 'site.groomParents',
  'site.groom.about': 'site.groomAbout',
  'site.groom.photoUrl': 'site.groomPhotoUrl',
  'site.bride.parents': 'site.brideParents',
  'site.bride.about': 'site.brideAbout',
  'site.bride.photoUrl': 'site.bridePhotoUrl',
  'site.quote.text': 'site.quoteText',
  'site.quote.source': 'site.quoteSource',
  'site.story.title': 'site.storyTitle',
  'site.story.intro': 'site.storyIntro',
  'site.travel.directions': 'site.directions',
  'site.travel.parking': 'site.parking',
  'site.gifts.intro': 'site.giftsIntro',
  'site.gifts.note': 'site.giftsNote',
  'site.rsvp.deadline': 'site.rsvpDeadline',
  'site.rsvp.note': 'site.rsvpNote',
  'site.cover.guestName': 'site.coverGuestName',
};

/**
 * Brings a message's path from what was sent back to the field of the form it is about. With the
 * form's lists, a row's place in the form is restored; without them, as for a message of the API,
 * the rows are taken to be in the order they were sent.
 */
function toFormPath(sentPath: string, lists: FormLists | null): string {
  for (const list of LISTS) {
    const prefix = `${list.sent}.`;
    if (sentPath.startsWith(prefix)) {
      const [index, ...rest] = sentPath.slice(prefix.length).split('.');
      const place = lists ? lists[list.rows].places[Number(index)] : undefined;
      return [list.form, place ?? index, ...rest].join('.');
    }
  }
  if (sentPath.startsWith('site.dressCode.colors.')) {
    return sentPath.replace('site.dressCode.colors.', 'site.dressCodeColors.');
  }
  return FIELDS[sentPath] ?? sentPath;
}

/** The value a path points at inside the form, or undefined when there is nothing there. */
function valueAtPath(form: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (value === null || typeof value !== 'object') {
      return undefined;
    }
    return (value as Record<string, unknown>)[key];
  }, form);
}

/** A message about a field, in words the reader can act on. */
function messageFor(path: string, value: unknown, code: string, t: Dictionary): string {
  if (path === 'colors' || path.startsWith('colors.') || path.startsWith('site.dressCodeColors.')) {
    return t.create.invalidColor;
  }
  if (path === 'gallery') {
    return t.create.galleryTwice;
  }
  if (path.endsWith('photoUrl') || /^gallery\.\d+\.url$/.test(path)) {
    return t.create.galleryUploadFailed;
  }
  if (path.endsWith('.url')) {
    return t.create.invalidUrl;
  }
  if (path.endsWith('.email')) {
    return t.create.invalidEmail;
  }
  if (path.endsWith('endTime')) {
    return t.create.invalidEventTime;
  }
  if (path.endsWith('venueMapsUrl')) {
    return code === 'too_big' ? t.create.tooLong : t.create.invalidMapsUrl;
  }
  if (value === '' || value === undefined || value === null) {
    return t.create.required;
  }
  if (code === 'too_big') {
    return t.create.tooLong;
  }
  const field = path.split('.').pop() ?? path;
  if (field === 'date' || path === 'ceremonyDate' || path === 'site.rsvpDeadline') {
    return t.create.invalidDate;
  }
  if (field === 'startTime' || path === 'ceremonyTime') {
    return t.create.invalidTime;
  }
  return t.create.required;
}

/** Runs the same schema the API uses, and turns its findings into messages the reader can act on. */
export function validate(form: FormValues, t: Dictionary): Validation {
  const wantsNoMusic = form.musicPreset === 'none' || (!form.musicPreset && !form.musicUrl);
  const lists = splitLists(form.site, form.events);
  const candidate = {
    ...form,
    events: eventValuesOf(lists),
    // The gallery is sent as the photos' addresses; the API has their records.
    gallery: form.gallery.map((photo) => ({ url: photo.url })),
    site: siteValueOf(form.site, lists),
    musicPreset: wantsNoMusic ? undefined : form.musicPreset,
    musicTitle: wantsNoMusic || !form.musicTitle?.trim() ? undefined : form.musicTitle,
    musicUrl:
      wantsNoMusic || form.musicPreset !== 'custom' || !form.musicUrl?.trim()
        ? undefined
        : form.musicUrl,
    timeZone: PLATFORM_DEFAULTS.TIMEZONE,
  };
  if (candidate.musicPreset === undefined) delete candidate.musicPreset;
  if (candidate.musicTitle === undefined) delete candidate.musicTitle;
  if (candidate.musicUrl === undefined) delete candidate.musicUrl;

  const parsed = createCeremonyInvitationSchema.safeParse(candidate);
  if (parsed.success) {
    return { ok: true, values: parsed.data };
  }

  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const sentPath = issue.path.join('.');
    const field = sentPath.startsWith('colors.') ? 'colors' : toFormPath(sentPath, lists);
    errors[field] = messageFor(field, valueAtPath(form, field), issue.code, t);
  }
  return { ok: false, errors };
}

/**
 * Checks a chosen photo by the same limits the API applies, so the couple hears of a problem
 * here instead of after waiting for an upload. Returns the message, or undefined for a good photo.
 */
export function validatePhoto(photo: File | undefined, t: Dictionary): string | undefined {
  if (!photo) {
    return undefined;
  }
  if (photo.size > COUPLE_PHOTO_LIMITS.MAX_BYTES) {
    return t.create.photoTooLarge;
  }
  if (!COUPLE_PHOTO_LIMITS.CONTENT_TYPES.some((type) => type === photo.type)) {
    return t.create.photoNotImage;
  }
  return undefined;
}

/** A message for an error the API reports, should anything get past the form. */
function messageForApiError(path: string, t: Dictionary): string {
  if (path === 'colors' || path.startsWith('colors.') || path.includes('dressCode.colors')) {
    return t.create.invalidColor;
  }
  if (path.endsWith('photoUrl') || /^gallery\.\d+\.url$/.test(path)) {
    return t.create.galleryUploadFailed;
  }
  if (path.endsWith('.url')) {
    return t.create.invalidUrl;
  }
  if (path.endsWith('.email')) {
    return t.create.invalidEmail;
  }
  switch (path) {
    case 'ceremonyDate':
      return t.create.invalidDate;
    case 'venueMapsUrl':
      return t.create.invalidMapsUrl;
    case 'photo':
      return t.create.photoNotImage;
    default:
      return t.create.required;
  }
}

/** Messages for the errors the API reports, keyed by the field of the form they are about. */
export function errorsFromApi(error: unknown, t: Dictionary): Record<string, string> {
  if (!(error instanceof ApiError)) {
    return {};
  }
  // A photo that is too large is cut off while it is still arriving, before the API can name
  // the field, so the status alone has to say what happened.
  if (error.status === 413) {
    return { photo: t.create.photoTooLarge };
  }

  const errors: Record<string, string> = {};
  for (const issue of error.fieldErrors() ?? []) {
    const field = issue.path.startsWith('colors.') ? 'colors' : toFormPath(issue.path, null);
    errors[field] = messageForApiError(issue.path, t);
  }
  return errors;
}

/** Puts a changed row in place, leaving the list itself and the other rows as they were. */
export function patchAt<T extends object>(rows: T[], index: number, patch: Partial<T>): T[] {
  return rows.map((row, at) => (at === index ? { ...row, ...patch } : row));
}

/**
 * Puts a changed colour code in place. The palette is a list of plain strings, so the row
 * merge used for object rows must not be applied to it: spreading a string turns it into an
 * object, and the colour would be lost on save.
 */
export function patchColorAt(colors: string[], index: number, color: string): string[] {
  return colors.map((current, at) => (at === index ? color : current));
}

/** Takes a row out of a list. */
export function removeAt<T>(rows: T[], index: number): T[] {
  return rows.filter((_, at) => at !== index);
}

/** The moment of a wall-clock date and time in Addis Ababa, or the instant to fall back on. */
function zonedOr(date: string, time: string, fallback: string): string {
  const candidate = new Date(`${date}T${time}:00+03:00`);
  return Number.isNaN(candidate.getTime()) ? fallback : candidate.toISOString();
}

/**
 * The invitation as the guest will see it, built from what is in the form so far. A celebration
 * whose date or time is not filled in yet is left out until it is.
 */
export function previewInvitation(
  form: FormValues,
  options: { photoUrl: string | null; startsAt: string; timeZone: string },
): CeremonyInvitation {
  const lists = splitLists(form.site, form.events);
  const site = siteValueOf(form.site, lists);
  const text = dictionaryFor(form.language).invitation.eventTypes;
  const names = [form.groomName.trim(), form.brideName.trim()].filter(Boolean);
  const venueAddress = optional(form.venueAddress);
  const mapsUrl = optional(form.venueMapsUrl);
  const venueName = optional(form.venueName);

  const otherEvents: CeremonyEvent[] = lists.events.kept.flatMap((event, index) => {
    if (!event.date || !event.startTime) {
      return [];
    }
    return [
      {
        id: event.id ?? `preview-event-${index}`,
        type: event.type,
        name: event.name || text[event.type],
        startsAt: zonedOr(event.date, event.startTime, options.startsAt),
        endsAt: event.endTime ? zonedOr(event.date, event.endTime, options.startsAt) : null,
        venueName: optional(event.venueName),
        venueAddress: optional(event.venueAddress),
        mapsUrl: optional(event.venueMapsUrl),
        latitude: null,
        longitude: null,
        dressCode: optional(event.dressCode),
        note: optional(event.note),
      },
    ];
  });

  return {
    id: 'preview',
    organizationSlug: 'preview',
    slug: 'preview',
    title: names.join(' & '),
    groomName: form.groomName.trim(),
    brideName: form.brideName.trim(),
    photoUrl: options.photoUrl,
    message: optional(form.message),
    language: form.language,
    timeZone: options.timeZone,
    colors: form.colors,
    ceremony: {
      startsAt: options.startsAt,
      venueName: form.venueName.trim(),
      venueAddress,
      mapsUrl,
      latitude: null,
      longitude: null,
    },
    events: [
      {
        id: 'preview-ceremony',
        type: 'ceremony',
        name: text.ceremony,
        startsAt: options.startsAt,
        endsAt: null,
        venueName,
        venueAddress,
        mapsUrl,
        latitude: null,
        longitude: null,
        dressCode: null,
        note: null,
      },
      ...otherEvents,
    ],
    gallery: form.gallery,
    site,
    createdAt: new Date().toISOString(),
  };
}
