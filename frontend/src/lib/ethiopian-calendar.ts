import type { SupportedLocale } from '@wedora/shared';

export type CalendarMode = 'gregorian' | 'ethiopian';

export interface EthiopianDateParts {
  year: number;
  month: number; // 1..13 (13 = Pagume)
  day: number;
}

const ETHIOPIAN_MONTHS_EN = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miazia',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const;

const ETHIOPIAN_MONTHS_AM = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
] as const;

const WEEKDAYS_AM = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'] as const;
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const DEFAULT_TZ = 'Africa/Addis_Ababa';

function zonedParts(isoOrDate: string, timeZone: string) {
  const date = new Date(isoOrDate);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(date);

  const getNum = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const weekdayShort = parts.find((p) => p.type === 'weekday')?.value ?? 'Sat';
  const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekdayShort);

  return {
    year: getNum('year'),
    month: getNum('month'),
    day: getNum('day'),
    hour: parts.find((p) => p.type === 'hour')?.value ?? '00',
    minute: parts.find((p) => p.type === 'minute')?.value ?? '00',
    weekdayIndex: weekdayIndex >= 0 ? weekdayIndex : 0,
  };
}

/** Gregorian calendar date to Julian Day Number (integer day count). */
function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/** Converts a Gregorian date (year, month, day) into Ethiopian calendar parts. */
export function gregorianToEthiopian(year: number, month: number, day: number): EthiopianDateParts {
  const jdn = gregorianToJdn(year, month, day);
  // JDN 1723856 corresponds to the 4-year cycle origin in the standard Ethiopic/Coptic algorithm.
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const etYear =
    4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const etMonth = Math.floor(n / 30) + 1;
  const etDay = (n % 30) + 1;
  return { year: etYear, month: etMonth, day: etDay };
}

export function formatGregorianDate(
  iso: string,
  locale: SupportedLocale,
  timeZone = DEFAULT_TZ,
): string {
  return new Intl.DateTimeFormat(locale === 'am' ? 'am-ET' : 'en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatEthiopianDate(
  iso: string,
  locale: SupportedLocale,
  timeZone = DEFAULT_TZ,
): string {
  const zoned = zonedParts(iso, timeZone);
  const et = gregorianToEthiopian(zoned.year, zoned.month, zoned.day);
  const monthName =
    locale === 'am'
      ? (ETHIOPIAN_MONTHS_AM[et.month - 1] ?? '')
      : (ETHIOPIAN_MONTHS_EN[et.month - 1] ?? '');
  if (locale === 'am') {
    return `${monthName} ${et.day}፣ ${et.year} ዓ.ም`;
  }
  return `${monthName} ${et.day}, ${et.year} EC`;
}

export function formatCalendarDate(
  iso: string,
  calendar: CalendarMode,
  locale: SupportedLocale,
  timeZone = DEFAULT_TZ,
): string {
  return calendar === 'ethiopian'
    ? formatEthiopianDate(iso, locale, timeZone)
    : formatGregorianDate(iso, locale, timeZone);
}

export function formatZonedTime(
  iso: string,
  locale: SupportedLocale,
  timeZone = DEFAULT_TZ,
): string {
  return new Intl.DateTimeFormat(locale === 'am' ? 'am-ET' : 'en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatCalendarDateTime(
  iso: string,
  calendar: CalendarMode,
  locale: SupportedLocale,
  timeZone = DEFAULT_TZ,
): string {
  const zoned = zonedParts(iso, timeZone);
  const weekday =
    locale === 'am' ? WEEKDAYS_AM[zoned.weekdayIndex] : WEEKDAYS_EN[zoned.weekdayIndex];
  const datePart = formatCalendarDate(iso, calendar, locale, timeZone);
  const timePart = formatZonedTime(iso, locale, timeZone);
  return `${weekday}, ${datePart} · ${timePart}`;
}
