import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DashboardPage } from './DashboardPage';
import { renderWithProviders } from '../../../test/render';

function renderDashboard(route = '/dashboard') {
  return renderWithProviders(<DashboardPage />, {
    route,
    path: route.includes(':section') ? '/dashboard/:section' : '/dashboard/:section?',
  });
}

describe('Customer Dashboard', () => {
  it('renders the Overview page sections in order with dual calendar dates and readiness stepper', async () => {
    renderDashboard('/dashboard');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Abel & Helen' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Modern Royal')).toBeInTheDocument();
    expect(screen.getByText('v1.2')).toBeInTheDocument();
    expect(screen.getByText('Tahsas 19, 2019 EC')).toBeInTheDocument();
    expect(screen.getByText('wedora.et/w/abel-helen')).toBeInTheDocument();

    expect(screen.getByText('Publication Readiness')).toBeInTheDocument();
    expect(screen.getByText('Unpublished changes saved since last publish')).toBeInTheDocument();
    expect(screen.getAllByText('Premium Celebration').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Upgrade / Renew')).toBeInTheDocument();
    expect(screen.getByText('RSVP Tracker')).toBeInTheDocument();
    expect(screen.getByText('Church Ceremony')).toBeInTheDocument();
    expect(screen.getByText('Traditional Melse')).toBeInTheDocument();
    expect(screen.getByText('Evening Reception')).toBeInTheDocument();
  });

  it('opens the full-screen Preview Page modal with Mobile/Desktop toggle and toggles Publish/Unpublish', async () => {
    renderDashboard('/dashboard');

    await userEvent.click(screen.getByRole('button', { name: 'Preview Page' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Desktop' }));
    expect(dialog.querySelector('.max-w-2xl')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close preview' }));

    await userEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    expect(screen.getByText('Unpublished')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
  });

  it('switches language to Amharic and calendar to Ethiopian in the top bar', async () => {
    renderDashboard('/dashboard');

    await userEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    expect(screen.getByText('ለማተም ዝግጁነት')).toBeInTheDocument();
    expect(screen.getByText('ታኅሣሥ 19፣ 2019 ዓ.ም')).toBeInTheDocument();
  });

  it('shows the Zero Guests onboarding card for an empty wedding', async () => {
    renderDashboard('/dashboard/guests');

    // Switch to Nahom & Bethel (0 guests) via the sidebar wedding switcher.
    await userEvent.click(screen.getByRole('button', { name: /Abel & Helen/i }));
    await userEvent.click(screen.getByRole('button', { name: /Nahom & Bethel/i }));

    expect(await screen.findByText('Start your wedding guest list')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Your First Guest' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload CSV' })).toBeInTheDocument();
  });

  it('supports Guests search and adding a guest with inline group creation', async () => {
    renderDashboard('/dashboard/guests');

    expect(await screen.findByText('Getachew Alemu')).toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText('Search by full_name, phone or email...'),
      'Getachew',
    );
    expect(screen.getByText('Getachew Alemu')).toBeInTheDocument();
    expect(screen.queryByText('Meaza Tadesse')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Search by full_name, phone or email...'));

    await userEvent.click(screen.getByRole('button', { name: 'Add Guest' }));
    await userEvent.type(screen.getByLabelText('Full Name *'), 'Eleni Mengistu');
    await userEvent.type(screen.getByLabelText('Phone'), '911554433');
    await userEvent.click(screen.getByRole('button', { name: 'New Group' }));
    await userEvent.type(screen.getByLabelText('Group name...'), 'Choir');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    const drawer = screen.getByRole('dialog');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add Guest' }));

    expect(await screen.findByText('Eleni Mengistu')).toBeInTheDocument();
  });

  it('shows RSVP History timeline and supports inline editing of max_party_size', async () => {
    renderDashboard('/dashboard/guests');

    expect(await screen.findByText('Getachew Alemu')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'More actions for Getachew Alemu' }));
    await userEvent.click(screen.getByRole('button', { name: 'RSVP History' }));
    expect(await screen.findByText('pending → attending')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close history' }));

    await userEvent.click(screen.getByRole('button', { name: 'Edit seats for Getachew Alemu' }));
    const seatInput = screen.getByLabelText('Max seats for Getachew Alemu');
    await userEvent.clear(seatInput);
    await userEvent.type(seatInput, '5');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('3 / 5')).toBeInTheDocument();
  });

  it('imports guests via CSV with column mapping, duplicate detection, and summary report', async () => {
    renderDashboard('/dashboard/guests');

    await userEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
    await userEvent.click(screen.getByRole('button', { name: 'Load sample CSV' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next: Validation Preview' }));

    expect(screen.getByText(/1 duplicates detected/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Import Guests \(2\)/ }));

    expect(await screen.findByText('CSV Import Complete')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Mekdes Tsegaye')).toBeInTheDocument();
    expect(screen.getByText('Tewodros Assefa')).toBeInTheDocument();
  });

  it('enforces Owner, Editor, and Viewer permissions via the dev role switcher', async () => {
    renderDashboard('/dashboard/guests');

    // Owner sees Billing & Packages in sidebar
    expect(screen.getByRole('button', { name: 'Billing & Packages' })).toBeInTheDocument();

    // Switch to Editor: Billing is hidden, guest management remains
    await userEvent.click(screen.getByRole('button', { name: 'Profile and role menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'editor' }));
    expect(screen.queryByRole('button', { name: 'Billing & Packages' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Guest' })).toBeInTheDocument();

    // Switch to Viewer: read-only, hides Add/Import/Edit controls and masks phone numbers
    await userEvent.click(screen.getByRole('button', { name: 'Profile and role menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'viewer' }));
    expect(screen.queryByRole('button', { name: 'Add Guest' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Import CSV' })).not.toBeInTheDocument();
    expect(screen.queryByText('+251911203411')).not.toBeInTheDocument();
    expect(screen.getByText('+25191 •••• 411')).toBeInTheDocument();
  });
});
