// en-GB gives "Saturday, 9 January 2027": the day before the month, as dates are written in Ethiopia.
const DATE_LOCALES: Record<string, string> = { en: 'en-GB', am: 'am-ET' };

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
