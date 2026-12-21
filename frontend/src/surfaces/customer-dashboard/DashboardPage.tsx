import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DEFAULT_INVITATION_COLORS } from '@wedora/shared';
import { useLocale } from '../../i18n/locale';
import type { CalendarMode } from '../../lib/ethiopian-calendar';
import { DashboardLayout } from './components/DashboardLayout';
import type { GuestFormSubmission } from './components/GuestFormDrawer';
import { GuestsView } from './components/GuestsView';
import { OverviewView } from './components/OverviewView';
import {
  BillingPlaceholderPage,
  EditorPlaceholderPage,
  EventsPlaceholderPage,
  MediaPlaceholderPage,
  RsvpAttendanceView,
  SettingsPlaceholderPage,
} from './components/SectionPlaceholderPages';
import { INITIAL_WEDDING_BUNDLES, MOCK_ORGANIZATIONS } from './data/mock-weddings';
import type {
  DashboardSection,
  GuestGroupRecord,
  GuestRecord,
  InvitationRecord,
  WeddingRole,
  WeddingWorkspaceBundle,
} from './types/dashboard';
import type { CsvValidatedRow } from './utils/csv';
import { capabilitiesForRole } from './utils/role-permissions';

const VALID_SECTIONS: DashboardSection[] = [
  'overview',
  'editor',
  'events',
  'guests',
  'rsvp',
  'media',
  'billing',
  'settings',
];

function makeToken(name: string): string {
  const prefix = name
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 4)
    .toUpperCase()
    .padEnd(4, 'X');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `WED-${prefix}-${suffix}`;
}

export function DashboardPage() {
  const { section: routeSection } = useParams();
  const navigate = useNavigate();
  const { locale, setLocale, t } = useLocale();

  const [bundles, setBundles] = useState<WeddingWorkspaceBundle[]>(INITIAL_WEDDING_BUNDLES);
  const [activeWeddingId, setActiveWeddingId] = useState<string>(
    INITIAL_WEDDING_BUNDLES[0]!.wedding.id,
  );
  const [roleOverride, setRoleOverride] = useState<WeddingRole | null>(null);
  const [calendarOverride, setCalendarOverride] = useState<CalendarMode | null>(null);
  const [smsEmailFeatureEnabled, setSmsEmailFeatureEnabled] = useState(false);

  const activeBundle = bundles.find((b) => b.wedding.id === activeWeddingId) ?? bundles[0]!;
  const activeRole = roleOverride ?? activeBundle.current_user_role;
  const capabilities = capabilitiesForRole(activeRole);
  const calendar: CalendarMode = calendarOverride ?? activeBundle.wedding.calendar_type;

  const rawSection = VALID_SECTIONS.includes(routeSection as DashboardSection)
    ? (routeSection as DashboardSection)
    : 'overview';
  const activeSection: DashboardSection =
    rawSection === 'billing' && !capabilities.canViewBilling ? 'overview' : rawSection;

  const labels = t.wedoraDash;

  function navigateSection(section: DashboardSection) {
    navigate(section === 'overview' ? '/dashboard' : `/dashboard/${section}`);
  }

  function updateActiveBundle(updater: (bundle: WeddingWorkspaceBundle) => WeddingWorkspaceBundle) {
    setBundles((prev) =>
      prev.map((bundle) =>
        bundle.wedding.id === activeBundle.wedding.id ? updater(bundle) : bundle,
      ),
    );
  }

  function handleSelectWedding(weddingId: string) {
    setActiveWeddingId(weddingId);
    setRoleOverride(null);
    setCalendarOverride(null);
  }

  function handleCreateWedding(input: {
    organization_id: string;
    title: string;
    groom_name: string;
    bride_name: string;
    wedding_date: string;
    venue_name: string;
  }) {
    const id = `wed-${Date.now()}`;
    const slug = `${input.groom_name}-${input.bride_name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const nowIso = new Date().toISOString();
    const newBundle: WeddingWorkspaceBundle = {
      ownership: 'owned',
      current_user_role: 'owner',
      wedding: {
        id,
        organization_id: input.organization_id,
        slug: slug || id,
        title: input.title,
        bride_name: input.bride_name,
        groom_name: input.groom_name,
        description: 'Our upcoming wedding celebration.',
        wedding_date: input.wedding_date,
        calendar_type: calendar,
        calendar_input: null,
        timezone: 'Africa/Addis_Ababa',
        primary_language: locale,
        status: 'draft',
        published_at: null,
        expires_at: '2027-06-01T20:59:59.000Z',
      },
      members: [
        {
          id: `mem-${id}`,
          wedding_id: id,
          user_id: 'user-abel',
          full_name: input.groom_name,
          email: 'owner@wedora.et',
          role: 'owner',
          permissions: { billing: true, publish: true, guests: true },
          status: 'active',
        },
      ],
      events: [
        {
          id: `ev-${id}`,
          wedding_id: id,
          event_name: 'Wedding Ceremony',
          event_name_am: 'የሰርግ ሥርዓት',
          event_type: 'ceremony',
          start_at: `${input.wedding_date}T07:00:00.000Z`,
          end_at: null,
          venue_name: input.venue_name,
          venue_name_am: input.venue_name,
          address: 'Addis Ababa, Ethiopia',
          maps_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(input.venue_name)}`,
          is_public: true,
          rsvp_required: true,
          capacity: 150,
        },
      ],
      invitation_page: {
        id: `page-${id}`,
        wedding_id: id,
        template_version_id: 'tpl-ver-10',
        template_name: 'Modern Royal',
        version_number: 1.0,
        title: input.title,
        content: {
          hero_subtitle: 'Our Wedding Journey',
          hero_subtitle_am: 'የሰርጋችን ጉዞ',
          photo_url: null,
          welcome_note: 'Join us to celebrate our wedding day.',
          welcome_note_am: 'የሰርጋችንን ቀን አብረውን እንዲያከብሩ ተጋብዘዋል።',
        },
        custom_css_tokens: DEFAULT_INVITATION_COLORS,
        status: 'draft',
        published_at: null,
        updated_at: nowIso,
        has_valid_template: true,
      },
      package_summary: {
        package_id: 'pkg-free',
        name: 'Free Starter',
        is_free_tier: true,
        order_status: 'paid',
        expires_at: '2027-06-01T20:59:59.000Z',
        guest_limit: 50,
        storage_mb_limit: 100,
        storage_mb_used: 0,
      },
      guest_groups: [],
      guests: [],
      invitations: [],
      wedding_event_guests: [],
      rsvp_responses: [],
      rsvp_history: [],
      notifications: [],
    };
    setBundles((prev) => [newBundle, ...prev]);
    setActiveWeddingId(id);
    navigateSection('overview');
  }

  function handleTogglePublish() {
    if (!capabilities.canPublish) return;
    const nowIso = new Date().toISOString();
    updateActiveBundle((b) => {
      const nextStatus = b.wedding.status === 'published' ? 'unpublished' : 'published';
      return {
        ...b,
        wedding: {
          ...b.wedding,
          status: nextStatus,
          published_at: nextStatus === 'published' ? nowIso : b.wedding.published_at,
        },
        invitation_page: b.invitation_page
          ? {
              ...b.invitation_page,
              status: nextStatus === 'published' ? 'published' : 'draft',
              published_at: nextStatus === 'published' ? nowIso : b.invitation_page.published_at,
              updated_at: nextStatus === 'published' ? nowIso : b.invitation_page.updated_at,
            }
          : null,
      };
    });
  }

  function handleCreateGroup(name: string): GuestGroupRecord {
    const newGroup: GuestGroupRecord = {
      id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      wedding_id: activeBundle.wedding.id,
      name,
      description: null,
    };
    updateActiveBundle((b) => ({
      ...b,
      guest_groups: [...b.guest_groups, newGroup],
    }));
    return newGroup;
  }

  function handleSaveGuest(editingId: string | null, values: GuestFormSubmission) {
    const nowIso = new Date().toISOString();
    updateActiveBundle((b) => {
      if (editingId) {
        const updatedGuests = b.guests.map((g) =>
          g.id === editingId
            ? {
                ...g,
                full_name: values.full_name,
                phone: values.phone,
                email: values.email,
                group_id: values.group_id,
                guest_category: values.guest_category,
                notes: values.notes,
                updated_at: nowIso,
              }
            : g,
        );
        const updatedInvitations = b.invitations.map((inv) =>
          inv.guest_id === editingId && inv.status !== 'archived'
            ? { ...inv, max_party_size: values.max_party_size }
            : inv,
        );
        const filteredEventLinks = b.wedding_event_guests.filter((eg) => eg.guest_id !== editingId);
        const nextEventLinks = values.event_ids.map((event_id) => ({
          event_id,
          guest_id: editingId,
        }));

        // Note: existing rsvp_responses and rsvp_history remain untouched!
        return {
          ...b,
          guests: updatedGuests,
          invitations: updatedInvitations,
          wedding_event_guests: [...filteredEventLinks, ...nextEventLinks],
        };
      }

      const newGuestId = `gst-${Date.now()}`;
      const newGuest: GuestRecord = {
        id: newGuestId,
        wedding_id: b.wedding.id,
        group_id: values.group_id,
        full_name: values.full_name,
        phone: values.phone,
        email: values.email,
        guest_category: values.guest_category,
        notes: values.notes,
        created_at: nowIso,
        updated_at: nowIso,
        deleted_at: null,
      };
      const newInvitation: InvitationRecord = {
        id: `inv-${Date.now()}`,
        wedding_id: b.wedding.id,
        guest_id: newGuestId,
        invitation_code: makeToken(values.full_name),
        delivery_channel: 'link',
        sent_at: null,
        delivery_status: 'created',
        max_party_size: values.max_party_size,
        status: 'active',
      };
      const newEventLinks = values.event_ids.map((event_id) => ({
        event_id,
        guest_id: newGuestId,
      }));

      return {
        ...b,
        guests: [newGuest, ...b.guests],
        invitations: [newInvitation, ...b.invitations],
        wedding_event_guests: [...b.wedding_event_guests, ...newEventLinks],
      };
    });
  }

  function handleImportCsv(importedRows: CsvValidatedRow[]) {
    const nowIso = new Date().toISOString();
    updateActiveBundle((b) => {
      const nextGroups = [...b.guest_groups];
      const newGuests: GuestRecord[] = [];
      const newInvitations: InvitationRecord[] = [];
      const newEventLinks = [...b.wedding_event_guests];

      importedRows.forEach((row, idx) => {
        let groupId: string | null = null;
        if (row.group_name) {
          const existingGroup = nextGroups.find(
            (g) => g.name.toLowerCase() === row.group_name!.toLowerCase(),
          );
          if (existingGroup) {
            groupId = existingGroup.id;
          } else {
            const createdGroup: GuestGroupRecord = {
              id: `grp-csv-${Date.now()}-${idx}`,
              wedding_id: b.wedding.id,
              name: row.group_name,
              description: null,
            };
            nextGroups.push(createdGroup);
            groupId = createdGroup.id;
          }
        }

        const guestId = `gst-csv-${Date.now()}-${idx}`;
        newGuests.push({
          id: guestId,
          wedding_id: b.wedding.id,
          group_id: groupId,
          full_name: row.full_name,
          phone: row.phone,
          email: row.email,
          guest_category: row.guest_category,
          notes: row.notes,
          created_at: nowIso,
          updated_at: nowIso,
          deleted_at: null,
        });
        newInvitations.push({
          id: `inv-csv-${Date.now()}-${idx}`,
          wedding_id: b.wedding.id,
          guest_id: guestId,
          invitation_code: makeToken(row.full_name),
          delivery_channel: 'link',
          sent_at: null,
          delivery_status: 'created',
          max_party_size: row.max_party_size,
          status: 'active',
        });
        b.events.forEach((ev) => {
          newEventLinks.push({ event_id: ev.id, guest_id: guestId });
        });
      });

      return {
        ...b,
        guest_groups: nextGroups,
        guests: [...newGuests, ...b.guests],
        invitations: [...newInvitations, ...b.invitations],
        wedding_event_guests: newEventLinks,
      };
    });
  }

  function handleUpdateMaxPartySize(invitationId: string, nextSize: number) {
    const clamped = Math.max(1, Math.min(20, nextSize));
    updateActiveBundle((b) => ({
      ...b,
      invitations: b.invitations.map((inv) =>
        inv.id === invitationId ? { ...inv, max_party_size: clamped } : inv,
      ),
    }));
  }

  function handleBulkAssignGroup(guestIds: string[], groupId: string) {
    const idSet = new Set(guestIds);
    updateActiveBundle((b) => ({
      ...b,
      guests: b.guests.map((g) => (idSet.has(g.id) ? { ...g, group_id: groupId } : g)),
    }));
  }

  function handleBulkGenerateLinks(guestIds: string[]) {
    const idSet = new Set(guestIds);
    updateActiveBundle((b) => ({
      ...b,
      invitations: b.invitations.map((inv) =>
        idSet.has(inv.guest_id) && inv.status === 'revoked'
          ? {
              ...inv,
              invitation_code: makeToken(inv.invitation_code),
              status: 'active',
              delivery_status: 'created',
            }
          : inv,
      ),
    }));
  }

  function handleBulkSendSmsEmail(guestIds: string[]) {
    const idSet = new Set(guestIds);
    const nowIso = new Date().toISOString();
    updateActiveBundle((b) => ({
      ...b,
      invitations: b.invitations.map((inv) => {
        if (!idSet.has(inv.guest_id)) return inv;
        const guest = b.guests.find((g) => g.id === inv.guest_id);
        const channel = guest?.phone ? 'sms' : 'email';
        return {
          ...inv,
          delivery_channel: channel,
          delivery_status: 'sent',
          sent_at: nowIso,
        };
      }),
    }));
  }

  function handleBulkArchive(guestIds: string[]) {
    const idSet = new Set(guestIds);
    const nowIso = new Date().toISOString();
    updateActiveBundle((b) => ({
      ...b,
      guests: b.guests.map((g) => (idSet.has(g.id) ? { ...g, deleted_at: nowIso } : g)),
      invitations: b.invitations.map((inv) =>
        idSet.has(inv.guest_id) ? { ...inv, status: 'archived' } : inv,
      ),
    }));
  }

  function handleRegenerateToken(invitationId: string) {
    updateActiveBundle((b) => ({
      ...b,
      invitations: b.invitations.map((inv) =>
        inv.id === invitationId
          ? {
              ...inv,
              invitation_code: makeToken(inv.invitation_code),
              status: 'active',
              delivery_status: 'created',
            }
          : inv,
      ),
    }));
  }

  function handleRevokeToken(invitationId: string) {
    updateActiveBundle((b) => ({
      ...b,
      invitations: b.invitations.map((inv) =>
        inv.id === invitationId ? { ...inv, status: 'revoked', delivery_status: 'revoked' } : inv,
      ),
    }));
  }

  return (
    <DashboardLayout
      organizations={MOCK_ORGANIZATIONS}
      bundles={bundles}
      activeBundle={activeBundle}
      activeSection={activeSection}
      activeRole={activeRole}
      capabilities={capabilities}
      locale={locale}
      calendar={calendar}
      onSelectWedding={handleSelectWedding}
      onSelectSection={navigateSection}
      onChangeLocale={setLocale}
      onChangeCalendar={setCalendarOverride}
      onChangeRole={setRoleOverride}
      onCreateWedding={handleCreateWedding}
      labels={labels}
    >
      {activeSection === 'overview' && (
        <OverviewView
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          onNavigate={navigateSection}
          onTogglePublish={handleTogglePublish}
          labels={labels}
        />
      )}

      {activeSection === 'guests' && (
        <GuestsView
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          smsEmailFeatureEnabled={smsEmailFeatureEnabled}
          onToggleSmsEmailFeature={() => setSmsEmailFeatureEnabled((v) => !v)}
          onNavigate={navigateSection}
          onCreateGroup={handleCreateGroup}
          onSaveGuest={handleSaveGuest}
          onImportCsv={handleImportCsv}
          onUpdateMaxPartySize={handleUpdateMaxPartySize}
          onBulkAssignGroup={handleBulkAssignGroup}
          onBulkGenerateLinks={handleBulkGenerateLinks}
          onBulkSendSmsEmail={handleBulkSendSmsEmail}
          onBulkArchive={handleBulkArchive}
          onRegenerateToken={handleRegenerateToken}
          onRevokeToken={handleRevokeToken}
          labels={labels}
        />
      )}

      {activeSection === 'rsvp' && (
        <RsvpAttendanceView
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          labels={labels}
        />
      )}

      {activeSection === 'editor' && (
        <EditorPlaceholderPage
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          labels={labels}
        />
      )}

      {activeSection === 'events' && (
        <EventsPlaceholderPage
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          labels={labels}
        />
      )}

      {activeSection === 'media' && (
        <MediaPlaceholderPage
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          labels={labels}
        />
      )}

      {activeSection === 'billing' && (
        <BillingPlaceholderPage
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          labels={labels}
        />
      )}

      {activeSection === 'settings' && (
        <SettingsPlaceholderPage
          bundle={activeBundle}
          capabilities={capabilities}
          locale={locale}
          calendar={calendar}
          labels={labels}
          onAddTeamMember={(identifier, role) => {
            updateActiveBundle((bundle) => ({
              ...bundle,
              members: [
                ...bundle.members,
                {
                  id: `member-${Date.now()}`,
                  wedding_id: bundle.wedding.id,
                  user_id: `user-${Date.now()}`,
                  full_name: identifier.includes('@') ? identifier.split('@')[0]! : identifier,
                  email: identifier,
                  role,
                  permissions: {},
                  status: 'active',
                },
              ],
            }));
          }}
          onUpdateTeamMemberRole={(memberId, role) => {
            updateActiveBundle((bundle) => ({
              ...bundle,
              members: bundle.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
            }));
          }}
          onRemoveTeamMember={(memberId) => {
            updateActiveBundle((bundle) => ({
              ...bundle,
              members: bundle.members.filter((m) => m.id !== memberId),
            }));
          }}
        />
      )}
    </DashboardLayout>
  );
}
