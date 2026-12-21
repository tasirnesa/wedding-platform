import { describe, expect, it } from 'vitest';
import {
  COUPLE_PHOTO_LIMITS,
  DEFAULT_INVITATION_COLORS,
  DEFAULT_INVITATION_SITE,
  type CeremonyInvitation,
} from '@wedora/shared';
import { ApiError } from '../../lib/api/client';
import en from '../../i18n/en/common.json';
import { ceremonyEvent, invitation } from '../../../test/invitation';
import {
  blankEvent,
  emptyForm,
  emptySite,
  errorsFromApi,
  formFromInvitation,
  patchColorAt,
  previewInvitation,
  siteOfForm,
  validate,
  validatePhoto,
  type EventFormValues,
} from './create-invitation-form';

const completeForm = {
  ...emptyForm('en'),
  groomName: '  Abebe  ',
  brideName: 'Aster',
  ceremonyDate: '2027-01-09',
  ceremonyTime: '10:00',
  venueName: 'St. Mary Church',
};

describe('validate', () => {
  it('accepts complete details, cleaned up and with the default time zone', () => {
    expect(validate(completeForm, en)).toEqual({
      ok: true,
      values: {
        groomName: 'Abebe',
        brideName: 'Aster',
        ceremonyDate: '2027-01-09',
        ceremonyTime: '10:00',
        venueName: 'St. Mary Church',
        venueAddress: '',
        venueMapsUrl: '',
        message: '',
        language: 'en',
        timeZone: 'Africa/Addis_Ababa',
        colors: DEFAULT_INVITATION_COLORS,
        // Nothing beyond the ceremony yet, and the RSVP form on for a new invitation.
        events: [],
        gallery: [],
        site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
      },
    });
  });

  it('accepts Google Maps venue links and refuses non-Google Maps links', () => {
    expect(
      validate(
        {
          ...completeForm,
          venueMapsUrl: 'https://maps.app.goo.gl/AbCdEf123',
        },
        en,
      ),
    ).toEqual({
      ok: true,
      values: expect.objectContaining({
        venueMapsUrl: 'https://maps.app.goo.gl/AbCdEf123',
      }),
    });

    expect(
      validate(
        {
          ...completeForm,
          venueMapsUrl: 'https://example.com/map',
        },
        en,
      ),
    ).toEqual({
      ok: false,
      errors: {
        venueMapsUrl: 'Enter a valid Google Maps link (for example https://maps.google.com/...).',
      },
    });
  });

  it('accepts custom hex colors and normalizes uppercase hex codes', () => {
    const customColors = {
      preset: 'custom',
      cardColor: '#0F3D2E',
      accentColor: '#D4AF37',
      textColor: '#F8F4E8',
    };

    expect(validate({ ...completeForm, colors: customColors }, en)).toEqual({
      ok: true,
      values: expect.objectContaining({
        colors: {
          preset: 'custom',
          cardColor: '#0f3d2e',
          accentColor: '#d4af37',
          textColor: '#f8f4e8',
        },
      }),
    });
  });

  it('rejects invalid hex colors under the colors field', () => {
    expect(
      validate(
        {
          ...completeForm,
          colors: { ...DEFAULT_INVITATION_COLORS, cardColor: 'not-a-hex' },
        },
        en,
      ),
    ).toEqual({
      ok: false,
      errors: { colors: 'Enter a hex color like #8a5a3b.' },
    });
  });

  it('keeps an edited dress code colour a string and sends only whole colour codes', () => {
    const palette = ['#8a5a3b', '#d4af37'];

    // Editing one colour must replace that entry, not merge it into a spread-apart object.
    expect(patchColorAt(palette, 1, '#0f3d2e')).toEqual(['#8a5a3b', '#0f3d2e']);
    expect(patchColorAt(palette, 0, '#8A5A3B')).toEqual(['#8A5A3B', '#d4af37']);

    // A palette that briefly holds something other than a whole colour code loses only that
    // entry when the site is assembled for the API; saving never fails over it.
    const malformed = [...palette, { '0': '#' } as unknown as string, '   '];
    expect(
      siteOfForm({ ...completeForm.site, dressCodeColors: malformed }).dressCode.colors,
    ).toEqual(['#8a5a3b', '#d4af37']);
  });

  it('names every field that is missing a value', () => {
    expect(validate(emptyForm('en'), en)).toEqual({
      ok: false,
      errors: {
        groomName: 'This field is required.',
        brideName: 'This field is required.',
        ceremonyDate: 'This field is required.',
        ceremonyTime: 'This field is required.',
        venueName: 'This field is required.',
      },
    });
  });

  it('refuses a date that has the right shape but is not on the calendar', () => {
    expect(validate({ ...completeForm, ceremonyDate: '2027-02-30' }, en)).toEqual({
      ok: false,
      errors: { ceremonyDate: 'Enter a real date.' },
    });
  });

  it('refuses a date or time in the wrong shape', () => {
    const errors = validate(
      { ...completeForm, ceremonyDate: '09/01/2027', ceremonyTime: '10am' },
      en,
    );

    expect(errors).toEqual({
      ok: false,
      errors: { ceremonyDate: 'Enter a real date.', ceremonyTime: 'Enter a time.' },
    });
  });

  it('says when a name is too long for the invitation', () => {
    const errors = validate({ ...completeForm, groomName: 'A'.repeat(151) }, en);

    expect(errors).toEqual({ ok: false, errors: { groomName: 'This is too long.' } });
  });
});

describe('validatePhoto', () => {
  const limit = COUPLE_PHOTO_LIMITS.MAX_BYTES;

  function photo(type: string, size = 1024): File {
    const file = new File(['a photo'], 'us', { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
  }

  it('has nothing to say about a good photo, or about no photo at all', () => {
    expect(validatePhoto(undefined, en)).toBeUndefined();
    for (const type of COUPLE_PHOTO_LIMITS.CONTENT_TYPES) {
      expect(validatePhoto(photo(type), en)).toBeUndefined();
    }
  });

  it('says when the photo is larger than the API accepts, and not one byte sooner', () => {
    expect(validatePhoto(photo('image/jpeg', limit), en)).toBeUndefined();
    expect(validatePhoto(photo('image/jpeg', limit + 1), en)).toBe(
      'The photo is too large. Choose one under 5 MB.',
    );
  });

  it('says when the file is not one of the kinds of image the API takes', () => {
    expect(validatePhoto(photo('image/gif'), en)).toBe(
      'The photo must be a JPEG, PNG or WebP image.',
    );
    expect(validatePhoto(photo(''), en)).toBe('The photo must be a JPEG, PNG or WebP image.');
  });
});

describe('errorsFromApi', () => {
  it('puts the API’s message for the date under the date field', () => {
    const error = new ApiError(400, {
      message: 'Validation failed',
      errors: [{ path: 'ceremonyDate', message: 'Enter a real calendar date' }],
    });

    expect(errorsFromApi(error, en)).toEqual({ ceremonyDate: 'Enter a real date.' });
  });

  it('puts the API’s reason for a refused photo under the photo field', () => {
    const error = new ApiError(400, {
      message: 'Validation failed',
      errors: [{ path: 'photo', message: 'The photo must be a JPEG, PNG or WebP image' }],
    });

    expect(errorsFromApi(error, en)).toEqual({
      photo: 'The photo must be a JPEG, PNG or WebP image.',
    });
  });

  it('says the photo is too large when the API cut the upload off', () => {
    expect(errorsFromApi(new ApiError(413, { message: 'File too large' }), en)).toEqual({
      photo: 'The photo is too large. Choose one under 5 MB.',
    });
  });

  it('has nothing to show for a failure that is not about a field', () => {
    expect(errorsFromApi(new ApiError(500, null), en)).toEqual({});
    expect(errorsFromApi(new ApiError(0, null), en)).toEqual({});
    expect(errorsFromApi(new Error('offline'), en)).toEqual({});
  });

  it('puts the API’s message under the row of the form it is about', () => {
    const error = new ApiError(400, {
      message: 'Validation failed',
      errors: [
        { path: 'events.0.name', message: 'Required' },
        { path: 'site.story.milestones.2.title', message: 'Required' },
        { path: 'site.gifts.links.1.url', message: 'Enter a web address' },
        { path: 'site.contacts.0.email', message: 'Enter a valid email address' },
        { path: 'site.groom.photoUrl', message: 'Choose a photo that was uploaded' },
      ],
    });

    expect(errorsFromApi(error, en)).toEqual({
      'events.0.name': 'This field is required.',
      'site.milestones.2.title': 'This field is required.',
      'site.registryLinks.1.url': 'Enter a web address that starts with http:// or https://.',
      'site.contacts.0.email': 'Enter a valid email address.',
      'site.groomPhotoUrl': en.create.galleryUploadFailed,
    });
  });
});

const SAVED_PHOTO = '/media/6f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e5.jpg';

/** The melse, as the couple fills it in. */
const melse: EventFormValues = {
  type: 'melse',
  name: 'Melse',
  date: '2027-01-09',
  startTime: '13:00',
  endTime: '18:00',
  venueName: 'Meskel Square Hall',
  venueAddress: 'Addis Ababa',
  venueMapsUrl: '',
  dressCode: 'Habesha kemis',
  note: '',
};

describe('validate the rest of the site', () => {
  it('sends the celebrations, the photos and the site beside the ceremony, cleaned up', () => {
    const result = validate(
      {
        ...completeForm,
        events: [melse],
        gallery: [{ id: SAVED_PHOTO, url: SAVED_PHOTO }],
        site: {
          ...emptySite(),
          intro: '  Come and celebrate with us. ',
          groomParents: 'Ato Kebede',
          hashtag: '#AbebeAndAster',
          milestones: [{ date: '2017', title: 'We met', text: '' }],
          dressCodeColors: ['#8A5A3B', '  '],
          accommodations: [{ name: 'Bole Guest House', address: '', phone: '', note: '' }],
        },
      },
      en,
    );

    expect(result).toEqual({
      ok: true,
      values: expect.objectContaining({
        events: [
          expect.objectContaining({
            type: 'melse',
            name: 'Melse',
            date: '2027-01-09',
            startTime: '13:00',
            endTime: '18:00',
            venueName: 'Meskel Square Hall',
            venueAddress: 'Addis Ababa',
            dressCode: 'Habesha kemis',
            note: undefined,
          }),
        ],
        gallery: [{ url: SAVED_PHOTO }],
        site: expect.objectContaining({
          intro: 'Come and celebrate with us.',
          groom: { photoUrl: null, parents: 'Ato Kebede', about: null },
          story: {
            title: null,
            intro: null,
            milestones: [{ date: '2017', title: 'We met', text: null }],
          },
          // A colour that is only spaces is left out, and a code is written in small letters.
          dressCode: { note: null, colors: ['#8a5a3b'] },
          travel: {
            directions: null,
            parking: null,
            accommodations: [{ name: 'Bole Guest House', address: null, phone: null, note: null }],
          },
          // The site writes the # itself, so it is not kept twice.
          hashtag: 'AbebeAndAster',
          rsvp: { enabled: true, deadline: null, note: null },
          cover: { enabled: false, guestName: null },
        }),
      }),
    });
  });

  it('leaves out a celebration the couple left alone', () => {
    const leftAlone = { ...blankEvent('other', 'en'), name: '' };

    const result = validate({ ...completeForm, events: [leftAlone, melse] }, en);

    expect(result).toEqual({
      ok: true,
      values: expect.objectContaining({
        events: [expect.objectContaining({ type: 'melse', name: 'Melse' })],
      }),
    });
  });

  it('says what is missing from a celebration, under the row the couple sees', () => {
    const leftAlone = { ...blankEvent('other', 'en'), name: '' };
    const unfinished: EventFormValues = { ...melse, name: 'Reception', startTime: '', endTime: '' };

    const result = validate({ ...completeForm, events: [leftAlone, unfinished] }, en);

    expect(result).toEqual({
      ok: false,
      // The blank row is not sent, but the message still lands under the second row on screen.
      errors: { 'events.1.startTime': 'This field is required.' },
    });
  });

  it('refuses an end time that is not after the start', () => {
    const result = validate(
      { ...completeForm, events: [{ ...melse, startTime: '18:00', endTime: '13:00' }] },
      en,
    );

    expect(result).toEqual({
      ok: false,
      errors: { 'events.0.endTime': 'The end time must be after the start time.' },
    });
  });

  it('refuses a photo that the API did not save', () => {
    const result = validate(
      { ...completeForm, gallery: [{ id: 'x', url: 'https://example.com/photo.jpg' }] },
      en,
    );

    expect(result).toEqual({
      ok: false,
      errors: { 'gallery.0.url': en.create.galleryUploadFailed },
    });
  });

  it('refuses the same photo twice', () => {
    const result = validate(
      {
        ...completeForm,
        gallery: [
          { id: 'a', url: SAVED_PHOTO },
          { id: 'b', url: SAVED_PHOTO },
        ],
      },
      en,
    );

    expect(result).toEqual({ ok: false, errors: { gallery: en.create.galleryTwice } });
  });

  it('says what is wrong with each row of the site, under the field it is about', () => {
    const result = validate(
      {
        ...completeForm,
        site: {
          ...emptySite(),
          milestones: [
            { date: '2017', title: 'We met', text: '' },
            { date: '', title: '', text: 'At university.' },
          ],
          dressCodeColors: ['not a color'],
          accommodations: [{ name: '', address: 'Bole Road', phone: '', note: '' }],
          registryLinks: [{ label: 'Our registry', url: 'example.com/registry' }],
          faq: [{ question: 'Children?', answer: '' }],
          contacts: [
            { name: '', role: '', phone: '', email: '' },
            { name: 'Dawit', role: '', phone: '', email: 'dawit@' },
          ],
        },
      },
      en,
    );

    expect(result).toEqual({
      ok: false,
      errors: {
        'site.milestones.1.title': 'This field is required.',
        'site.dressCodeColors.0': 'Enter a hex color like #8a5a3b.',
        'site.accommodations.0.name': 'This field is required.',
        'site.registryLinks.0.url': 'Enter a web address that starts with http:// or https://.',
        'site.faq.0.answer': 'This field is required.',
        // The blank first row is not sent; the second keeps its place on screen.
        'site.contacts.1.email': 'Enter a valid email address.',
      },
    });
  });

  it('refuses an RSVP deadline that is not on the calendar', () => {
    const result = validate(
      { ...completeForm, site: { ...emptySite(), rsvpDeadline: '2027-02-30' } },
      en,
    );

    expect(result).toEqual({ ok: false, errors: { 'site.rsvpDeadline': 'Enter a real date.' } });
  });
});

describe('formFromInvitation', () => {
  it('keeps the ceremony itself out of the list of celebrations', () => {
    const saved: CeremonyInvitation = {
      ...invitation,
      events: [
        ceremonyEvent,
        {
          ...ceremonyEvent,
          id: 'event-2',
          type: 'melse',
          name: 'Melse',
          startsAt: '2027-01-09T10:00:00.000Z',
          endsAt: '2027-01-09T15:00:00.000Z',
          venueName: 'Meskel Square Hall',
        },
      ],
    };

    const form = formFromInvitation(saved);

    // Ten o'clock UTC is one o'clock in Addis Ababa, the time the couple typed.
    expect(form.events).toEqual([
      expect.objectContaining({
        id: 'event-2',
        type: 'melse',
        date: '2027-01-09',
        startTime: '13:00',
        endTime: '18:00',
      }),
    ]);
  });

  it('starts empty for an invitation saved before the site existed, with the RSVP form off', () => {
    const form = formFromInvitation({ ...invitation, site: null });

    expect(form.events).toEqual([]);
    expect(form.gallery).toEqual([]);
    expect(form.site).toEqual({ ...emptySite(), rsvpEnabled: false });
  });

  it('reads back everything the couple saved', () => {
    const form = formFromInvitation({
      ...invitation,
      gallery: [{ id: 'photo-1', url: SAVED_PHOTO }],
      site: {
        ...DEFAULT_INVITATION_SITE,
        calendar: 'ethiopian',
        style: 'botanical',
        intro: 'Come and celebrate with us.',
        groom: { photoUrl: SAVED_PHOTO, parents: 'Ato Kebede', about: 'An engineer.' },
        story: {
          title: 'How we met',
          intro: null,
          milestones: [{ date: '2017', title: 'We met', text: null }],
        },
        dressCode: { note: 'Formal.', colors: ['#8a5a3b'] },
        travel: {
          directions: 'Turn left.',
          parking: null,
          accommodations: [{ name: 'Bole Guest House', address: null, phone: '+251', note: null }],
        },
        gifts: { intro: null, note: 'Presence is enough.', links: [] },
        faq: [{ question: 'Children?', answer: 'Yes.' }],
        contacts: [{ name: 'Dawit', role: null, phone: null, email: 'dawit@example.com' }],
        hashtag: 'AbebeAndAster',
        rsvp: { enabled: true, deadline: '2027-01-01', note: 'Reply early.' },
        features: { countdown: false, wishes: true, map: false, share: true },
        cover: { enabled: true, guestName: 'Ato Dawit' },
      },
    });

    expect(form.gallery).toEqual([{ id: 'photo-1', url: SAVED_PHOTO }]);
    expect(form.site).toEqual({
      calendar: 'ethiopian',
      style: 'botanical',
      intro: 'Come and celebrate with us.',
      quoteText: '',
      quoteSource: '',
      groomParents: 'Ato Kebede',
      brideParents: '',
      groomAbout: 'An engineer.',
      brideAbout: '',
      groomPhotoUrl: SAVED_PHOTO,
      bridePhotoUrl: '',
      storyTitle: 'How we met',
      storyIntro: '',
      milestones: [{ date: '2017', title: 'We met', text: '' }],
      dressCodeNote: 'Formal.',
      dressCodeColors: ['#8a5a3b'],
      directions: 'Turn left.',
      parking: '',
      accommodations: [{ name: 'Bole Guest House', address: '', phone: '+251', note: '' }],
      giftsIntro: '',
      giftsNote: 'Presence is enough.',
      registryLinks: [],
      faq: [{ question: 'Children?', answer: 'Yes.' }],
      contacts: [{ name: 'Dawit', role: '', phone: '', email: 'dawit@example.com' }],
      hashtag: 'AbebeAndAster',
      rsvpEnabled: true,
      rsvpDeadline: '2027-01-01',
      rsvpNote: 'Reply early.',
      showCountdown: false,
      showWishes: true,
      showMap: false,
      showShare: true,
      coverEnabled: true,
      coverGuestName: 'Ato Dawit',
    });
  });
});

describe('previewInvitation', () => {
  const moment = {
    photoUrl: SAVED_PHOTO,
    startsAt: '2027-01-09T07:00:00.000Z',
    timeZone: 'Africa/Addis_Ababa',
  };

  it('shows what is in the form so far as the guests will see it', () => {
    const preview = previewInvitation(
      {
        ...completeForm,
        venueAddress: 'Bole Road',
        gallery: [{ id: 'photo-1', url: SAVED_PHOTO }],
        events: [melse, { ...melse, name: '', date: '', startTime: '' }],
        site: { ...emptySite(), intro: 'Come and celebrate with us.' },
      },
      moment,
    );

    expect(preview.title).toBe('Abebe & Aster');
    expect(preview.photoUrl).toBe(SAVED_PHOTO);
    expect(preview.ceremony).toEqual(
      expect.objectContaining({ venueName: 'St. Mary Church', venueAddress: 'Bole Road' }),
    );
    expect(preview.gallery).toEqual([{ id: 'photo-1', url: SAVED_PHOTO }]);
    expect(preview.site).toEqual(
      expect.objectContaining({
        intro: 'Come and celebrate with us.',
        rsvp: expect.objectContaining({ enabled: true }),
      }),
    );
  });

  it('puts the ceremony first, then the other celebrations with their moments', () => {
    const preview = previewInvitation({ ...completeForm, events: [melse] }, moment);

    expect(preview.events.map((event) => event.type)).toEqual(['ceremony', 'melse']);
    expect(preview.events[1]).toEqual(
      expect.objectContaining({
        // One o'clock in Addis Ababa.
        startsAt: '2027-01-09T10:00:00.000Z',
        endsAt: '2027-01-09T15:00:00.000Z',
        venueName: 'Meskel Square Hall',
      }),
    );
  });

  it('leaves out a celebration whose date or time is not filled in yet', () => {
    const preview = previewInvitation(
      { ...completeForm, events: [{ ...melse, startTime: '' }] },
      moment,
    );

    expect(preview.events.map((event) => event.type)).toEqual(['ceremony']);
  });
});
