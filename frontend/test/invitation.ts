import {
  DEFAULT_INVITATION_COLORS,
  DEFAULT_INVITATION_SITE,
  type CeremonyEvent,
  type CeremonyInvitation,
  type CeremonyInvitationSite,
  type CeremonyPhoto,
} from '@wedora/shared';

const startsAt = '2027-01-09T07:00:00.000Z';

/** The ceremony of the sample invitation, as the API returns it in the list of events. */
export const ceremonyEvent: CeremonyEvent = {
  id: 'event-1',
  type: 'ceremony',
  name: 'Wedding Ceremony',
  startsAt,
  endsAt: null,
  venueName: 'St. Mary Church',
  venueAddress: null,
  mapsUrl: null,
  latitude: null,
  longitude: null,
  dressCode: null,
  note: null,
};

/** An invitation as the API returns it: a ceremony at 10:00 on 9 January 2027 in Addis Ababa. */
export const invitation: CeremonyInvitation = {
  id: 'wedding-1',
  organizationSlug: 'demo',
  slug: 'abebe-aster-abc234',
  title: 'Abebe & Aster',
  groomName: 'Abebe',
  brideName: 'Aster',
  photoUrl: null,
  message: null,
  language: 'en',
  timeZone: 'Africa/Addis_Ababa',
  colors: DEFAULT_INVITATION_COLORS,
  ceremony: {
    startsAt,
    venueName: 'St. Mary Church',
    venueAddress: null,
    mapsUrl: null,
    latitude: null,
    longitude: null,
  },
  events: [ceremonyEvent],
  gallery: [],
  createdAt: '2026-12-12T10:00:00.000Z',
};

/** The melse: after the ceremony on the same day, from one o'clock until six. */
export const melseEvent: CeremonyEvent = {
  id: 'event-2',
  type: 'melse',
  name: 'Melse',
  startsAt: '2027-01-09T10:00:00.000Z',
  endsAt: '2027-01-09T15:00:00.000Z',
  venueName: 'Meskel Square Hall',
  venueAddress: 'Addis Ababa',
  mapsUrl: null,
  latitude: null,
  longitude: null,
  dressCode: 'Habesha kemis',
  note: 'Lunch is served at one.',
};

/** Three photos the API has saved, in the names it gives them. */
export const galleryPhotos: CeremonyPhoto[] = [
  { id: 'photo-1', url: '/media/11111111-1111-4111-8111-111111111111.jpg' },
  { id: 'photo-2', url: '/media/22222222-2222-4222-8222-222222222222.png' },
  { id: 'photo-3', url: '/media/33333333-3333-4333-8333-333333333333.webp' },
];

/** Everything a couple filled in beyond the ceremony itself. */
export const fullSite: CeremonyInvitationSite = {
  ...DEFAULT_INVITATION_SITE,
  intro: 'Together with our families, we invite you to celebrate with us.',
  quote: { text: 'Love is patient, love is kind.', source: '1 Corinthians 13' },
  groom: {
    photoUrl: null,
    parents: 'Ato Kebede and W/ro Almaz',
    about: 'A civil engineer who loves long walks.',
  },
  bride: {
    photoUrl: null,
    parents: 'Ato Tesfaye and W/ro Zewditu',
    about: 'A teacher who bakes on weekends.',
  },
  story: {
    title: 'How we met',
    intro: 'Ten years, in two moments.',
    milestones: [
      { date: '2017', title: 'We met', text: 'At a friend’s graduation.' },
      { date: '2024', title: 'The proposal', text: 'On Lake Tana at sunset.' },
    ],
  },
  dressCode: { note: 'Formal, in garden colours.', colors: ['#8a5a3b', '#f4e3c1'] },
  travel: {
    directions: 'Turn at Bole Bridge; the gate is on the left.',
    parking: 'Free parking behind the church.',
    accommodations: [
      {
        name: 'Bole Guest House',
        address: 'Bole Road',
        phone: '+251 11 123 4567',
        note: 'Mention our names for the wedding rate.',
      },
    ],
  },
  gifts: {
    intro: null,
    note: 'Your presence is enough. If you wish, help us with our honeymoon.',
    links: [{ label: 'Our registry', url: 'https://example.com/registry' }],
  },
  faq: [{ question: 'Can I bring children?', answer: 'Yes, children are welcome.' }],
  contacts: [
    {
      name: 'Dawit Bekele',
      role: 'Best man',
      phone: '+251 91 123 4567',
      email: 'dawit@example.com',
    },
  ],
  hashtag: 'AbebeAndAster',
  rsvp: { enabled: true, deadline: null, note: 'Kindly reply by the first of January.' },
};

/** An invitation with every part filled in: the ceremony, the melse, photos and the whole site. */
export const fullInvitation: CeremonyInvitation = {
  ...invitation,
  events: [...invitation.events, melseEvent],
  gallery: galleryPhotos,
  site: fullSite,
};
