import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateInvitationPage } from './CreateInvitationPage';
import { ApiError } from '../../lib/api/client';
import { createInvitation, listInvitations } from '../../lib/api/ceremony-invitations';
import { invitation } from '../../../test/invitation';
import { renderWithProviders } from '../../../test/render';

vi.mock('../../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/ceremony-invitations')>()),
  createInvitation: vi.fn(),
  listInvitations: vi.fn(),
  getInvitation: vi.fn(),
}));

const validDetails = {
  "Groom's name": '  Abebe  ',
  "Bride's name": 'Aster',
  'Ceremony date': '2027-01-09',
  'Ceremony time': '10:00',
  Venue: 'St. Mary Church',
};

function fill(details: Record<string, string>) {
  for (const [label, value] of Object.entries(details)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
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

    await userEvent.type(screen.getByLabelText("Groom's name"), 'Abebe');

    const messages = await screen.findAllByText('This field is required.');
    expect(messages).toHaveLength(4);
  });

  it('creates the invitation with cleaned-up values and shows the link', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    renderPage();
    fill(validDetails);

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    expect(await screen.findByText('Your invitation is live')).toBeInTheDocument();
    expect(createInvitation).toHaveBeenCalledWith({
      groomName: 'Abebe',
      brideName: 'Aster',
      ceremonyDate: '2027-01-09',
      ceremonyTime: '10:00',
      venueName: 'St. Mary Church',
      venueAddress: '',
      message: '',
      language: 'en',
      timeZone: 'Africa/Addis_Ababa',
    });
    expect(screen.getByLabelText('Copy link')).toHaveValue(
      'http://localhost:3000/i/demo/abebe-aster-abc234',
    );
    expect(screen.getByRole('link', { name: 'Open invitation' })).toHaveAttribute(
      'href',
      '/i/demo/abebe-aster-abc234',
    );
  });

  it('lets the couple choose the language of the invitation', async () => {
    vi.mocked(createInvitation).mockResolvedValue(invitation);
    renderPage();
    fill(validDetails);
    await userEvent.selectOptions(screen.getByLabelText('Language of the invitation'), 'am');

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    await screen.findByText('Your invitation is live');
    expect(createInvitation).toHaveBeenCalledWith(expect.objectContaining({ language: 'am' }));
  });

  it('keeps what was typed and says so when the invitation could not be created', async () => {
    vi.mocked(createInvitation).mockRejectedValue(new ApiError(500, null));
    renderPage();
    fill(validDetails);

    await userEvent.click(screen.getByRole('button', { name: 'Create invitation' }));

    expect(
      await screen.findByText('We could not create your invitation. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Groom's name")).toHaveValue('  Abebe  ');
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

    const titles = await screen.findAllByRole('link', { name: /&/ });
    expect(titles.map((link) => link.textContent)).toEqual(['Kebede & Mulu', 'Abebe & Aster']);
  });

  it('says so when the list cannot be loaded', async () => {
    vi.mocked(listInvitations).mockRejectedValue(new ApiError(0, null));
    renderWithProviders(<CreateInvitationPage />, { route: '/create' });

    expect(await screen.findByText('We could not load your invitations.')).toBeInTheDocument();
  });
});
