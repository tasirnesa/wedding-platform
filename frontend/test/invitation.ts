import type { CeremonyInvitation } from '@wedora/shared';

/** An invitation as the API returns it: a ceremony at 10:00 on 9 January 2027 in Addis Ababa. */
export const invitation: CeremonyInvitation = {
  id: 'wedding-1',
  organizationSlug: 'demo',
  slug: 'abebe-aster-abc234',
  title: 'Abebe & Aster',
  groomName: 'Abebe',
  brideName: 'Aster',
  message: null,
  language: 'en',
  timeZone: 'Africa/Addis_Ababa',
  ceremony: {
    startsAt: '2027-01-09T07:00:00.000Z',
    venueName: 'St. Mary Church',
    venueAddress: null,
  },
  createdAt: '2026-12-12T10:00:00.000Z',
};
