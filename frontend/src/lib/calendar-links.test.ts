import { describe, expect, it, vi } from 'vitest';
import { fullInvitation, invitation } from '../../test/invitation';
import {
  calendarEvents,
  calendarFileContent,
  directionsUrl,
  downloadCalendarFile,
  googleCalendarUrl,
  outlookCalendarUrl,
} from './calendar-links';

describe('calendarEvents', () => {
  it('keeps the ceremony on its own, as the invitation’s own moment', () => {
    expect(calendarEvents(invitation)).toEqual([
      {
        title: 'Abebe & Aster',
        startsAt: '2027-01-09T07:00:00.000Z',
        // Taken to last two hours when nothing says when it ends.
        endsAt: '2027-01-09T09:00:00.000Z',
        location: 'St. Mary Church',
        description: null,
      },
    ]);
  });

  it('keeps every part of the day when there is more than the ceremony', () => {
    const events = calendarEvents(fullInvitation);

    expect(events.map((event) => event.title)).toEqual([
      'Abebe & Aster: Wedding Ceremony',
      'Abebe & Aster: Melse',
    ]);
    expect(events[1]).toEqual(
      expect.objectContaining({
        startsAt: '2027-01-09T10:00:00.000Z',
        endsAt: '2027-01-09T15:00:00.000Z',
        location: 'Meskel Square Hall, Addis Ababa',
        description: 'Lunch is served at one.',
      }),
    );
  });
});

describe('calendar service links', () => {
  const [ceremony] = calendarEvents(invitation);

  it('opens Google Calendar with the moment filled in', () => {
    const url = new URL(googleCalendarUrl(ceremony));

    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      action: 'TEMPLATE',
      text: 'Abebe & Aster',
      dates: '20270109T070000Z/20270109T090000Z',
      location: 'St. Mary Church',
      details: '',
    });
  });

  it('opens Outlook with the moment filled in', () => {
    const url = new URL(outlookCalendarUrl(ceremony));

    expect(url.origin + url.pathname).toBe('https://outlook.live.com/calendar/0/deeplink/compose');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      path: '/calendar/action/compose',
      rru: 'add',
      subject: 'Abebe & Aster',
      startdt: '20270109T070000Z',
      enddt: '20270109T090000Z',
      location: 'St. Mary Church',
      body: '',
    });
  });
});

describe('calendarFileContent', () => {
  it('writes a calendar file that any calendar app can open', () => {
    const content = calendarFileContent(calendarEvents(fullInvitation));

    expect(content.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(content.endsWith('END:VCALENDAR')).toBe(true);
    expect(content).toContain('VERSION:2.0\r\n');
    expect(content.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    // A colon in the text needs no escaping: only the comma, the semicolon and the line break do.
    expect(content).toContain('SUMMARY:Abebe & Aster: Melse\r\n');
    expect(content).toContain('DTSTART:20270109T100000Z\r\n');
    expect(content).toContain('DTEND:20270109T150000Z\r\n');
    expect(content).toContain('LOCATION:Meskel Square Hall\\, Addis Ababa\r\n');
  });

  it('escapes the characters the format reads as instructions', () => {
    const content = calendarFileContent([
      {
        title: 'A; B, C',
        startsAt: '2027-01-09T07:00:00.000Z',
        endsAt: '2027-01-09T09:00:00.000Z',
        description: 'First line\nSecond; line',
      },
    ]);

    expect(content).toContain('SUMMARY:A\\; B\\, C\r\n');
    expect(content).toContain('DESCRIPTION:First line\\nSecond\\; line\r\n');
  });

  it('continues a line that is too long on the next one', () => {
    const title = `Abebe & Aster: ${'a very long name for a celebration '.repeat(3)}`;
    const content = calendarFileContent([
      { title, startsAt: '2027-01-09T07:00:00.000Z', endsAt: '2027-01-09T09:00:00.000Z' },
    ]);
    const summary = content
      .split('\r\n')
      .filter((line) => line.startsWith('SUMMARY:') || line.startsWith(' '));

    // Every line holds at most 75 characters, and each continued one starts with a space.
    for (const line of summary) {
      expect(Array.from(line).length).toBeLessThanOrEqual(75);
    }
    expect(summary.slice(1).every((line) => line.startsWith(' '))).toBe(true);
    // Read back together, with the fold taken out, it is the title that was written.
    expect(
      summary[0] +
        summary
          .slice(1)
          .map((line) => line.slice(1))
          .join(''),
    ).toBe(`SUMMARY:${title}`);
  });
});

describe('directionsUrl', () => {
  it('leads to the place by its pin when there is one', () => {
    expect(
      directionsUrl({
        ceremony: {
          ...invitation.ceremony,
          latitude: 9.0192,
          longitude: 38.7525,
        },
      }),
    ).toBe('https://www.google.com/maps/dir/?api=1&destination=9.0192%2C38.7525');
  });

  it('leads to the place by its name and address otherwise', () => {
    expect(
      directionsUrl({
        ceremony: { ...invitation.ceremony, venueAddress: 'Bole Road' },
      }),
    ).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=St.%20Mary%20Church%2C%20Bole%20Road',
    );
  });

  it('has nowhere to lead when nothing says where the place is', () => {
    expect(directionsUrl({ ceremony: { ...invitation.ceremony, venueName: '' } })).toBeNull();
  });
});

describe('downloadCalendarFile', () => {
  it('offers the file under the name of the couple', () => {
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    const createObjectUrl = vi.fn().mockReturnValue('blob:calendar');
    URL.createObjectURL = createObjectUrl;

    downloadCalendarFile(invitation);

    expect(downloads).toEqual(['Abebe-Aster.ics']);
    expect(createObjectUrl).toHaveBeenCalled();
    // Nothing is left behind in the page once the file is on its way.
    expect(document.querySelector('a[download]')).toBeNull();
    vi.restoreAllMocks();
  });
});
