import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  DEFAULT_INVITATION_SITE,
  type CeremonyEvent,
  type CeremonyRsvpReceipt,
} from '@wedora/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvitationPage } from './InvitationPage';
import { ApiError } from '../../lib/api/client';
import {
  createGuestMessage,
  getInvitation,
  listGuestMessages,
  submitRsvp,
} from '../../lib/api/ceremony-invitations';
import {
  fullInvitation,
  fullSite,
  galleryPhotos,
  invitation,
  melseEvent,
} from '../../../test/invitation';
import { renderWithProviders } from '../../../test/render';

vi.mock('../../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/ceremony-invitations')>()),
  createInvitation: vi.fn(),
  listInvitations: vi.fn(),
  getInvitation: vi.fn(),
  listGuestMessages: vi.fn(),
  createGuestMessage: vi.fn(),
  submitRsvp: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(listGuestMessages).mockResolvedValue([]);
  vi.mocked(createGuestMessage).mockReset();
  vi.mocked(submitRsvp).mockReset();
});

function renderPage() {
  renderWithProviders(<InvitationPage />, {
    route: '/i/demo/abebe-aster-abc234',
    path: '/i/:organizationSlug/:weddingSlug',
  });
}

/** The parts of the site that come after the opening screen, without the opening screen itself. */
function siteRoot(): HTMLElement {
  return document.querySelector('.invitation-site') as HTMLElement;
}

describe('InvitationPage', () => {
  it('says it is loading until the invitation arrives', () => {
    vi.mocked(getInvitation).mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Loading the invitation…');
  });

  it('shows the couple, when and where', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Abebe & Aster');
    expect(screen.getByText('Saturday, 9 January 2027')).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();
    // On the opening screen, under the date, and as the name of the place.
    expect(screen.getAllByText('St. Mary Church')).toHaveLength(3);
    expect(screen.getByText(/we warmly invite you to celebrate/)).toBeInTheDocument();

    // The invitation sits on a moving backdrop of the couple's colors, out of the tab order.
    const backdrop = document.querySelector('.site-backdrop');
    expect(backdrop).not.toBeNull();
    expect(backdrop!.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop!.querySelectorAll('i').length).toBeGreaterThanOrEqual(10);
  });

  it('is written in the language the couple chose', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      language: 'am',
      groomName: 'አበበ',
      brideName: 'አስተር',
    });
    renderPage();

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('አበበ & አስተር');
    expect(siteRoot()).toHaveAttribute('lang', 'am');
    expect(screen.getByText('ሥርዓቱ')).toBeInTheDocument();
    expect(screen.getAllByText('ቦታ').length).toBeGreaterThan(0);
    expect(screen.getByText('ቅዳሜ 9 ጃንዋሪ 2027')).toBeInTheDocument();
  });

  it('is written in Afaan Oromoo when the couple chose it', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      language: 'om',
      groomName: 'Abebe',
      brideName: 'Aster',
    });
    renderPage();

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Abebe & Aster');
    expect(siteRoot()).toHaveAttribute('lang', 'om');
    expect(screen.getByText('Yeroo')).toBeInTheDocument();
    expect(
      screen.getByText('Onnee gammachuu fi galata guutuudhaan waamicha kana si kabajna.'),
    ).toBeInTheDocument();
  });

  it('shows the address and the couple’s message when they have them', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      message: 'We would be honoured by your presence.',
      ceremony: { ...invitation.ceremony, venueAddress: 'Bole Road' },
    });
    renderPage();

    expect(await screen.findAllByText('Bole Road')).not.toHaveLength(0);
    expect(screen.getByText('We would be honoured by your presence.')).toBeInTheDocument();
  });

  it('leaves the address and message out when there are none', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Bole Road')).not.toBeInTheDocument();
    expect(document.querySelector('.site-quote')).not.toBeInTheDocument();
  });

  it('shows the couple’s photo above their names, named for screen readers', async () => {
    vi.mocked(getInvitation).mockResolvedValue({ ...invitation, photoUrl: '/media/saved.jpg' });
    renderPage();

    const photo = await screen.findByRole('img');
    expect(photo).toHaveAttribute('src', '/media/saved.jpg');
    expect(photo).toHaveAccessibleName('Abebe & Aster');

    const names = screen.getByRole('heading', { level: 1 });
    expect(names.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('leaves the photo out when the couple did not add one', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('leaves out a photo that cannot be loaded, instead of showing it broken', async () => {
    vi.mocked(getInvitation).mockResolvedValue({ ...invitation, photoUrl: '/media/missing.jpg' });
    renderPage();

    fireEvent.error(await screen.findByRole('img'));

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Abebe & Aster');
  });

  it('greets the guest with the couple’s portraits as they were set', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...fullInvitation,
      photoUrl: null,
      site: {
        ...fullSite,
        groom: { ...fullSite.groom, photoUrl: galleryPhotos[0]!.url },
        bride: { ...fullSite.bride, photoUrl: galleryPhotos[1]!.url },
      },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const hero = document.querySelector('.site-hero') as HTMLElement;

    const portraits = within(hero).getAllByRole('img');
    expect(portraits).toHaveLength(2);
    expect(portraits[0]).toHaveAttribute('src', galleryPhotos[0]!.url);
    expect(portraits[0]).toHaveAccessibleName('Abebe');
    expect(portraits[1]).toHaveAttribute('src', galleryPhotos[1]!.url);
    expect(portraits[1]).toHaveAccessibleName('Aster');
    expect(hero.querySelector('.site-hero__portraits')).not.toBeNull();
    expect(hero.querySelector('.site-hero__portrait-amp')).not.toBeNull();
    // The portraits come before the names, the way a wedding invitation introduces the couple.
    const names = screen.getByRole('heading', { level: 1 });
    expect(
      names.compareDocumentPosition(portraits[0]!) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
  });

  it('shows the couple’s portraits on the cover, and again once it is opened', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...fullInvitation,
      photoUrl: null,
      site: {
        ...fullSite,
        cover: { enabled: true, guestName: null },
        groom: { ...fullSite.groom, photoUrl: galleryPhotos[0]!.url },
        bride: { ...fullSite.bride, photoUrl: galleryPhotos[1]!.url },
      },
    });
    renderPage();

    const cover = await screen.findByRole('dialog');
    // The front of the invitation settles petals over its own backdrop, behind the card.
    expect(cover.querySelector('.site-cover__ornaments')).not.toBeNull();
    expect(document.querySelector('.site-backdrop')).not.toBeNull();
    const coverPortraits = within(cover).getAllByRole('img');
    expect(coverPortraits).toHaveLength(2);
    expect(coverPortraits[0]).toHaveAccessibleName('Abebe');
    expect(coverPortraits[1]).toHaveAccessibleName('Aster');

    await userEvent.click(within(cover).getByRole('button'));

    const hero = document.querySelector('.site-hero') as HTMLElement;
    expect(
      within(hero)
        .getAllByRole('img')
        .map((img) => img.getAttribute('alt')),
    ).toEqual(['Abebe', 'Aster']);

    // The opening plays as doors that part on the couple, above the page that is already there.
    const doors = document.querySelector('.site-doors');
    expect(doors).not.toBeNull();
    expect(doors!.querySelectorAll('.site-doors__panel')).toHaveLength(2);
  });

  it('says the invitation does not exist, and offers to create one', async () => {
    vi.mocked(getInvitation).mockRejectedValue(new ApiError(404, null));
    renderPage();

    expect(
      await screen.findByText('This invitation does not exist or is no longer published.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create your invitation' })).toHaveAttribute(
      'href',
      '/create',
    );
  });

  it('offers to try again when loading fails, and then loads it', async () => {
    vi.mocked(getInvitation)
      .mockRejectedValueOnce(new ApiError(0, null))
      .mockResolvedValueOnce(invitation);
    renderPage();

    expect(
      await screen.findByText('We could not load this invitation. Please try again later.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Abebe & Aster');
    expect(getInvitation).toHaveBeenCalledTimes(2);
  });

  it('renders the site in the couple’s chosen colors', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      colors: {
        preset: 'custom',
        cardColor: '#0f3d2e',
        accentColor: '#d4af37',
        textColor: '#f8f4e8',
      },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const site = siteRoot();
    expect(site.style.getPropertyValue('--color-card')).toBe('#0f3d2e');
    expect(site.style.getPropertyValue('--color-accent')).toBe('#d4af37');
    expect(site.style.getPropertyValue('--color-ink')).toBe('#f8f4e8');
    expect(site.style.getPropertyValue('--site-accent')).toBe('#d4af37');
    // The accent is dark against this card, so the words on it take the card's own color.
    expect(site.style.getPropertyValue('--site-on-accent')).toBe('#0f3d2e');
    const page = document.querySelector('.invitation-page') as HTMLElement;
    expect(page.style.getPropertyValue('--invitation-backdrop')).toBeTruthy();
  });

  it('is one main landmark, in the design the couple chose', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: { ...DEFAULT_INVITATION_SITE, style: 'botanical' },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(siteRoot()).toHaveAttribute('data-style', 'botanical');
  });

  it('shows a Google Maps link and embedded map when the couple added a venue location', async () => {
    const mapsUrl = 'https://www.google.com/maps?q=9.0192,38.7525';
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      ceremony: {
        ...invitation.ceremony,
        mapsUrl,
        latitude: 9.0192,
        longitude: 38.7525,
      },
    });
    renderPage();

    const link = await screen.findByRole('link', { name: 'Open in Google Maps' });
    expect(link).toHaveAttribute('href', mapsUrl);
    expect(screen.getByTitle('Venue location on Google Maps')).toHaveAttribute(
      'src',
      'https://maps.google.com/maps?q=9.0192,38.7525&z=15&output=embed',
    );
  });

  it('automatically builds a Google Maps link and map embed from the venue when no custom link was saved', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    const link = await screen.findByRole('link', { name: 'Open in Google Maps' });
    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=St.%20Mary%20Church',
    );
    expect(screen.getByTitle('Venue location on Google Maps')).toHaveAttribute(
      'src',
      'https://maps.google.com/maps?q=St.%20Mary%20Church&z=15&output=embed',
    );
  });

  it('leaves out the Google Maps link and embed when no venue or map location is present', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      ceremony: { ...invitation.ceremony, venueName: '', venueAddress: null, mapsUrl: null },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: 'Open in Google Maps' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Get directions' })).not.toBeInTheDocument();
    expect(screen.queryByTitle('Venue location on Google Maps')).not.toBeInTheDocument();
  });

  it('leaves the map out when the couple switched it off', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: {
        ...DEFAULT_INVITATION_SITE,
        features: { ...DEFAULT_INVITATION_SITE.features, map: false },
      },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByTitle('Venue location on Google Maps')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'St. Mary Church' })).toBeInTheDocument();
  });

  it('lets invited guests write and view ceremony wishes on the invitation page', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    vi.mocked(listGuestMessages).mockResolvedValue([]);
    vi.mocked(createGuestMessage).mockResolvedValue({
      id: 'wish-1',
      guestName: 'Dawit Bekele',
      message: 'May your marriage be blessed with joy!',
      createdAt: '2026-12-16T10:00:00.000Z',
    });

    renderPage();
    await screen.findByRole('heading', { level: 2, name: 'Leave a Ceremony Message' });

    await userEvent.type(screen.getByLabelText('Your name'), 'Dawit Bekele');
    await userEvent.type(
      screen.getByLabelText('Your blessing or message'),
      'May your marriage be blessed with joy!',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));

    expect(
      await screen.findByText('Thank you! Your message has been added to the ceremony book.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Dawit Bekele')).toBeInTheDocument();
    expect(screen.getByText('May your marriage be blessed with joy!')).toBeInTheDocument();

    // The thanks steps aside as soon as another message is started.
    await userEvent.type(screen.getByLabelText('Your name'), 'Sara');
    expect(
      screen.queryByText('Thank you! Your message has been added to the ceremony book.'),
    ).not.toBeInTheDocument();
  });

  it('shows the wishes guests have already left', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    vi.mocked(listGuestMessages).mockResolvedValue([
      {
        id: 'wish-1',
        guestName: 'Dawit Bekele',
        message: 'Congratulations!',
        createdAt: '2026-12-16T10:00:00.000Z',
      },
    ]);
    renderPage();

    expect(await screen.findByText('Congratulations!')).toBeInTheDocument();
    expect(screen.getByText('Ceremony Wishes (1)')).toBeInTheDocument();
  });

  it('plays configured ceremony background music and exposes play/pause control', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      music: {
        preset: 'custom',
        title: 'Our Wedding Song',
        url: '/media/wedding-song.mp3',
      },
    });
    const playMock = vi.fn().mockResolvedValue(undefined);
    const pauseMock = vi.fn();
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: playMock,
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      value: pauseMock,
    });

    renderPage();

    const toggleBtn = await screen.findByRole('button', { name: /music/i });
    expect(toggleBtn).toHaveTextContent('Our Wedding Song');
    expect(document.querySelector('audio')).toHaveAttribute('src', '/media/wedding-song.mp3');
    expect(playMock).toHaveBeenCalled();

    await userEvent.click(toggleBtn);
    expect(pauseMock).toHaveBeenCalled();
  });
});

describe('InvitationPage sections', () => {
  const SECTION_TITLES = [
    'Our story',
    'The couple',
    'Events',
    'Gallery',
    'Dress code',
    'Where to stay',
    'Gifts',
    'Questions & answers',
    'Contact',
  ];

  it('leaves out every part the couple left empty', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    for (const title of SECTION_TITLES) {
      expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { name: 'Save the date' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Where to find us' })).toBeInTheDocument();
  });

  it('shows every part the couple filled in', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      ...fullInvitation,
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });

    // The invitation in words, with the families and the verse.
    expect(
      screen.getByText('Together with our families, we invite you to celebrate with us.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Parents of the groom')).toBeInTheDocument();
    // With the families in the invitation's words, and again beside each of the couple.
    expect(screen.getAllByText('Ato Kebede and W/ro Almaz')).toHaveLength(2);
    expect(screen.getByText('“Love is patient, love is kind.”')).toBeInTheDocument();
    expect(screen.getByText('1 Corinthians 13')).toBeInTheDocument();

    // The story, as a timeline.
    expect(screen.getByRole('heading', { name: 'How we met' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'The proposal' })).toBeInTheDocument();
    expect(screen.getByText('On Lake Tana at sunset.')).toBeInTheDocument();

    // The couple, each introduced.
    expect(screen.getByText('A civil engineer who loves long walks.')).toBeInTheDocument();
    expect(screen.getByText('A teacher who bakes on weekends.')).toBeInTheDocument();

    // The programme, with the melse.
    expect(screen.getByRole('heading', { name: 'Melse' })).toBeInTheDocument();
    // The melse runs from one o'clock until six.
    expect(screen.getByText('13:00')).toBeInTheDocument();
    expect(screen.getByText('18:00')).toBeInTheDocument();

    // The photos.
    expect(screen.getAllByRole('button', { name: /^Photo \d of 3$/ })).toHaveLength(3);

    // What to wear, how to get there, and where to stay.
    expect(screen.getByText('Formal, in garden colours.')).toBeInTheDocument();
    expect(screen.getAllByLabelText('#8a5a3b').length).toBeGreaterThan(0);
    expect(screen.getByText('Turn at Bole Bridge; the gate is on the left.')).toBeInTheDocument();
    expect(screen.getByText('Free parking behind the church.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bole Guest House' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+251 11 123 4567' })).toHaveAttribute(
      'href',
      'tel:+251111234567',
    );

    // Gifts, questions and the people to ask.
    expect(
      screen.getByText('Your presence is enough. If you wish, help us with our honeymoon.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Our registry/ })).toHaveAttribute(
      'href',
      'https://example.com/registry',
    );
    expect(screen.getByText('Can I bring children?')).toBeInTheDocument();
    expect(screen.getByText('Dawit Bekele', { selector: 'h3' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'dawit@example.com' })).toHaveAttribute(
      'href',
      'mailto:dawit@example.com',
    );

    // The hashtag, at the end.
    expect(screen.getByText('#AbebeAndAster')).toBeInTheDocument();
  });

  it('points at the sections that have something in them', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      events: [...invitation.events, melseEvent],
      gallery: galleryPhotos,
      site: { ...fullSite, rsvp: { enabled: false, deadline: null, note: null } },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const bar = screen.getByRole('navigation', { name: 'Invitation sections' });
    const names = ['Home', 'When', 'Our story', 'Events', 'Venue', 'Gallery', 'Guest book'];
    expect(within(bar).getAllByRole('link')).toHaveLength(names.length);
    for (const name of names) {
      expect(within(bar).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(within(bar).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '#top');
    expect(within(bar).getByRole('link', { name: 'Gallery' })).toHaveAttribute('href', '#gallery');
  });

  it('leaves out the parts the couple switched off', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: {
        ...fullSite,
        features: { countdown: false, wishes: false, map: false, share: false },
      },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Counting down to the big day')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Leave a Ceremony Message' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTitle('Venue location on Google Maps')).not.toBeInTheDocument();
    expect(screen.queryByText('Share this invitation')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
    // Keeping the day is the guest's own business, and stays whatever the couple chose.
    expect(screen.getByRole('button', { name: 'Add to calendar' })).toBeEnabled();
  });

  it('writes the date in both calendars, or in the one the couple chose', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Gregorian')).toBeInTheDocument();
    expect(screen.getByText('Ethiopian')).toBeInTheDocument();
  });

  it('counts down to the ceremony', async () => {
    // One day before the ceremony, to the minute.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-08T07:00:00.000Z'));
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Counting down to the big day')).toBeInTheDocument();
    const tiles = Array.from(document.querySelectorAll('.site-countdown__value')).map(
      (tile) => tile.textContent,
    );
    expect(tiles).toEqual(['01', '00', '00', '00']);
    vi.useRealTimers();
  });

  it('says the couple is married once the day has passed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-06-01T09:00:00.000Z'));
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(
      screen.getByText("We're married! Thank you for celebrating with us."),
    ).toBeInTheDocument();
    expect(screen.queryByText('Counting down to the big day')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('keeps the day for the guest, as a calendar file or on a calendar service', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    const createObjectUrl = vi.fn().mockReturnValue('blob:calendar');
    URL.createObjectURL = createObjectUrl;
    const downloads: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }));

    expect(click).toHaveBeenCalled();
    expect(downloads).toEqual(['Abebe-Aster.ics']);
    expect(createObjectUrl).toHaveBeenCalled();
    const blob = createObjectUrl.mock.calls[0]?.[0] as Blob;
    await expect(blob.text()).resolves.toContain('SUMMARY:Abebe & Aster');
    vi.restoreAllMocks();
  });
});

describe('InvitationPage programme', () => {
  it('lists every celebration of the day in order, with where it is and what to wear', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      events: [...invitation.events, melseEvent],
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const schedule = screen.getByRole('region', { name: 'Events' });
    const names = within(schedule)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(names).toEqual(['Wedding Ceremony', 'Melse']);
    expect(within(schedule).getByText('Meskel Square Hall, Addis Ababa')).toBeInTheDocument();
    expect(within(schedule).getByText('Lunch is served at one.')).toBeInTheDocument();
    expect(within(schedule).getByText('Habesha kemis')).toBeInTheDocument();
    // One day only, so its date is not repeated above it.
    expect(within(schedule).queryByText('Saturday, 9 January 2027')).not.toBeInTheDocument();
  });

  it('names each day above its celebrations when there is more than one', async () => {
    const reception: CeremonyEvent = {
      ...melseEvent,
      id: 'event-3',
      type: 'reception',
      name: 'Reception',
      startsAt: '2027-01-10T08:00:00.000Z',
      endsAt: null,
      venueName: null,
      venueAddress: null,
      dressCode: null,
      note: null,
    };
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      events: [...invitation.events, melseEvent, reception],
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const schedule = screen.getByRole('region', { name: 'Events' });
    expect(within(schedule).getByText('Saturday, 9 January 2027')).toBeInTheDocument();
    expect(within(schedule).getByText('Sunday, 10 January 2027')).toBeInTheDocument();
  });

  it('offers a reply to every part of the day in the RSVP form', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      events: [...invitation.events, melseEvent],
      site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    await userEvent.click(screen.getByRole('radio', { name: 'Joyfully accepts' }));
    const group = screen.getByRole('group', { name: 'Which parts will you attend?' });
    expect(
      within(group)
        .getAllByRole('checkbox')
        .map((box) => box.parentElement?.textContent),
    ).toEqual(['Wedding Ceremony', 'Melse']);
  });
});

describe('InvitationPage gallery', () => {
  function withGallery() {
    vi.mocked(getInvitation).mockResolvedValue({ ...invitation, gallery: galleryPhotos });
    renderPage();
  }

  it('opens a photo full size, moves between them, and closes', async () => {
    withGallery();
    const thumbnails = await screen.findAllByRole('button', { name: /^Photo \d of 3$/ });

    await userEvent.click(thumbnails[1]);
    const viewer = screen.getByRole('dialog', { name: 'Gallery' });
    expect(viewer).toHaveTextContent('Photo 2 of 3');
    expect(document.body.style.overflow).toBe('hidden');
    expect(viewer.querySelector('img')).toHaveAttribute(
      'src',
      '/media/22222222-2222-4222-8222-222222222222.png',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(screen.getByRole('dialog', { name: 'Gallery' })).toHaveTextContent('Photo 3 of 3');

    // Past the end, back to the first.
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(screen.getByRole('dialog', { name: 'Gallery' })).toHaveTextContent('Photo 1 of 3');

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(screen.getAllByRole('button', { name: /^Photo \d of 3$/ })).toHaveLength(3);
  });

  it('closes the viewer from its close button', async () => {
    withGallery();
    await userEvent.click((await screen.findAllByRole('button', { name: /^Photo \d of 3$/ }))[0]);

    await userEvent.click(await screen.findByRole('button', { name: 'Close gallery' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('InvitationPage RSVP', () => {
  it('takes a guest’s reply and thanks them', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      events: [...invitation.events, melseEvent],
      site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
    });
    const receipt: CeremonyRsvpReceipt = {
      invitationId: 'rsvp-1',
      attendance: 'attending',
      partySize: 2,
      eventIds: ['event-2'],
      respondedAt: '2026-12-19T10:00:00.000Z',
    };
    vi.mocked(submitRsvp).mockResolvedValue(receipt);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const form = screen.getByRole('button', { name: 'Send RSVP' }).closest('form') as HTMLElement;
    await userEvent.type(within(form).getByLabelText('Full name'), 'Dawit Bekele');
    await userEvent.type(within(form).getByLabelText('Email (optional)'), 'dawit@example.com');
    await userEvent.click(within(form).getByRole('radio', { name: 'Joyfully accepts' }));

    // A party of two, coming to the melse only.
    expect(within(form).getByRole('status')).toHaveTextContent('1');
    await userEvent.click(within(form).getByRole('button', { name: 'One more guest' }));
    expect(within(form).getByRole('status')).toHaveTextContent('2');
    await userEvent.click(within(form).getByRole('checkbox', { name: 'Melse' }));
    await userEvent.type(
      within(form).getByLabelText('Message for the couple (optional)'),
      'Looking forward to it',
    );
    await userEvent.click(within(form).getByRole('button', { name: 'Send RSVP' }));

    expect(await screen.findByText('Thank you! Your reply has been received.')).toBeInTheDocument();
    expect(submitRsvp).toHaveBeenCalledWith(
      { organizationSlug: 'demo', slug: 'abebe-aster-abc234' },
      {
        guestName: 'Dawit Bekele',
        email: 'dawit@example.com',
        attendance: 'attending',
        partySize: 2,
        eventIds: ['event-2'],
        message: 'Looking forward to it',
      },
    );
    expect(screen.queryByRole('button', { name: 'Send RSVP' })).not.toBeInTheDocument();
  });

  it('keeps the form and says so when the reply could not be sent', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
    });
    vi.mocked(submitRsvp).mockRejectedValue(new ApiError(500, null));
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    await userEvent.type(screen.getByLabelText('Full name'), 'Dawit Bekele');
    await userEvent.click(screen.getByRole('radio', { name: 'Regretfully declines' }));
    await userEvent.click(screen.getByRole('button', { name: 'Send RSVP' }));

    expect(
      await screen.findByText('Could not send your reply. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveValue('Dawit Bekele');
  });

  it('says nothing until the guest says whether they are coming', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('button', { name: 'Send RSVP' })).toBeDisabled();
    expect(screen.queryByLabelText('Guests in your party')).not.toBeInTheDocument();
  });

  it('closes the form after the deadline', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: {
        ...DEFAULT_INVITATION_SITE,
        rsvp: { enabled: true, deadline: '2020-01-01', note: null },
      },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(
      screen.getByText('RSVPs are closed. Please reach out to the couple directly.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send RSVP' })).not.toBeInTheDocument();
  });

  it('says when to reply by, and what the couple asked', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: {
        ...DEFAULT_INVITATION_SITE,
        rsvp: { enabled: true, deadline: '2100-01-01', note: 'Please come early.' },
      },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText(/Please reply by Friday, 1 January 2100/)).toBeInTheDocument();
    expect(screen.getByText(/Please come early/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send RSVP' })).toBeInTheDocument();
  });

  it('leads the guest from the opening screen to the form', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
    });
    renderPage();

    // First the call to action on the opening screen, then the bar's own link.
    const calls = await screen.findAllByRole('link', { name: 'RSVP' });
    expect(calls).toHaveLength(2);
    expect(calls[0]).toHaveAttribute('href', '#rsvp');

    await userEvent.click(calls[1]);

    expect(window.location.hash).toBe('#rsvp');
  });
});

describe('InvitationPage cover', () => {
  it('shows the front of the invitation first when the couple asked for one', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: { ...DEFAULT_INVITATION_SITE, cover: { enabled: true, guestName: 'Ato Dawit' } },
    });
    renderPage();

    const cover = await screen.findByRole('dialog', { name: 'Open invitation' });
    expect(within(cover).getByText(/To Ato Dawit/)).toBeInTheDocument();
    expect(within(cover).getByText('09 · 01 · 2027')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();

    await userEvent.click(within(cover).getByRole('button', { name: 'Open invitation' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Abebe & Aster');
  });

  it('addresses the cover to everyone when no one is named', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      site: { ...DEFAULT_INVITATION_SITE, cover: { enabled: true, guestName: null } },
    });
    renderPage();

    const cover = await screen.findByRole('dialog', { name: 'Open invitation' });
    expect(within(cover).getByText('To our beloved family and friends')).toBeInTheDocument();
  });
});

describe('InvitationPage sharing', () => {
  it('puts the link on the clipboard, and says so for a moment', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Copy link' }));

    expect(writeText).toHaveBeenCalledWith('http://localhost:3000/');
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeInTheDocument();
  });

  it('keeps the button as it was when the clipboard is refused', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    const writeText = vi.fn().mockRejectedValue(new Error('refused'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Copy link' }));

    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('links to the apps guests share with', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    const link = 'http://localhost:3000/';
    const message = `You are invited to the wedding of Abebe & Aster: ${link}`;
    expect(screen.getByRole('link', { name: 'Share on WhatsApp' })).toHaveAttribute(
      'href',
      `https://wa.me/?text=${encodeURIComponent(message)}`,
    );
    expect(screen.getByRole('link', { name: 'Share on Telegram' })).toHaveAttribute(
      'href',
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=Abebe%20%26%20Aster`,
    );
    // Without the system's own share sheet, there is nothing to offer beyond these.
    expect(screen.queryByRole('button', { name: 'Share another way…' })).not.toBeInTheDocument();
  });

  it('offers the system’s own share sheet where there is one', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Share another way…' }));

    expect(share).toHaveBeenCalledWith({ title: 'Abebe & Aster', url: 'http://localhost:3000/' });
  });

  it('leads back to the house that made the invitation', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    expect(await screen.findByRole('link', { name: /Digital invitation by/ })).toHaveAttribute(
      'href',
      '/',
    );
  });
});

describe('InvitationPage with everything in Amharic', () => {
  it('keeps the section names and the programme in the invitation’s language', async () => {
    const dictionary = (await import('../../i18n/am/common.json')).default.invitation;
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      language: 'am',
      groomName: 'አበበ',
      brideName: 'አስተር',
      events: [...invitation.events, { ...melseEvent, name: 'መልስ' }],
      site: { ...fullSite, story: { ...fullSite.story, title: null } },
    });
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('heading', { name: dictionary.sections.story })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'መልስ' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: dictionary.guestBoxTitle })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: dictionary.rsvpSubmit })).toBeInTheDocument();
    expect(screen.getAllByText(dictionary.eventTypes.melse).length).toBeGreaterThan(0);
  });
});

describe('InvitationPage helpers', () => {
  it('has the invitation as its title', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(document.title).toBe('Abebe & Aster · WEDORA');
  });
});
