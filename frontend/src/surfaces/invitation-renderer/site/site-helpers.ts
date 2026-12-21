import type { CSSProperties } from 'react';
import {
  DEFAULT_INVITATION_SITE,
  resolveInvitationSitePalette,
  type CeremonyEvent,
  type CeremonyInvitation,
  type CeremonyInvitationSite,
  type InvitationCardColors,
} from '@wedora/shared';
import type { Dictionary } from '../../../i18n/locale';

/** The sections of the invitation site, in the order a guest reads them. */
export type SiteSectionId =
  | 'intro'
  | 'when'
  | 'story'
  | 'couple'
  | 'schedule'
  | 'venue'
  | 'gallery'
  | 'dress-code'
  | 'stay'
  | 'gifts'
  | 'faq'
  | 'rsvp'
  | 'wishes'
  | 'contact';

/** The background a section is shown on. They follow each other so the page keeps a rhythm. */
export type SectionTone = 'plain' | 'surface' | 'band' | 'accent';

export interface SiteSectionDef {
  id: SiteSectionId;
  /** Where the section's name is in the invitation dictionary. */
  label: keyof Dictionary['invitation']['sections'];
  tone: SectionTone;
  /** Whether the section has a place in the bar at the top. */
  inNav: boolean;
}

const SECTION_ORDER: SiteSectionDef[] = [
  { id: 'intro', label: 'story', tone: 'plain', inNav: false },
  { id: 'when', label: 'when', tone: 'band', inNav: true },
  { id: 'story', label: 'story', tone: 'plain', inNav: true },
  { id: 'couple', label: 'couple', tone: 'surface', inNav: false },
  { id: 'schedule', label: 'schedule', tone: 'accent', inNav: true },
  { id: 'venue', label: 'venue', tone: 'surface', inNav: true },
  { id: 'gallery', label: 'gallery', tone: 'plain', inNav: true },
  { id: 'dress-code', label: 'dressCode', tone: 'accent', inNav: false },
  { id: 'stay', label: 'stay', tone: 'plain', inNav: false },
  { id: 'gifts', label: 'gifts', tone: 'surface', inNav: false },
  { id: 'faq', label: 'faq', tone: 'plain', inNav: false },
  { id: 'rsvp', label: 'rsvp', tone: 'band', inNav: true },
  { id: 'wishes', label: 'wishes', tone: 'plain', inNav: true },
  { id: 'contact', label: 'contact', tone: 'surface', inNav: false },
];

/** Joins the class names that are set, leaving out the ones that are not. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** The classes of one of the site's buttons: filled, outlined, or only a border. */
export function buttonClass(variant: 'solid' | 'ghost' | 'outline' = 'solid'): string {
  return cx('site-btn', `site-btn--${variant}`);
}

/** The site of an invitation, with the defaults filled in for one saved before the site existed. */
export function siteOf(invitation: Pick<CeremonyInvitation, 'site'>): CeremonyInvitationSite {
  return invitation.site ?? DEFAULT_INVITATION_SITE;
}

function hasProfile(profile: CeremonyPersonProfileLike): boolean {
  return Boolean(profile.photoUrl || profile.parents || profile.about);
}

interface CeremonyPersonProfileLike {
  photoUrl: string | null;
  parents: string | null;
  about: string | null;
}

/**
 * The sections that have something to show, in reading order. A section the couple left empty is
 * left out, so an invitation never shows an empty box.
 */
export function visibleSections(
  invitation: Pick<CeremonyInvitation, 'events' | 'gallery' | 'site'>,
): SiteSectionDef[] {
  const site = siteOf(invitation);
  const { events, gallery } = invitation;

  return SECTION_ORDER.filter((section) => {
    switch (section.id) {
      case 'story':
        return site.story.milestones.length > 0;
      case 'couple':
        return hasProfile(site.groom) || hasProfile(site.bride);
      case 'schedule':
        return events.length > 1;
      case 'gallery':
        return gallery.length > 0;
      case 'dress-code':
        return Boolean(site.dressCode.note) || site.dressCode.colors.length > 0;
      case 'stay':
        return site.travel.accommodations.length > 0;
      case 'gifts':
        return Boolean(site.gifts.note) || Boolean(site.gifts.intro) || site.gifts.links.length > 0;
      case 'faq':
        return site.faq.length > 0;
      case 'rsvp':
        return site.rsvp.enabled;
      case 'wishes':
        return site.features.wishes;
      case 'contact':
        return site.contacts.length > 0;
      default:
        return true;
    }
  });
}

const DATE_LOCALES: Record<string, string> = { en: 'en-GB', am: 'am-ET', om: 'om-ET' };

export interface CeremonyDateParts {
  weekday: string;
  day: string;
  month: string;
  year: string;
  time: string;
}

/** The ceremony's date and time in their parts, in the wedding's time zone and language. */
export function ceremonyDateParts(
  startsAt: string,
  timeZone: string,
  language: string,
): CeremonyDateParts {
  const parts = new Intl.DateTimeFormat(DATE_LOCALES[language] ?? language, {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).formatToParts(new Date(startsAt));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    weekday: read('weekday'),
    day: read('day'),
    month: read('month'),
    year: read('year'),
    time: `${read('hour')}:${read('minute')}`,
  };
}

/** The date and time of an instant on one line, such as "Saturday, 9 January 2027" and "10:00". */
export function formatLongDate(iso: string, timeZone: string, language: string): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[language] ?? language, {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatShortTime(iso: string, timeZone: string, language: string): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[language] ?? language, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** A short, numeral-first date for the cover of the invitation, such as "09 · 01 · 2027". */
export function formatNumericDate(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${read('day')} · ${read('month')} · ${read('year')}`;
}

export interface CountdownParts {
  /** True once the moment has passed. */
  passed: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function countdownParts(targetIso: string, nowMs: number): CountdownParts {
  const remaining = Date.parse(targetIso) - nowMs;
  if (!(remaining > 0)) {
    return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const seconds = Math.floor(remaining / 1000);
  return {
    passed: false,
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

/** Whether the moment is in the past at the given time. */
export function hasPassed(iso: string | null, nowMs: number = Date.now()): boolean {
  return Boolean(iso) && Date.parse(iso!) <= nowMs;
}

/** How far a time zone is ahead of UTC at an instant, in milliseconds. */
function zoneOffsetMs(timeZone: string, instant: number): number {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(new Date(instant));
  } catch {
    // A time zone the browser does not know is read as UTC, which still gives the right day mostly.
    return 0;
  }
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(
    read('year'),
    read('month') - 1,
    read('day'),
    read('hour'),
    read('minute'),
    read('second'),
  );
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The last second of a day where the wedding happens. The day is a date, such as 2027-01-09. */
function endOfDay(isoDate: string, timeZone: string): number {
  // The wall-clock time read as if it were UTC, corrected twice for the zone's offset: the second
  // pass with the offset as it is at the first estimate, which holds unless the clocks change
  // within that day.
  const wall = Date.parse(`${isoDate}T23:59:59Z`);
  return wall - zoneOffsetMs(timeZone, wall - zoneOffsetMs(timeZone, wall));
}

/**
 * True once the day a deadline names is over where the wedding happens, which is when the couple
 * meant. The deadline is a date, such as 2027-01-09.
 */
export function isPastDay(
  isoDate: string | null,
  nowMs: number = Date.now(),
  timeZone: string = 'UTC',
): boolean {
  if (!isoDate) {
    return false;
  }
  return endOfDay(isoDate, timeZone) < nowMs;
}

/** The first letters of the first two words of a name, for the mark beside a wish. */
export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('');
  return letters || '♥';
}

/** The name of a kind of celebration, in the language of the invitation. */
export function eventTypeName(type: CeremonyEvent['type'], t: Dictionary): string {
  return t.invitation.eventTypes[type] ?? t.invitation.eventTypes.other;
}

/** The initial letters of the couple's names, such as "A & A". */
export function coupleInitials(groomName: string, brideName: string): string {
  const letter = (name: string) => Array.from(name.trim())[0] ?? '';
  const groom = letter(groomName);
  const bride = letter(brideName);
  if (!groom && !bride) {
    return '';
  }
  return `${groom} & ${bride}`;
}

/**
 * The couple's colors as the stylesheet reads them. The four the card used are kept under their
 * old names; the rest are what an entire page needs, such as text that reads on the accent.
 */
export function siteStyleVariables(colors: InvitationCardColors | null | undefined): CSSProperties {
  const palette = resolveInvitationSitePalette(colors);
  return {
    '--color-card': palette.cardColor,
    '--color-accent': palette.accentColor,
    '--color-ink': palette.textColor,
    '--color-muted': palette.mutedColor,
    '--site-bg': palette.pageBackground,
    '--site-surface': palette.cardColor,
    '--site-ink': palette.textColor,
    '--site-muted': palette.mutedColor,
    '--site-accent': palette.accentColor,
    '--site-on-accent': palette.onAccent,
    '--site-soft': palette.softAccent,
    '--site-line': palette.lineColor,
    '--site-band': palette.bandColor,
    '--site-on-band': palette.onBand,
    '--site-shade': palette.shadeColor,
  } as CSSProperties;
}
