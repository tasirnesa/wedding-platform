import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InvitationPage } from './InvitationPage';
import { ApiError } from '../../lib/api/client';
import { getInvitation } from '../../lib/api/ceremony-invitations';
import { invitation } from '../../../test/invitation';
import { renderWithProviders } from '../../../test/render';

vi.mock('../../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/ceremony-invitations')>()),
  createInvitation: vi.fn(),
  listInvitations: vi.fn(),
  getInvitation: vi.fn(),
}));

function renderPage() {
  renderWithProviders(<InvitationPage />, {
    route: '/i/demo/abebe-aster-abc234',
    path: '/i/:organizationSlug/:weddingSlug',
  });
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
    expect(screen.getByText('St. Mary Church')).toBeInTheDocument();
    expect(screen.getByText(/invite you to celebrate their wedding ceremony/)).toBeInTheDocument();
  });

  it('is written in the language the couple chose', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      language: 'am',
      groomName: 'አበበ',
      brideName: 'አስተር',
    });
    renderPage();

    const invitationCard = await screen.findByRole('article');
    expect(invitationCard).toHaveAttribute('lang', 'am');
    expect(invitationCard).toHaveTextContent('አበበ');
    expect(screen.getByText('ሥርዓቱ')).toBeInTheDocument();
    expect(screen.getByText('ቦታ')).toBeInTheDocument();
    expect(screen.getByText('ቅዳሜ 9 ጃንዋሪ 2027')).toBeInTheDocument();
  });

  it('shows the address and the couple’s message when they have them', async () => {
    vi.mocked(getInvitation).mockResolvedValue({
      ...invitation,
      message: 'We would be honoured by your presence.',
      ceremony: { ...invitation.ceremony, venueAddress: 'Bole Road' },
    });
    renderPage();

    expect(await screen.findByText('Bole Road')).toBeInTheDocument();
    expect(screen.getByText('We would be honoured by your presence.')).toBeInTheDocument();
  });

  it('leaves the address and message out when there are none', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderPage();

    await screen.findByRole('article');
    expect(screen.getByText('St. Mary Church').children).toHaveLength(0);
    expect(document.querySelector('.invitation__message')).not.toBeInTheDocument();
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

    expect(await screen.findByText('St. Mary Church')).toBeInTheDocument();
    expect(getInvitation).toHaveBeenCalledTimes(2);
  });
});
