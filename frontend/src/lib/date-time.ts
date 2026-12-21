// en-GB gives "Saturday, 9 January 2027": the day before the month, as dates are written in Ethiopia.
const DATE_LOCALES: Record<string, string> = { en: 'en-GB', am: 'am-ET', om: 'om-ET' };

export function formatCeremonyDate(iso: string, timeZone: string, language: string): string {
  return new Intl.DateTimeFormat(localeTag(language), {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

// No time zone name: it transliterates awkwardly into Amharic, and guests are in the same zone.
export function formatCeremonyTime(iso: string, timeZone: string, language: string): string {
  return new Intl.DateTimeFormat(localeTag(language), {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

function localeTag(language: string): string {
  return DATE_LOCALES[language] ?? language;
}

/** Formats an ISO instant as YYYY-MM-DD in the given time zone for `<input type="date">`. */
export function formatDateInputValue(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Formats an ISO instant as HH:mm in 24-hour time in the given time zone for `<input type="time">`. */
export function formatTimeInputValue(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('hour').padStart(2, '0')}:${get('minute').padStart(2, '0')}`;
}
