import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { getInvitation, listInvitations } from '../lib/api/ceremony-invitations';
import { invitation } from '../../test/invitation';
import { renderWithProviders } from '../../test/render';

vi.mock('../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api/ceremony-invitations')>()),
  createInvitation: vi.fn(),
  listInvitations: vi.fn(),
  getInvitation: vi.fn(),
}));

describe('App', () => {
  it('shows the home page at /', () => {
    renderWithProviders(<App />, { route: '/' });

    expect(screen.getByRole('heading', { level: 1, name: 'WEDORA' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create your invitation' })).toHaveAttribute(
      'href',
      '/create',
    );
  });

  it('opens the create form from the home page', async () => {
    vi.mocked(listInvitations).mockResolvedValue([]);
    renderWithProviders(<App />, { route: '/' });

    await userEvent.click(screen.getByRole('link', { name: 'Create your invitation' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your ceremony invitation' }),
    ).toBeInTheDocument();
  });

  it('shows the invitation at its link', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderWithProviders(<App />, { route: '/i/demo/abebe-aster-abc234' });

    expect(await screen.findByText('St. Mary Church')).toBeInTheDocument();
    expect(getInvitation).toHaveBeenCalledWith('demo', 'abebe-aster-abc234');
  });

  it('sends any other address back to the home page', async () => {
    renderWithProviders(<App />, { route: '/nowhere' });

    expect(await screen.findByRole('heading', { level: 1, name: 'WEDORA' })).toBeInTheDocument();
  });
});
