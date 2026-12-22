import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  DEFAULT_INVITATION_COLORS,
  DEFAULT_INVITATION_SITE,
  type CeremonyInvitation,
} from '@wedora/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateInvitationPage } from './CreateInvitationPage';
import { ApiError } from '../../lib/api/client';
import {
  createInvitation,
  getInvitation,
  listInvitations,
  updateInvitation,
  uploadCeremonyPhoto,
} from '../../lib/api/ceremony-invitations';
import { dictionaryFor } from '../../i18n/locale';
import { fullInvitation, fullSite, invitation } from '../../../test/invitation';
import { renderWithProviders } from '../../../test/render';

vi.mock('../../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/ceremony-invitations')>()),
  createInvitation: vi.fn(),
  listInvitations: vi.fn(),
  getInvitation: vi.fn(),
  updateInvitation: vi.fn(),
  uploadCeremonyPhoto: vi.fn(),
}));

const validDetails = {
  groomName: '  Abebe  ',
  brideName: 'Aster',
  ceremonyDate: '2027-01-09',
  ceremonyTime: '10:00',
  venueName: 'St. Mary Church',
};

const fields = new Map<string, HTMLElement>();

/**
 * The control a label names, looked up once. In the test DOM, matching a label walks every label
 * against every control, which is slow on a page with this many fields; the control itself stays
 * the same element until the page is drawn again from the start.
 */
function field<T extends HTMLElement = HTMLElement>(label: string): T {
  const known = fields.get(label);
  if (known?.isConnected) {
    return known as T;
  }
  const found = screen.getByLabelText<T>(label);
  fields.set(label, found);
  return found;
}

/**
 * Writes the ceremony's details into their fields, which are found by id: in the test DOM,
 * matching a label is slow on a page with this many of them, and this is done before most tests.
 */
function fill(details: Record<string, string>) {
  for (const [id, value] of Object.entries(details)) {
    fireEvent.change(document.getElementById(id) as HTMLElement, { target: { value } });
  }
}

function renderPage() {
  vi.mocked(listInvitations).mockResolvedValue([]);
  renderWithProviders(<CreateInvitationPage />, { route: '/create' });
}

describe('CreateInvitationPage', () => {
  beforeEach(() => {
    vi.mocked(createInvitation).mockReset();
    vi.mocked(listInvitations).mockReset();
    vi.mocked(getInvitation).mockReset();
    vi.mocked(updateInvitation).mockReset();
    vi.mocked(uploadCeremonyPhoto).mockReset();
  });

  it('lists a missing value under every required field and sends nothing', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    const messages = await screen.findAllByText('This field is required.');
    // Groom, bride, date, time and venue.
    expect(messages).toHaveLength(5);
    expect(createInvitation).not.toHaveBeenCalled();
  });

  it('clears a field’s message as soon as it is corrected', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    await userEvent.type(field("Groom's name"), 'Abebe');

    const messages = await screen.findAllByText('This field is required.');
    expect(messages).toHaveLength(4);
  });

  it('creates the invitation with cleaned-up values and shows the link', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    renderPage();
    fill(validDetails);

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    expect(await screen.findByText('Your invitation is live')).toBeInTheDocument();
    // The photo is the second argument; none was chosen.
    expect(createInvitation).toHaveBeenCalledWith(
      {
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
        // Nothing beyond the ceremony yet; the RSVP form is on for a new invitation.
        events: [],
        gallery: [],
        site: { ...DEFAULT_INVITATION_SITE, rsvp: { enabled: true, deadline: null, note: null } },
      },
      undefined,
    );
    expect(field('Copy link')).toHaveValue('http://localhost:3000/i/demo/abebe-aster-abc234');
    expect(screen.getByRole('link', { name: 'Open invitation' })).toHaveAttribute(
      'href',
      '/i/demo/abebe-aster-abc234',
    );
  });

  it('lets the couple choose the language of the invitation', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    renderPage();
    fill(validDetails);
    await userEvent.selectOptions(field('Language of the invitation'), 'am');

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    await screen.findByText('Your invitation is live');
    expect(createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'am' }),
      undefined,
    );
  });

  it('keeps what was typed and says so when the invitation could not be created', async () => {
    vi.mocked(createInvitation).mockRejectedValue(new ApiError(500, null));
    renderPage();
    fill(validDetails);

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    expect(
      await screen.findByText('We could not create your invitation. Please try again.'),
    ).toBeInTheDocument();
    expect(field("Groom's name")).toHaveValue('  Abebe  ');
    expect(screen.queryByText('Your invitation is live')).not.toBeInTheDocument();
  });

  it('lists the invitations that already exist', async () => {
    vi.mocked(listInvitations).mockResolvedValue([invitation]);
    renderWithProviders(<CreateInvitationPage />, { route: '/create' });

    const link = await screen.findByRole('link', { name: 'Abebe & Aster' });
    expect(link).toHaveAttribute('href', '/i/demo/abebe-aster-abc234');
    expect(screen.getByText(/Saturday, 9 January 2027 · 10:00/)).toBeInTheDocument();
  });

  it('adds a new invitation to the top of the list', async () => {
    vi.mocked(listInvitations).mockResolvedValue([invitation]);
    const newer = {
      ...invitation,
      id: 'wedding-2',
      title: 'Kebede & Mulu',
      slug: 'kebede-mulu-def567',
    };
    vi.mocked(createInvitation).mockResolvedValue(newer);
    renderWithProviders(<CreateInvitationPage />, { route: '/create' });
    await screen.findByRole('link', { name: 'Abebe & Aster' });
    fill(validDetails);

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    const list = screen.getByRole('region', { name: 'Your invitations' });
    const titles = await within(list).findAllByRole('link', { name: /&/ });
    expect(titles.map((link) => link.textContent)).toEqual(['Kebede & Mulu', 'Abebe & Aster']);
  });

  it('says so when the list cannot be loaded', async () => {
    vi.mocked(listInvitations).mockRejectedValue(new ApiError(0, null));
    renderWithProviders(<CreateInvitationPage />, { route: '/create' });

    expect(await screen.findByText('We could not load your invitations.')).toBeInTheDocument();
  });

  describe('photo', () => {
    const photoField = "Couple's photo (optional)";
    const photo = new File(['a photo'], 'us.jpg', { type: 'image/jpeg' });
    const tooLarge = 'The photo is too large. Choose one under 5 MB.';
    const notAnImage = 'The photo must be a JPEG, PNG or WebP image.';

    function fileNamed(name: string, type: string, size = 1024): File {
      const file = new File(['x'], name, { type });
      Object.defineProperty(file, 'size', { value: size });
      return file;
    }

    /**
     * Hands the field a file directly. The picker of a real browser can still deliver a file that
     * `accept` does not list (by switching the filter to all files), and the form must catch it.
     * userEvent.upload keeps to `accept`, so it cannot stand in for that.
     */
    function deliver(file: File) {
      fireEvent.change(field(photoField), { target: { files: [file] } });
    }

    it('sends the photo the couple chose with the other details', async () => {
      vi.mocked(createInvitation).mockResolvedValue({
        ...invitation,
        photoUrl: '/media/saved.jpg',
      });
      renderPage();
      fill(validDetails);
      await userEvent.upload(field(photoField), photo);

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('Your invitation is live');
      expect(createInvitation).toHaveBeenCalledWith(
        expect.objectContaining({ groomName: 'Abebe' }),
        photo,
      );
    });

    it('tells the reader what kind of file the field takes', () => {
      renderPage();

      const picker = field(photoField);
      expect(picker).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
      expect(picker).toHaveAccessibleDescription('JPEG, PNG or WebP, up to 5 MB.');
    });

    it('says when the photo is too large, and sends nothing', async () => {
      renderPage();
      fill(validDetails);
      const limit = 5 * 1024 * 1024;
      await userEvent.upload(field(photoField), fileNamed('big.jpg', 'image/jpeg', limit + 1));

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      expect(await screen.findByText(tooLarge)).toBeInTheDocument();
      expect(createInvitation).not.toHaveBeenCalled();
    });

    it('says when the file is not the right kind of image', async () => {
      renderPage();
      fill(validDetails);
      deliver(fileNamed('us.gif', 'image/gif'));

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      expect(await screen.findByText(notAnImage)).toBeInTheDocument();
      expect(createInvitation).not.toHaveBeenCalled();
    });

    it('forgets the message as soon as another photo is chosen', async () => {
      renderPage();
      fill(validDetails);
      deliver(fileNamed('us.gif', 'image/gif'));
      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));
      await screen.findByText(notAnImage);

      deliver(photo);

      expect(screen.queryByText(notAnImage)).not.toBeInTheDocument();
    });

    it('forgets the photo once the invitation is created', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invitation);
      renderPage();
      fill(validDetails);
      await userEvent.upload(field(photoField), photo);

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('Your invitation is live');
      expect(field<HTMLInputElement>(photoField).files).toHaveLength(0);
    });

    it('shows the reason the API gives when it refuses the photo', async () => {
      vi.mocked(createInvitation).mockRejectedValue(
        new ApiError(400, {
          message: 'Validation failed',
          errors: [{ path: 'photo', message: 'The photo must be a JPEG, PNG or WebP image' }],
        }),
      );
      renderPage();
      fill(validDetails);
      await userEvent.upload(field(photoField), photo);

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      expect(await screen.findByText(notAnImage)).toBeInTheDocument();
      expect(field(photoField)).toHaveAttribute('aria-invalid', 'true');
    });

    it('says the photo is too large when the API cut the upload off', async () => {
      vi.mocked(createInvitation).mockRejectedValue(
        new ApiError(413, { message: 'File too large', statusCode: 413 }),
      );
      renderPage();
      fill(validDetails);
      await userEvent.upload(field(photoField), photo);

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      expect(await screen.findByText(tooLarge)).toBeInTheDocument();
    });

    it('keeps the chosen photo when the invitation could not be created', async () => {
      vi.mocked(createInvitation).mockRejectedValue(new ApiError(500, null));
      renderPage();
      fill(validDetails);
      await userEvent.upload(field(photoField), photo);

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('We could not create your invitation. Please try again.');
      expect(field<HTMLInputElement>(photoField).files?.[0]).toBe(photo);
    });
  });

  describe('colors', () => {
    it('lets the couple pick one of the preset color palettes and updates the preview', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invitation);
      renderPage();
      fill(validDetails);

      await userEvent.click(screen.getByRole('radio', { name: 'Emerald & Gold' }));

      const previewCard = document.querySelector('.invitation-site') as HTMLElement;
      expect(previewCard.style.getPropertyValue('--color-card')).toBe('#0f3d2e');
      expect(previewCard.style.getPropertyValue('--color-accent')).toBe('#d4af37');
      expect(previewCard.style.getPropertyValue('--color-ink')).toBe('#f8f4e8');

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('Your invitation is live');
      expect(createInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          colors: {
            preset: 'emerald-gold',
            cardColor: '#0f3d2e',
            accentColor: '#d4af37',
            textColor: '#f8f4e8',
          },
        }),
        undefined,
      );
    });

    it('lets the couple choose any custom color they want via picker or hex code', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invitation);
      renderPage();
      fill(validDetails);

      fireEvent.change(field('Section background'), {
        target: { value: '#1e293b' },
      });
      fireEvent.change(field('Accent hex'), {
        target: { value: '#f59e0b' },
      });
      fireEvent.change(field('Text color'), { target: { value: '#f8fafc' } });

      expect(screen.getByRole('radio', { name: 'Custom' })).toBeChecked();
      const previewCard = document.querySelector('.invitation-site') as HTMLElement;
      expect(previewCard.style.getPropertyValue('--color-card')).toBe('#1e293b');
      expect(previewCard.style.getPropertyValue('--color-accent')).toBe('#f59e0b');
      expect(previewCard.style.getPropertyValue('--color-ink')).toBe('#f8fafc');

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('Your invitation is live');
      expect(createInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          colors: {
            preset: 'custom',
            cardColor: '#1e293b',
            accentColor: '#f59e0b',
            textColor: '#f8fafc',
          },
        }),
        undefined,
      );
    });

    it('warns gently when custom card and text colors have low contrast', () => {
      renderPage();

      fireEvent.change(field('Section background'), {
        target: { value: '#ffffff' },
      });
      fireEvent.change(field('Text color'), { target: { value: '#eeeeee' } });

      expect(
        screen.getByText(
          'Text and background colors are close in brightness — guests may find it hard to read.',
        ),
      ).toBeInTheDocument();
    });
  });

  describe('editing', () => {
    it('shows an Edit link beside each invitation in the list', async () => {
      vi.mocked(listInvitations).mockResolvedValue([invitation]);
      renderWithProviders(<CreateInvitationPage />, { route: '/create' });

      const editLink = await screen.findByRole('link', { name: 'Edit' });
      expect(editLink).toHaveAttribute('href', '/edit/demo/abebe-aster-abc234');
    });

    it('loads an existing invitation, saves edits, and updates the list', async () => {
      const existing = {
        ...invitation,
        photoUrl: '/media/couple.jpg',
        message: 'Join us!',
        colors: {
          preset: 'royal-navy',
          cardColor: '#14243b',
          accentColor: '#d9b56c',
          textColor: '#f7f5f0',
        },
      };
      const updated = {
        ...existing,
        groomName: 'Kebede',
        title: 'Kebede & Aster',
        photoUrl: null,
        colors: {
          preset: 'emerald-gold',
          cardColor: '#0f3d2e',
          accentColor: '#d4af37',
          textColor: '#f8f4e8',
        },
      };
      vi.mocked(listInvitations).mockResolvedValue([existing]);
      vi.mocked(getInvitation).mockResolvedValue(existing);
      vi.mocked(updateInvitation).mockResolvedValue(updated);

      renderWithProviders(<CreateInvitationPage />, {
        route: '/edit/demo/abebe-aster-abc234',
        path: '/edit/:organizationSlug/:weddingSlug',
      });

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Edit your ceremony invitation' }),
      ).toBeInTheDocument();
      expect(field("Groom's name")).toHaveValue('Abebe');
      expect(field('Ceremony date')).toHaveValue('2027-01-09');
      expect(field('Ceremony time')).toHaveValue('10:00');
      expect(screen.getByRole('radio', { name: 'Royal Navy' })).toBeChecked();

      fireEvent.change(field("Groom's name"), { target: { value: 'Kebede' } });
      await userEvent.click(screen.getByRole('radio', { name: 'Emerald & Gold' }));
      await userEvent.click(field('Remove current photo'));
      await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      expect(await screen.findByText('Your invitation has been updated')).toBeInTheDocument();
      expect(updateInvitation).toHaveBeenCalledWith(
        'demo',
        'abebe-aster-abc234',
        expect.objectContaining({
          groomName: 'Kebede',
          removePhoto: true,
          colors: {
            preset: 'emerald-gold',
            cardColor: '#0f3d2e',
            accentColor: '#d4af37',
            textColor: '#f8f4e8',
          },
        }),
        undefined,
      );
      expect(await screen.findByRole('link', { name: 'Kebede & Aster' })).toBeInTheDocument();
    });

    it('tells the user when the invitation to edit does not exist', async () => {
      vi.mocked(listInvitations).mockResolvedValue([]);
      vi.mocked(getInvitation).mockRejectedValue(new ApiError(404, null));

      renderWithProviders(<CreateInvitationPage />, {
        route: '/edit/demo/missing',
        path: '/edit/:organizationSlug/:weddingSlug',
      });

      expect(
        await screen.findByText('We could not find that invitation to edit.'),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Back to create' })).toHaveAttribute(
        'href',
        '/create',
      );
    });
  });

  describe('Google Maps venue location', () => {
    it('automatically adds a Google Maps link and map preview when the user enters a venue', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invitation);
      renderPage();
      fill(validDetails);

      expect(screen.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute(
        'href',
        'https://www.google.com/maps/search/?api=1&query=St.%20Mary%20Church',
      );
      expect(await screen.findByTitle('Venue map')).toHaveAttribute(
        'src',
        'https://maps.google.com/maps?q=St.%20Mary%20Church&z=15&output=embed',
      );
    });

    it('shows the created invitation card after creating an invitation', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invitation);
      renderPage();
      fill(validDetails);

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      expect(await screen.findByText('Your invitation is live')).toBeInTheDocument();
      // The invitation just created. The live preview shows the site, which is no card.
      expect(screen.getAllByRole('article')).toHaveLength(1);
      // The card is a postcard: it carries a button on each of its two sides, and turns over.
      const flipButtons = screen.getAllByRole('button', { name: 'Turn the card over' });
      expect(flipButtons).toHaveLength(2);
      await userEvent.click(flipButtons[0]!);
      expect(document.querySelector('.invitation--flipped')).not.toBeNull();
      expect(screen.getAllByRole('link', { name: 'Open dashboard' })[0]).toHaveAttribute(
        'href',
        '/dashboard',
      );
    });

    it('allows refining the pin with a custom Google Maps link or current location', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invitation);
      const getCurrentPosition = vi.fn((success: PositionCallback) => {
        success({
          coords: { latitude: 9.0192, longitude: 38.7525 } as GeolocationCoordinates,
          timestamp: Date.now(),
        } as GeolocationPosition);
      });
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: { getCurrentPosition },
      });

      renderPage();
      fill(validDetails);
      await userEvent.click(screen.getByText('Refine Google Maps pin (optional)'));
      await userEvent.click(screen.getByRole('button', { name: 'Use current location' }));

      expect(field('Custom Google Maps link (optional)')).toHaveValue(
        'https://www.google.com/maps?q=9.0192,38.7525',
      );

      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('Your invitation is live');
      expect(createInvitation).toHaveBeenCalledWith(
        expect.objectContaining({ venueMapsUrl: 'https://www.google.com/maps?q=9.0192,38.7525' }),
        undefined,
      );
    });

    it('lets the ceremony owner select background music for the invitation', async () => {
      vi.mocked(createInvitation).mockResolvedValue({
        ...invitation,
        music: {
          preset: 'tizita-romance',
          title: 'Tizita Romantic Strings (Traditional Instrumental)',
          url: null,
        },
      });
      renderPage();
      fill(validDetails);

      await userEvent.selectOptions(field('Music selection'), 'tizita-romance');
      await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

      await screen.findByText('Your invitation is live');
      expect(createInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          musicPreset: 'tizita-romance',
          musicTitle: 'Tizita Romantic Strings (Traditional Instrumental)',
        }),
        undefined,
      );
    });
  });
});

describe('CreateInvitationPage: the rest of the site', () => {
  const galleryField = 'Gallery photos (optional)';
  const tooLarge = 'The photo is too large. Choose one under 5 MB.';
  const uploadFailed =
    'Could not upload a photo. Make sure it is a JPEG, PNG or WebP image under 5 MB.';
  const firstPhoto = '/media/11111111-1111-4111-8111-111111111111.jpg';
  const secondPhoto = '/media/22222222-2222-4222-8222-222222222222.jpg';
  const photo = (name: string) => new File(['a photo'], name, { type: 'image/jpeg' });

  /** The part of the studio that shows the invitation while the couple fills in the form. */
  function livePreview(): HTMLElement {
    return screen.getByRole('region', { name: 'Live preview' });
  }

  function renderEditing(existing: CeremonyInvitation) {
    vi.mocked(listInvitations).mockResolvedValue([existing]);
    vi.mocked(getInvitation).mockResolvedValue(existing);
    renderWithProviders(<CreateInvitationPage />, {
      route: '/edit/demo/abebe-aster-abc234',
      path: '/edit/:organizationSlug/:weddingSlug',
    });
  }

  it('shows the invitation as the couple fills it in, and sends nothing from it', async () => {
    renderPage();
    // Until the couple writes their names, the preview stands in with "Groom" and "Bride".
    expect(await screen.findByRole('heading', { level: 2, name: 'Groom & Bride' })).toBeVisible();
    fill(validDetails);
    fireEvent.change(field('Invitation line (optional)'), {
      target: { value: 'Come and celebrate with us.' },
    });

    const live = within(livePreview());
    expect(live.getByRole('heading', { level: 2, name: 'Abebe & Aster' })).toBeInTheDocument();
    expect(live.getByText('Come and celebrate with us.')).toBeInTheDocument();
    expect(live.getByText('Saturday, 9 January 2027')).toBeInTheDocument();
    expect(live.getByRole('heading', { name: 'St. Mary Church' })).toBeInTheDocument();
    // The page has one title of its own; the preview's names come one level down.
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    // The forms of the invitation are shown, but a preview sends nothing and loads no map.
    expect(live.getByRole('button', { name: 'Send RSVP' })).toBeDisabled();
    expect(live.getByRole('button', { name: 'Send message' })).toBeDisabled();
    expect(live.queryByTitle('Venue location on Google Maps')).not.toBeInTheDocument();
  });

  it('adds a celebration, shows it at once, and sends it with the invitation', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    renderPage();
    fill(validDetails);

    await userEvent.selectOptions(field('Event type'), 'melse');

    // A new celebration starts on the day of the ceremony, named after its kind.
    expect(field('Event name')).toHaveValue('Melse');
    expect(field('Date')).toHaveValue('2027-01-09');
    fireEvent.change(field('Start time'), { target: { value: '13:00' } });
    fireEvent.change(field('End time (optional)'), {
      target: { value: '18:00' },
    });
    fireEvent.change(field('Venue (optional)'), {
      target: { value: 'Meskel Square Hall' },
    });

    const live = within(livePreview());
    expect(live.getByRole('heading', { name: 'Melse' })).toBeInTheDocument();
    expect(live.getByText('13:00')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    await screen.findByText('Your invitation is live');
    expect(createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        events: [
          expect.objectContaining({
            type: 'melse',
            name: 'Melse',
            date: '2027-01-09',
            startTime: '13:00',
            endTime: '18:00',
            venueName: 'Meskel Square Hall',
          }),
        ],
      }),
      undefined,
    );
  });

  it('says what is missing from an added celebration, under its own fields', async () => {
    renderPage();
    fill(validDetails);
    await userEvent.selectOptions(field('Event type'), 'melse');

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    expect(createInvitation).not.toHaveBeenCalled();
    expect(field('Start time')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByText('This field is required.')).toBeInTheDocument();
  });

  it('takes a celebration out again', async () => {
    renderPage();
    await userEvent.selectOptions(field('Event type'), 'melse');

    await userEvent.click(screen.getByRole('button', { name: 'Remove 1' }));

    expect(screen.queryByLabelText('Event name')).not.toBeInTheDocument();
  });

  it('lets the couple write their story, and shows it at once', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Add milestone' }));
    fireEvent.change(field('Date or year'), { target: { value: '2017' } });
    fireEvent.change(field('Title'), { target: { value: 'We met' } });

    const live = within(livePreview());
    expect(live.getByRole('heading', { name: 'Our story' })).toBeInTheDocument();
    expect(live.getByRole('heading', { name: 'We met' })).toBeInTheDocument();
    expect(live.getByText('2017')).toBeInTheDocument();
  });

  it('saves each gallery photo as it is chosen, and sends the photos with the invitation', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    vi.mocked(uploadCeremonyPhoto)
      .mockResolvedValueOnce({ url: firstPhoto })
      .mockResolvedValueOnce({ url: secondPhoto });
    renderPage();
    fill(validDetails);

    await userEvent.upload(field(galleryField), [photo('one.jpg'), photo('two.jpg')]);

    // Both photos arrive, one after the other: neither replaces the other.
    expect(await screen.findAllByRole('button', { name: /^Remove photo \d$/ })).toHaveLength(2);
    expect(uploadCeremonyPhoto).toHaveBeenCalledTimes(2);
    expect(within(livePreview()).getAllByRole('button', { name: /^Photo \d of 2$/ })).toHaveLength(
      2,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    await screen.findByText('Your invitation is live');
    expect(createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({ gallery: [{ url: firstPhoto }, { url: secondPhoto }] }),
      undefined,
    );
  });

  it('says when a photo is too large, and sends nothing', async () => {
    renderPage();
    const big = photo('big.jpg');
    Object.defineProperty(big, 'size', { value: 5 * 1024 * 1024 + 1 });

    await userEvent.upload(field(galleryField), big);

    expect(await screen.findByText(tooLarge)).toBeInTheDocument();
    expect(field(galleryField)).toHaveAttribute('aria-invalid', 'true');
    expect(uploadCeremonyPhoto).not.toHaveBeenCalled();
  });

  it('says when a photo could not be saved', async () => {
    vi.mocked(uploadCeremonyPhoto).mockRejectedValue(new ApiError(500, null));
    renderPage();

    await userEvent.upload(field(galleryField), photo('one.jpg'));

    expect(await screen.findByText(uploadFailed)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Remove photo/ })).not.toBeInTheDocument();
  });

  it('takes a photo out of the gallery', async () => {
    vi.mocked(uploadCeremonyPhoto).mockResolvedValue({ url: firstPhoto });
    renderPage();
    await userEvent.upload(field(galleryField), photo('one.jpg'));
    await screen.findByRole('button', { name: 'Remove photo 1' });

    await userEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));

    expect(screen.queryByRole('button', { name: /^Remove photo/ })).not.toBeInTheDocument();
    expect(
      within(livePreview()).queryByRole('heading', { name: 'Gallery' }),
    ).not.toBeInTheDocument();
  });

  it('fills in the questions, the people to contact and the design, and sends them', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    renderPage();
    fill(validDetails);

    await userEvent.click(screen.getByRole('button', { name: 'Add question' }));
    fireEvent.change(field('Question'), {
      target: { value: 'Can I bring children?' },
    });
    fireEvent.change(field('Answer'), {
      target: { value: 'Yes, children are welcome.' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    fireEvent.change(field('Name'), { target: { value: 'Dawit Bekele' } });
    fireEvent.change(field('Role (optional)'), { target: { value: 'Best man' } });
    fireEvent.change(
      within(screen.getByRole('form', { name: 'Create your ceremony invitation' })).getByLabelText(
        'Email (optional)',
      ),
      {
        target: { value: 'dawit@example.com' },
      },
    );

    await userEvent.click(screen.getByRole('radio', { name: 'Botanical' }));
    await userEvent.selectOptions(field('Show the date in'), 'ethiopian');
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Show a cover page that guests open first' }),
    );
    fireEvent.change(field('Who the invitation is addressed to'), {
      target: { value: 'Ato Dawit' },
    });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Guest book (ceremony wishes)' }));

    expect(livePreview().querySelector('.invitation-site')).toHaveAttribute(
      'data-style',
      'botanical',
    );
    const live = within(livePreview());
    expect(live.getByText('Can I bring children?')).toBeInTheDocument();
    expect(live.getByRole('heading', { name: 'Dawit Bekele' })).toBeInTheDocument();
    expect(live.getByText('Ethiopian')).toBeInTheDocument();
    expect(live.queryByText('Gregorian')).not.toBeInTheDocument();
    expect(
      live.queryByRole('heading', { name: 'Leave a Ceremony Message' }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    await screen.findByText('Your invitation is live');
    expect(createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        site: expect.objectContaining({
          style: 'botanical',
          calendar: 'ethiopian',
          faq: [{ question: 'Can I bring children?', answer: 'Yes, children are welcome.' }],
          contacts: [
            { name: 'Dawit Bekele', role: 'Best man', phone: null, email: 'dawit@example.com' },
          ],
          features: { countdown: true, wishes: false, map: true, share: true },
          cover: { enabled: true, guestName: 'Ato Dawit' },
        }),
      }),
      undefined,
    );
  });

  it('puts the API’s message under the field of the form it is about, and forgets it once corrected', async () => {
    vi.mocked(createInvitation).mockRejectedValue(
      new ApiError(400, {
        message: 'Validation failed',
        errors: [{ path: 'site.contacts.0.email', message: 'Enter a valid email address' }],
      }),
    );
    renderPage();
    fill(validDetails);
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    fireEvent.change(field('Name'), { target: { value: 'Dawit Bekele' } });
    fireEvent.change(
      within(screen.getByRole('form', { name: 'Create your ceremony invitation' })).getByLabelText(
        'Email (optional)',
      ),
      {
        target: { value: 'dawit@example.com' },
      },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(
      within(screen.getByRole('form', { name: 'Create your ceremony invitation' })).getByLabelText(
        'Email (optional)',
      ),
    ).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(
      within(screen.getByRole('form', { name: 'Create your ceremony invitation' })).getByLabelText(
        'Email (optional)',
      ),
      {
        target: { value: 'dawit.bekele@example.com' },
      },
    );

    expect(screen.queryByText('Enter a valid email address.')).not.toBeInTheDocument();
  });

  it('leads from the list of sections to the group further down', async () => {
    renderPage();

    const list = screen.getByRole('navigation', { name: 'Sections of this form' });
    expect(within(list).getAllByRole('link')).toHaveLength(6);
    await userEvent.click(within(list).getByRole('link', { name: 'Design' }));

    // The group is where the keyboard is now, and the address of the page is left as it was.
    expect(document.activeElement).toHaveAttribute('id', 'studio-design');
    expect(window.location.hash).toBe('');
  });

  it('loads everything that was saved into the form', async () => {
    renderEditing({
      ...fullInvitation,
      site: {
        ...fullInvitation.site!,
        style: 'botanical',
        calendar: 'ethiopian',
        cover: { enabled: true, guestName: 'Ato Dawit' },
      },
    });

    expect(await screen.findByLabelText('Event name')).toHaveValue('Melse');
    expect(field('Start time')).toHaveValue('13:00');
    expect(field('End time (optional)')).toHaveValue('18:00');
    expect(field('Invitation line (optional)')).toHaveValue(
      'Together with our families, we invite you to celebrate with us.',
    );
    expect(field('Story title (optional)')).toHaveValue('How we met');
    expect(screen.getAllByLabelText('Title').map((field) => field)).toEqual([
      expect.objectContaining({ value: 'We met' }),
      expect.objectContaining({ value: 'The proposal' }),
    ]);
    expect(screen.getByRole('radio', { name: 'Botanical' })).toBeChecked();
    expect(field('Show the date in')).toHaveValue('ethiopian');
    expect(field('Who the invitation is addressed to')).toHaveValue('Ato Dawit');
    expect(screen.getByRole('checkbox', { name: 'Accept RSVPs on the invitation' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Remove photo 3' })).toBeInTheDocument();
    expect(
      within(livePreview()).getByRole('heading', { name: 'The proposal' }),
    ).toBeInTheDocument();
  });

  it('keeps the RSVP form off for an invitation saved before the site existed', async () => {
    renderEditing({ ...invitation, site: null });

    await screen.findByRole('heading', { level: 1, name: 'Edit your ceremony invitation' });

    const rsvp = screen.getByRole('checkbox', { name: 'Accept RSVPs on the invitation' });
    expect(rsvp).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'Send RSVP' })).not.toBeInTheDocument();
    expect(within(livePreview()).queryByLabelText('Full name')).not.toBeInTheDocument();
  });

  it('saves a change to the site of an existing invitation', async () => {
    const updated = { ...invitation, site: fullSite };
    vi.mocked(updateInvitation).mockResolvedValue(updated);
    renderEditing(invitation);

    await screen.findByRole('heading', { level: 1, name: 'Edit your ceremony invitation' });
    fireEvent.change(field('Invitation line (optional)'), {
      target: { value: 'Come and celebrate with us.' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Your invitation has been updated')).toBeInTheDocument();
    expect(updateInvitation).toHaveBeenCalledWith(
      'demo',
      'abebe-aster-abc234',
      expect.objectContaining({
        site: expect.objectContaining({
          intro: 'Come and celebrate with us.',
          story: expect.objectContaining({ milestones: [] }),
        }),
        events: [],
        gallery: [],
      }),
      undefined,
    );
  });

  it('names each event in the language of the invitation', async () => {
    renderPage();
    fill(validDetails);
    await userEvent.selectOptions(field('Language of the invitation'), 'am');

    await userEvent.selectOptions(field('Event type'), 'melse');

    // The celebration is named in the language the invitation is written in.
    const amharic = dictionaryFor('am');
    expect(field('Event name')).toHaveValue(amharic.invitation.eventTypes.melse);
  });
});
