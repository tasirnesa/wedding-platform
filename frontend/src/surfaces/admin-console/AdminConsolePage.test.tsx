import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ManagedUserSummary } from '@wedora/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminConsolePage } from './AdminConsolePage';
import { createAdminUser, listUsers, updateAdminUser } from '../../lib/api/auth';
import { listInvitations } from '../../lib/api/ceremony-invitations';
import { invitation } from '../../../test/invitation';
import { renderWithProviders } from '../../../test/render';

vi.mock('../../lib/api/ceremony-invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/ceremony-invitations')>()),
  listInvitations: vi.fn(),
}));

vi.mock('../../lib/api/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/auth')>()),
  listUsers: vi.fn(),
  createAdminUser: vi.fn(),
  updateAdminUser: vi.fn(),
}));

const sampleUser: ManagedUserSummary = {
  id: 'u-1',
  fullName: 'Hanna Tesfaye',
  email: 'hanna@wedora.et',
  phone: '+251911223344',
  status: 'active',
  platformRoles: ['customer'],
  weddingCount: 1,
  createdAt: '2026-12-15T10:00:00.000Z',
};

describe('AdminConsolePage', () => {
  beforeEach(() => {
    vi.mocked(listInvitations).mockReset();
    vi.mocked(listUsers).mockReset().mockResolvedValue([sampleUser]);
    vi.mocked(createAdminUser).mockReset();
    vi.mocked(updateAdminUser).mockReset();
  });

  it('renders KPI cards, charts, payment reconciliation, templates, and wedding projects', async () => {
    vi.mocked(listInvitations).mockResolvedValue([invitation]);
    renderWithProviders(<AdminConsolePage />, { route: '/admin' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to WEDORA Admin Console' }),
    ).toBeInTheDocument();
    expect(screen.getByText('System Online')).toBeInTheDocument();
    expect(screen.getByText('Total Gross Revenue')).toBeInTheDocument();
    expect(screen.getByText('ETB 1,248,750')).toBeInTheDocument();
    expect(screen.getByText('Revenue Performance Trends')).toBeInTheDocument();
    expect(screen.getByText('Order & Payment Reconciliation')).toBeInTheDocument();
    expect(screen.getByText('Template Catalog')).toBeInTheDocument();
    expect(screen.getByText('Project Status Overview')).toBeInTheDocument();
    expect(screen.getByText('Top Performing Packages')).toBeInTheDocument();
    expect(await screen.findByText('Abebe & Aster')).toBeInTheDocument();
  });

  it('lets the admin filter and approve pending bank payments', async () => {
    vi.mocked(listInvitations).mockResolvedValue([invitation]);
    renderWithProviders(<AdminConsolePage />, { route: '/admin' });

    await screen.findByText('CBE Bank Transfer');

    await userEvent.click(screen.getByRole('tab', { name: /Pending/ }));
    expect(screen.getByText('CBE Bank Transfer')).toBeInTheDocument();
    expect(screen.queryByText('Chapa Payment')).not.toBeInTheDocument();

    const approveButtons = screen.getAllByRole('button', { name: 'Approve' });
    await userEvent.click(approveButtons[0]!);

    expect(screen.getByRole('tab', { name: /Pending \(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Approved \(3\)/ })).toBeInTheDocument();
  });

  it('lets the admin list, create, change role, and suspend platform users', async () => {
    vi.mocked(listInvitations).mockResolvedValue([]);
    vi.mocked(createAdminUser).mockResolvedValue({
      id: 'u-2',
      fullName: 'Dawit Operator',
      email: 'dawit@wedora.et',
      phone: null,
      status: 'active',
      platformRoles: ['operator'],
      weddingCount: 0,
      createdAt: '2026-12-16T10:00:00.000Z',
    });
    vi.mocked(updateAdminUser).mockResolvedValue({
      ...sampleUser,
      status: 'suspended',
    });

    renderWithProviders(<AdminConsolePage />, { route: '/admin' });

    await userEvent.click(screen.getByRole('button', { name: /Users & Roles/i }));
    expect(await screen.findByText('Hanna Tesfaye')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '+ Add User' }));
    await userEvent.type(screen.getByLabelText('Full name'), 'Dawit Operator');
    await userEvent.type(screen.getByLabelText('Email address'), 'dawit@wedora.et');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.selectOptions(screen.getByLabelText('Platform Role'), 'operator');
    await userEvent.click(screen.getByRole('button', { name: 'Add User' }));

    expect(await screen.findByText('Dawit Operator')).toBeInTheDocument();

    // Two users are active at this point, so the suspend click is scoped to Hanna's own row.
    const hannaRow = screen.getByText('Hanna Tesfaye').closest('tr');
    expect(hannaRow).not.toBeNull();
    await userEvent.click(hannaRow!.querySelector('button[type="button"]')!);
    expect(updateAdminUser).toHaveBeenCalledWith('u-1', { status: 'suspended' });
    expect(await screen.findByText('Suspended')).toBeInTheDocument();
  });
});
