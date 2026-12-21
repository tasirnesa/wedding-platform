import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AuthSession, AuthUser } from '@wedora/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
import {
  getSetupStatus,
  loginAccount,
  registerAccount,
  setupInitialAdmin,
} from '../../lib/api/auth';
import { listInvitations } from '../../lib/api/ceremony-invitations';
import { renderWithProviders } from '../../../test/render';

vi.mock('../../lib/api/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/auth')>()),
  getSetupStatus: vi.fn(),
  loginAccount: vi.fn(),
  registerAccount: vi.fn(),
  setupInitialAdmin: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/ceremony-invitations')>()),
  listInvitations: vi.fn().mockResolvedValue([]),
}));

const customerUser: AuthUser = {
  id: 'cust-1',
  fullName: 'Abel Mekonnen',
  email: 'abel@wedora.et',
  phone: '+251911223344',
  status: 'active',
  platformRoles: ['customer'],
  organizations: [
    {
      id: 'org-1',
      name: 'Abel & Helen',
      slug: 'abel-helen',
      organizationType: 'individual',
      role: 'owner',
    },
  ],
  createdAt: '2026-12-15T10:00:00.000Z',
};

const adminUser: AuthUser = {
  id: 'admin-1',
  fullName: 'Selam Admin',
  email: 'admin@wedora.et',
  phone: null,
  status: 'active',
  platformRoles: ['admin'],
  organizations: [],
  createdAt: '2026-12-15T10:00:00.000Z',
};

describe('Auth pages and role-based routing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(getSetupStatus).mockResolvedValue({ hasAdmin: true });
    vi.mocked(listInvitations).mockResolvedValue([]);
  });

  it('redirects customer users to /dashboard after sign in', async () => {
    const session: AuthSession = {
      accessToken: 'tok-cust',
      refreshToken: 'ref-cust',
      user: customerUser,
    };
    vi.mocked(loginAccount).mockResolvedValue(session);

    renderWithProviders(<App />, { route: '/login' });

    await userEvent.type(screen.getByLabelText('Email or phone number'), 'abel@wedora.et');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Abel & Helen' }),
    ).toBeInTheDocument();
  });

  it('redirects admin users to /admin after sign in', async () => {
    const session: AuthSession = {
      accessToken: 'tok-adm',
      refreshToken: 'ref-adm',
      user: adminUser,
    };
    vi.mocked(loginAccount).mockResolvedValue(session);

    renderWithProviders(<App />, { route: '/login' });

    await userEvent.type(screen.getByLabelText('Email or phone number'), 'admin@wedora.et');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to WEDORA Admin Console' }),
    ).toBeInTheDocument();
  });

  it('offers first-time admin setup when no admin exists and redirects to /admin after creation', async () => {
    vi.mocked(getSetupStatus).mockResolvedValue({ hasAdmin: false });
    vi.mocked(setupInitialAdmin).mockResolvedValue({
      accessToken: 'tok-adm',
      refreshToken: 'ref-adm',
      user: adminUser,
    });

    renderWithProviders(<App />, { route: '/login' });

    expect(await screen.findByText('No platform administrator exists yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Create first Admin account' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Initialize Platform Administrator' }),
    ).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Full name'), 'Selam Admin');
    await userEvent.type(screen.getByLabelText('Email address'), 'admin@wedora.et');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Create first Admin account' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to WEDORA Admin Console' }),
    ).toBeInTheDocument();
  });

  it('registers a new customer account and redirects to /dashboard', async () => {
    vi.mocked(registerAccount).mockResolvedValue({
      accessToken: 'tok-cust',
      refreshToken: 'ref-cust',
      user: customerUser,
    });

    renderWithProviders(<App />, { route: '/register' });

    await userEvent.type(screen.getByLabelText('Full name'), 'Abel Mekonnen');
    await userEvent.type(screen.getByLabelText('Email address'), 'abel@wedora.et');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Abel & Helen' }),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login and blocks customers from /admin', async () => {
    renderWithProviders(<App />, { route: '/dashboard', initialUser: null });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sign in to WEDORA' }),
    ).toBeInTheDocument();

    renderWithProviders(<App />, { route: '/admin', initialUser: customerUser });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Abel & Helen' }),
    ).toBeInTheDocument();
  });
});
