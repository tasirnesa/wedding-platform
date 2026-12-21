import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AuthUser } from '@wedora/shared';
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
  listGuestMessages: vi.fn().mockResolvedValue([]),
}));

vi.mock('../lib/api/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api/auth')>()),
  getSetupStatus: vi.fn().mockResolvedValue({ hasAdmin: true }),
  listUsers: vi.fn().mockResolvedValue([]),
}));

const testCustomer: AuthUser = {
  id: 'cust-1',
  fullName: 'Abel Mekonnen',
  email: 'abel@wedora.et',
  phone: null,
  status: 'active',
  platformRoles: ['customer'],
  organizations: [],
  createdAt: '2026-12-15T10:00:00.000Z',
};

const testAdmin: AuthUser = {
  ...testCustomer,
  id: 'admin-1',
  fullName: 'Platform Admin',
  email: 'admin@wedora.et',
  platformRoles: ['admin'],
};

describe('App', () => {
  it('shows the home page at /', () => {
    renderWithProviders(<App />, { route: '/' });

    expect(screen.getByRole('heading', { level: 1, name: 'WEDORA' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create your invitation' })).toHaveAttribute(
      'href',
      '/create',
    );
  });

  it('opens the create form from the home page when signed in', async () => {
    vi.mocked(listInvitations).mockResolvedValue([]);
    renderWithProviders(<App />, { route: '/', initialUser: testCustomer });

    await userEvent.click(screen.getByRole('link', { name: 'Create your invitation' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your ceremony invitation' }),
    ).toBeInTheDocument();
  });

  it('shows the invitation at its link', async () => {
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderWithProviders(<App />, { route: '/i/demo/abebe-aster-abc234' });

    // The venue is named on the opening screen and again under the date.
    expect(await screen.findAllByText('St. Mary Church')).not.toHaveLength(0);
    expect(getInvitation).toHaveBeenCalledWith('demo', 'abebe-aster-abc234');
  });

  it('opens the customer dashboard at /dashboard for authenticated users', async () => {
    renderWithProviders(<App />, { route: '/dashboard', initialUser: testCustomer });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Abel & Helen' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Publication Readiness')).toBeInTheDocument();
    expect(screen.getByText('RSVP Tracker')).toBeInTheDocument();
  });

  it('opens the admin console at /admin for admins', async () => {
    vi.mocked(listInvitations).mockResolvedValue([invitation]);
    renderWithProviders(<App />, { route: '/admin', initialUser: testAdmin });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Welcome to WEDORA Admin Console',
      }),
    ).toBeInTheDocument();
  });

  it('opens the invitation editor at /edit/:organizationSlug/:weddingSlug', async () => {
    vi.mocked(listInvitations).mockResolvedValue([invitation]);
    vi.mocked(getInvitation).mockResolvedValue(invitation);
    renderWithProviders(<App />, {
      route: '/edit/demo/abebe-aster-abc234',
      initialUser: testCustomer,
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit your ceremony invitation' }),
    ).toBeInTheDocument();
  });

  it('sends any other address back to the home page', async () => {
    renderWithProviders(<App />, { route: '/nowhere' });

    expect(await screen.findByRole('heading', { level: 1, name: 'WEDORA' })).toBeInTheDocument();
  });
});
