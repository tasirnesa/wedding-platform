import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INVITATION_COLORS,
  DEFAULT_INVITATION_SITE,
  type CeremonyInvitation,
} from '@wedora/shared';
import en from '../../../i18n/en/common.json';
import { fullInvitation, invitation, melseEvent } from '../../../../test/invitation';
import {
  buttonClass,
  ceremonyDateParts,
  countdownParts,
  coupleInitials,
  cx,
  eventTypeName,
  formatNumericDate,
  hasPassed,
  initialsOf,
  isPastDay,
  siteOf,
  siteStyleVariables,
  visibleSections,
} from './site-helpers';

/** The sections that have something to show, by name. */
function shown(value: CeremonyInvitation): string[] {
  return visibleSections(value).map((section) => section.id);
}

describe('visibleSections', () => {
  it('shows the parts every invitation has, and leaves out the ones that are empty', () => {
    // The words of the invitation, the day, the place and the guest book need nothing written.
    expect(shown(invitation)).toEqual(['intro', 'when', 'venue', 'wishes']);
  });

  it('reads an invitation saved before the site existed as one with nothing added', () => {
    expect(shown({ ...invitation, site: null })).toEqual(['intro', 'when', 'venue', 'wishes']);
    expect(siteOf({ site: null })).toBe(DEFAULT_INVITATION_SITE);
  });

  it('shows every part the couple filled in, in the order a guest reads them', () => {
    expect(shown(fullInvitation)).toEqual([
      'intro',
      'when',
      'story',
      'couple',
      'schedule',
      'venue',
      'gallery',
      'dress-code',
      'stay',
      'gifts',
      'faq',
      'rsvp',
      'wishes',
      'contact',
    ]);
  });

  it('shows the programme only when there is more than the ceremony', () => {
    expect(shown({ ...invitation, events: [...invitation.events, melseEvent] })).toContain(
      'schedule',
    );
  });

  it('leaves out the parts the couple switched off', () => {
    const site = {
      ...DEFAULT_INVITATION_SITE,
      gifts: { intro: null, note: 'Your presence is enough.', links: [] },
      features: { countdown: false, wishes: false, map: false, share: false },
    };

    const sections = shown({ ...invitation, site });

    // The day still has its place and time, the place is still named; only the map goes.
    expect(sections).toContain('when');
    expect(sections).toContain('venue');
    expect(sections).toContain('gifts');
    expect(sections).not.toContain('wishes');
    expect(sections).not.toContain('rsvp');
  });
});

describe('countdownParts', () => {
  const ceremony = '2027-01-09T07:00:00.000Z';
  /** The instant a while before the ceremony. */
  const at = ({
    days = 0,
    hours = 0,
    minutes = 0,
    seconds = 0,
  }: {
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
  }) => Date.parse(ceremony) - (((days * 24 + hours) * 60 + minutes) * 60 + seconds) * 1000;

  it('counts the time left, in days, hours, minutes and seconds', () => {
    expect(countdownParts(ceremony, at({ days: 1, hours: 2, minutes: 3, seconds: 4 }))).toEqual({
      passed: false,
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
    });
    expect(countdownParts(ceremony, at({ seconds: 59 }))).toEqual({
      passed: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 59,
    });
  });

  it('says the moment has passed once it has', () => {
    const passed = { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
    expect(countdownParts(ceremony, Date.parse(ceremony) + 1000)).toEqual(passed);
    expect(countdownParts(ceremony, Date.parse('2027-06-01T00:00:00.000Z'))).toEqual(passed);
    // A date that cannot be read is taken as passed too, rather than counted to.
    expect(countdownParts('not a date', Date.parse(ceremony))).toEqual(passed);
  });
});

describe('hasPassed and isPastDay', () => {
  const noonAfter = Date.parse('2027-01-02T12:00:00.000Z');

  it('says whether a moment is in the past', () => {
    expect(hasPassed(null, noonAfter)).toBe(false);
    expect(hasPassed('2027-01-09T07:00:00.000Z', noonAfter)).toBe(false);
    expect(hasPassed('2027-01-01T07:00:00.000Z', noonAfter)).toBe(true);
  });

  it('says whether the day a deadline names is over', () => {
    expect(isPastDay(null, noonAfter)).toBe(false);
    expect(isPastDay('2027-01-01', noonAfter)).toBe(true);
    expect(isPastDay('2027-01-09', noonAfter)).toBe(false);
    // The deadline's own day still counts.
    expect(isPastDay('2027-01-01', Date.parse('2027-01-01T00:30:00.000Z'))).toBe(false);
  });

  it('ends the deadline’s day where the wedding happens, not where the guest is', () => {
    // Eleven at night on the deadline's day in Addis Ababa: still time to reply there.
    const eveningInAddis = Date.parse('2027-01-01T20:00:00.000Z');
    expect(isPastDay('2027-01-01', eveningInAddis, 'Africa/Addis_Ababa')).toBe(false);
    // One in the morning on the next day there, though it is still the afternoon of the day in Los Angeles.
    const nextMorningInAddis = Date.parse('2027-01-01T22:30:00.000Z');
    expect(isPastDay('2027-01-01', nextMorningInAddis, 'Africa/Addis_Ababa')).toBe(true);
    expect(isPastDay('2027-01-01', nextMorningInAddis, 'America/Los_Angeles')).toBe(false);
  });

  it('reads a time zone the browser does not know as UTC, rather than failing', () => {
    expect(isPastDay('2027-01-01', noonAfter, 'Not/AZone')).toBe(true);
  });
});

describe('names', () => {
  it('takes the first letters of a guest’s name for the mark beside a wish', () => {
    expect(initialsOf('Dawit Bekele')).toBe('DB');
    expect(initialsOf('  Dawit   Bekele  ')).toBe('DB');
    expect(initialsOf('አበበ ከበደ')).toBe('አከ');
    expect(initialsOf('Dawit')).toBe('D');
    expect(initialsOf('   ')).toBe('♥');
  });

  it('takes the first letters of the couple’s names for the mark of the invitation', () => {
    expect(coupleInitials('Abebe', 'Aster')).toBe('A & A');
    expect(coupleInitials('አበበ', 'አስተር')).toBe('አ & አ');
    expect(coupleInitials('', 'Aster')).toBe(' & A');
    expect(coupleInitials(' ', '')).toBe('');
  });

  it('names a kind of celebration in the language of the invitation', () => {
    expect(eventTypeName('melse', en)).toBe('Melse');
    expect(eventTypeName('ceremony', en)).toBe('Ceremony');
    expect(eventTypeName('party', en)).toBe('After party');
  });
});

describe('dates', () => {
  const ceremony = '2027-01-09T07:00:00.000Z';

  it('writes the ceremony’s date and time where it happens', () => {
    expect(ceremonyDateParts(ceremony, 'Africa/Addis_Ababa', 'en')).toEqual({
      weekday: 'Saturday',
      day: '9',
      month: 'January',
      year: '2027',
      time: '10:00',
    });
  });

  it('writes the date as numerals, in the wedding’s time zone', () => {
    expect(formatNumericDate(ceremony, 'Africa/Addis_Ababa')).toBe('09 · 01 · 2027');
    // The same instant is still the evening before in Los Angeles.
    expect(formatNumericDate(ceremony, 'America/Los_Angeles')).toBe('08 · 01 · 2027');
  });
});

describe('the colors of the site', () => {
  it('names the couple’s colors the way the stylesheet reads them', () => {
    const style = siteStyleVariables(DEFAULT_INVITATION_COLORS) as Record<string, string>;

    expect(style['--site-accent']).toBe(DEFAULT_INVITATION_COLORS.accentColor);
    expect(style['--site-ink']).toBe(DEFAULT_INVITATION_COLORS.textColor);
    expect(style['--site-surface']).toBe(DEFAULT_INVITATION_COLORS.cardColor);
    expect(style['--site-band']).toBe(DEFAULT_INVITATION_COLORS.textColor);
    expect(style['--site-on-band']).toBe(DEFAULT_INVITATION_COLORS.cardColor);
    // The four the card used are kept, so nothing that reads them is left behind.
    expect(style['--color-card']).toBe(DEFAULT_INVITATION_COLORS.cardColor);
    expect(style['--color-accent']).toBe(DEFAULT_INVITATION_COLORS.accentColor);
    expect(style['--color-ink']).toBe(DEFAULT_INVITATION_COLORS.textColor);
    expect(style['--color-muted']).toBeTruthy();
  });

  it('puts words on the accent in whichever of the couple’s colors reads better there', () => {
    const dark = siteStyleVariables({
      preset: 'custom',
      cardColor: '#0f3d2e',
      accentColor: '#d4af37',
      textColor: '#f8f4e8',
    }) as Record<string, string>;
    const light = siteStyleVariables({
      preset: 'custom',
      cardColor: '#ffffff',
      accentColor: '#1d4ed8',
      textColor: '#111111',
    }) as Record<string, string>;

    // A light accent on a dark card: the card's color reads on it. A dark accent: the text's.
    expect(dark['--site-on-accent']).toBe('#0f3d2e');
    expect(light['--site-on-accent']).toBe('#ffffff');
  });
});

describe('class names', () => {
  it('joins the classes that are set', () => {
    expect(cx('a', false, undefined, null, 'b')).toBe('a b');
    expect(cx()).toBe('');
  });

  it('names a button of the site by its kind', () => {
    expect(buttonClass()).toBe('site-btn site-btn--solid');
    expect(buttonClass('outline')).toBe('site-btn site-btn--outline');
  });
});
