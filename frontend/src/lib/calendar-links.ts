import type { CeremonyEvent, CeremonyInvitation } from '@wedora/shared';

/** How long the ceremony is taken to last, when nothing says when it ends. */
const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

/** The one moment a calendar entry is about: when it starts and when it ends. */
export interface CalendarEvent {
  title: string;
  startsAt: string;
  endsAt: string;
  location?: string | null;
  description?: string | null;
}

/** Everything an invitation asks a guest to put in their calendar, in order. */
export function calendarEvents(invitation: CeremonyInvitation): CalendarEvent[] {
  const address = invitation.ceremony.venueAddress;
  const where = [invitation.ceremony.venueName, address].filter(Boolean).join(', ');

  // The ceremony on its own is the invitation's own moment; with other events, the whole day is.
  if (invitation.events.length <= 1) {
    return [
      {
        title: invitation.title,
        startsAt: invitation.ceremony.startsAt,
        endsAt: new Date(
          Date.parse(invitation.ceremony.startsAt) + DEFAULT_DURATION_MS,
        ).toISOString(),
        location: where || null,
        description: invitation.message,
      },
    ];
  }

  return invitation.events.map((event) => ({
    title: `${invitation.title}: ${event.name}`,
    startsAt: event.startsAt,
    endsAt:
      event.endsAt ?? new Date(Date.parse(event.startsAt) + DEFAULT_DURATION_MS).toISOString(),
    location: [event.venueName, event.venueAddress].filter(Boolean).join(', ') || null,
    description: event.note,
  }));
}

function inUtc(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** A Google Calendar link that opens the event, ready to be saved. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${inUtc(event.startsAt)}/${inUtc(event.endsAt)}`,
    location: event.location ?? '',
    details: event.description ?? '',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** An Outlook link that opens the event, ready to be saved. */
export function outlookCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'add',
    subject: event.title,
    startdt: inUtc(event.startsAt),
    enddt: inUtc(event.endsAt),
    location: event.location ?? '',
    body: event.description ?? '',
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params}`;
}

/**
 * The text of a calendar file (.ics) holding every event, which any calendar app can open.
 * Lines are folded and characters escaped the way the format asks for.
 */
export function calendarFileContent(events: CalendarEvent[]): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WEDORA//Wedding Invitation//EN'];
  const stamp = inUtc(new Date().toISOString());

  for (const event of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${inUtc(event.startsAt)}-${encodeURIComponent(event.title)}@wedora`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${inUtc(event.startsAt)}`,
      `DTEND:${inUtc(event.endsAt)}`,
      fold(`SUMMARY:${escape(event.title)}`),
    );
    if (event.location) {
      lines.push(fold(`LOCATION:${escape(event.location)}`));
    }
    if (event.description) {
      lines.push(fold(`DESCRIPTION:${escape(event.description)}`));
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/** A character is escaped, a line that is too long is continued on the next one. */
function escape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function fold(line: string): string {
  // A line of a calendar file holds at most 75 characters; the rest follows after a space.
  const characters = Array.from(line);
  if (characters.length <= 75) {
    return line;
  }
  const first = characters.slice(0, 75).join('');
  const rest = characters.slice(75).join('');
  return `${first}\r\n ${fold(rest)}`;
}

/** Offers a calendar file to be saved, under a name that says what it is. */
export function downloadCalendarFile(invitation: CeremonyInvitation): void {
  const content = calendarFileContent(calendarEvents(invitation));
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileSafeName(invitation.title)}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The browser may not have started reading the file yet; give it a moment before letting go.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileSafeName(name: string): string {
  const cleaned = name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'wedding';
}

/** A Google Maps link for the way from wherever the guest is to the venue. */
export function directionsUrl(
  invitation: Pick<CeremonyInvitation, 'ceremony'>,
  event?: Pick<CeremonyEvent, 'venueName' | 'venueAddress' | 'mapsUrl' | 'latitude' | 'longitude'>,
): string | null {
  const target = event ?? invitation.ceremony;
  const hasPin = target.latitude != null && target.longitude != null;
  const destination = hasPin
    ? `${target.latitude},${target.longitude}`
    : [target.venueName, target.venueAddress].filter(Boolean).join(', ');
  if (!destination) {
    return null;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
