import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  Archive,
  Check,
  Copy,
  Download,
  History,
  Link2,
  Mail,
  MessageCircle,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldOff,
  Smartphone,
  Upload,
  UserPlus,
} from 'lucide-react';
import type { SupportedLocale } from '@wedora/shared';
import { formatCalendarDateTime, type CalendarMode } from '../../../lib/ethiopian-calendar';
import type {
  AttendanceStatus,
  DashboardSection,
  DeliveryChannel,
  DeliveryStatus,
  GuestCategory,
  GuestGroupRecord,
  GuestRecord,
  WeddingWorkspaceBundle,
} from '../types/dashboard';
import { buildGuestsCsv, type CsvValidatedRow } from '../utils/csv';
import { maskEmail, maskPhone, type RoleCapabilities } from '../utils/role-permissions';
import { CsvImportModal } from './CsvImportModal';
import { GuestFormDrawer, type GuestFormSubmission } from './GuestFormDrawer';
import { computeInvitationRsvpSummaries } from '../utils/rsvp-summary';
import { RsvpHistoryDrawer } from './RsvpHistoryDrawer';

interface GuestsViewProps {
  bundle: WeddingWorkspaceBundle;
  capabilities: RoleCapabilities;
  locale: SupportedLocale;
  calendar: CalendarMode;
  smsEmailFeatureEnabled: boolean;
  onToggleSmsEmailFeature: () => void;
  onNavigate: (section: DashboardSection) => void;
  onCreateGroup: (name: string) => GuestGroupRecord;
  onSaveGuest: (editingId: string | null, values: GuestFormSubmission) => void;
  onImportCsv: (rows: CsvValidatedRow[]) => void;
  onUpdateMaxPartySize: (invitationId: string, nextSize: number) => void;
  onBulkAssignGroup: (guestIds: string[], groupId: string) => void;
  onBulkGenerateLinks: (guestIds: string[]) => void;
  onBulkSendSmsEmail: (guestIds: string[]) => void;
  onBulkArchive: (guestIds: string[]) => void;
  onRegenerateToken: (invitationId: string) => void;
  onRevokeToken: (invitationId: string) => void;
  labels: Record<string, string>;
}

const CATEGORIES: GuestCategory[] = [
  'Bride Family',
  'Groom Family',
  'Friends',
  'Colleagues',
  'VIP',
];

const DELIVERY_STATUSES: DeliveryStatus[] = ['created', 'sent', 'delivered', 'failed', 'revoked'];

const RSVP_BADGE_STYLES: Record<AttendanceStatus, string> = {
  attending: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  maybe: 'bg-purple-50 text-purple-800 border-purple-200',
  declined: 'bg-rose-50 text-rose-700 border-rose-200',
};

const DELIVERY_BADGE_STYLES: Record<DeliveryStatus, string> = {
  created: 'bg-stone-100 text-stone-700',
  sent: 'bg-sky-50 text-sky-700',
  delivered: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-rose-50 text-rose-700',
  revoked: 'bg-zinc-200 text-zinc-600',
};

function ChannelIcon({ channel }: { channel: DeliveryChannel }) {
  switch (channel) {
    case 'whatsapp':
      return <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />;
    case 'telegram':
      return <Send className="h-3.5 w-3.5 text-sky-600" />;
    case 'sms':
      return <Smartphone className="h-3.5 w-3.5 text-amber-600" />;
    case 'email':
      return <Mail className="h-3.5 w-3.5 text-purple-600" />;
    default:
      return <Link2 className="h-3.5 w-3.5 text-stone-500" />;
  }
}

export function GuestsView({
  bundle,
  capabilities,
  locale,
  calendar,
  smsEmailFeatureEnabled,
  onToggleSmsEmailFeature,
  onNavigate,
  onCreateGroup,
  onSaveGuest,
  onImportCsv,
  onUpdateMaxPartySize,
  onBulkAssignGroup,
  onBulkGenerateLinks,
  onBulkSendSmsEmail,
  onBulkArchive,
  onRegenerateToken,
  onRevokeToken,
  labels,
}: GuestsViewProps) {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GuestCategory>('all');
  const [rsvpFilter, setRsvpFilter] = useState<'all' | AttendanceStatus>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | DeliveryStatus>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkGroupId, setBulkGroupId] = useState('');
  const [copiedInvId, setCopiedInvId] = useState<string | null>(null);
  const [editingSeatInvId, setEditingSeatInvId] = useState<string | null>(null);
  const [seatDraft, setSeatDraft] = useState('1');
  const [openMenuGuestId, setOpenMenuGuestId] = useState<string | null>(null);
  const [tooltipGuestId, setTooltipGuestId] = useState<string | null>(null);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestRecord | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [historyGuest, setHistoryGuest] = useState<GuestRecord | null>(null);

  const activeGuests = bundle.guests.filter((g) => !g.deleted_at);
  const isAtPackageLimit = activeGuests.length >= bundle.package_summary.guest_limit;
  const rsvpSummaries = computeInvitationRsvpSummaries(bundle);

  const rows = activeGuests.map((guest) => {
    const group = bundle.guest_groups.find((gr) => gr.id === guest.group_id);
    const inv = bundle.invitations.find((i) => i.guest_id === guest.id && i.status !== 'archived');
    const summary = rsvpSummaries.find((s) => s.invitation.id === inv?.id);
    return {
      guest,
      group,
      invitation: inv,
      rsvpStatus: summary?.overallStatus ?? ('pending' as AttendanceStatus),
      confirmedSeats: summary?.confirmedSeats ?? 0,
      respondedAt: summary?.latestRespondedAt ?? null,
      responses: summary?.responses ?? [],
      deliveryChannel: inv?.delivery_channel ?? ('link' as DeliveryChannel),
      deliveryStatus: inv?.delivery_status ?? ('created' as DeliveryStatus),
    };
  });

  const q = search.trim().toLowerCase();
  const filteredRows = rows.filter((row) => {
    if (groupFilter !== 'all' && row.guest.group_id !== groupFilter) return false;
    if (categoryFilter !== 'all' && row.guest.guest_category !== categoryFilter) return false;
    if (rsvpFilter !== 'all' && row.rsvpStatus !== rsvpFilter) return false;
    if (deliveryFilter !== 'all' && row.deliveryStatus !== deliveryFilter) return false;
    if (!q) return true;
    if (capabilities.isReadOnly) {
      return row.guest.full_name.toLowerCase().includes(q);
    }
    return [row.guest.full_name, row.guest.phone ?? '', row.guest.email ?? ''].some((val) =>
      val.toLowerCase().includes(q),
    );
  });

  function openAddDrawer() {
    setEditingGuest(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(guest: GuestRecord) {
    setEditingGuest(guest);
    setDrawerOpen(true);
    setOpenMenuGuestId(null);
  }

  function toggleRowSelection(guestId: string) {
    setSelectedIds((prev) =>
      prev.includes(guestId) ? prev.filter((id) => id !== guestId) : [...prev, guestId],
    );
  }

  function toggleAllVisible() {
    const visibleIds = filteredRows.map((r) => r.guest.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  }

  async function copyTokenizedLink(invitationId: string, token: string) {
    const url = `https://wedora.et/w/${bundle.wedding.slug}?invite=${token}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard may be restricted in non-HTTPS test runners; visual confirmation still updates.
    }
    setCopiedInvId(invitationId);
    setTimeout(() => setCopiedInvId(null), 1600);
  }

  function whatsappHref(guestName: string, phone: string | null, token: string): string {
    const link = `https://wedora.et/w/${bundle.wedding.slug}?invite=${token}`;
    const text = `Selam ${guestName}! You are warmly invited to ${bundle.wedding.title}'s wedding. View your invitation & RSVP: ${link}`;
    const digits = phone ? phone.replace(/[^0-9]/g, '') : '';
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  function handleExportCsv() {
    const csv = buildGuestsCsv(filteredRows, bundle.wedding.slug);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bundle.wedding.slug}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const editingInvitation = editingGuest
    ? bundle.invitations.find((i) => i.guest_id === editingGuest.id && i.status !== 'archived')
    : undefined;
  const editingEventIds = editingGuest
    ? bundle.wedding_event_guests
        .filter((eg) => eg.guest_id === editingGuest.id)
        .map((eg) => eg.event_id)
    : bundle.events.map((e) => e.id);

  const historyInvitation = historyGuest
    ? bundle.invitations.find((i) => i.guest_id === historyGuest.id)
    : undefined;
  const guestHistoryRecords = historyInvitation
    ? bundle.rsvp_history.filter((h) => h.invitation_id === historyInvitation.id)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-stone-900">
            {labels.guestsPageTitle}
          </h1>
          <p className="text-xs text-stone-500">
            {activeGuests.length} / {bundle.package_summary.guest_limit} {labels.guestsCountNote}
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700">
          <input
            type="checkbox"
            checked={smsEmailFeatureEnabled}
            onChange={onToggleSmsEmailFeature}
          />
          {labels.smsEmailFlagLabel}
        </label>
      </div>

      {/* Package Limit Reached Alert */}
      {isAtPackageLimit && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>{labels.packageLimitReached}</span>
          </div>
          {capabilities.canViewBilling && (
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
            >
              {labels.upgradePackage}
            </button>
          )}
        </div>
      )}

      {/* Zero Guests Onboarding Card */}
      {activeGuests.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-purple-50 text-purple-800">
            <UserPlus className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-semibold text-stone-900">
            {labels.zeroGuestsTitle}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">
            {labels.zeroGuestsSubtitle}
          </p>
          {capabilities.canManageGuests && (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={openAddDrawer}
                className="inline-flex items-center gap-1.5 rounded-xl bg-purple-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-950"
              >
                <Plus className="h-4 w-4" />
                {labels.addFirstGuest}
              </button>
              <button
                type="button"
                onClick={() => setCsvOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-50"
              >
                <Upload className="h-4 w-4" />
                {labels.uploadCsv}
              </button>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Toolbar */}
          <section className="space-y-3 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label={labels.searchGuestsPlaceholder}
                  placeholder={labels.searchGuestsPlaceholder}
                  className="w-full rounded-xl border border-stone-300 py-2 pl-9 pr-3 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {capabilities.canManageGuests && (
                  <>
                    <button
                      type="button"
                      disabled={isAtPackageLimit}
                      onClick={openAddDrawer}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-purple-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-950 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {labels.addGuestBtn}
                    </button>
                    <button
                      type="button"
                      disabled={isAtPackageLimit}
                      onClick={() => setCsvOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-40"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {labels.importCsv}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {labels.exportCsv}
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <select
                aria-label={labels.filterGroup}
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs"
              >
                <option value="all">{labels.allGroups}</option>
                {bundle.guest_groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <select
                aria-label={labels.filterCategory}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | GuestCategory)}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs"
              >
                <option value="all">{labels.allCategories}</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label={labels.filterRsvp}
                value={rsvpFilter}
                onChange={(e) => setRsvpFilter(e.target.value as 'all' | AttendanceStatus)}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs"
              >
                <option value="all">{labels.allRsvpStatuses}</option>
                <option value="attending">{labels.attending}</option>
                <option value="pending">{labels.pending}</option>
                <option value="maybe">{labels.maybe}</option>
                <option value="declined">{labels.declined}</option>
              </select>

              <select
                aria-label={labels.filterDelivery}
                value={deliveryFilter}
                onChange={(e) => setDeliveryFilter(e.target.value as 'all' | DeliveryStatus)}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs"
              >
                <option value="all">{labels.allDeliveryStatuses}</option>
                {DELIVERY_STATUSES.map((st) => (
                  <option key={st} value={st} className="capitalize">
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* Bulk Actions Bar */}
            {capabilities.canManageGuests && selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 text-xs">
                <span className="font-semibold text-purple-900">
                  {selectedIds.length} {labels.selected}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    <select
                      aria-label={labels.assignToGroup}
                      value={bulkGroupId}
                      onChange={(e) => setBulkGroupId(e.target.value)}
                      className="rounded-lg border border-purple-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">{labels.selectGroup}</option>
                      {bundle.guest_groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!bulkGroupId}
                      onClick={() => {
                        onBulkAssignGroup(selectedIds, bulkGroupId);
                        setBulkNotice(labels.bulkGroupApplied);
                      }}
                      className="rounded-lg bg-white px-2.5 py-1 font-semibold text-purple-900 shadow-xs disabled:opacity-40"
                    >
                      {labels.assignToGroup}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onBulkGenerateLinks(selectedIds);
                      setBulkNotice(labels.bulkLinksGenerated);
                    }}
                    className="rounded-lg bg-white px-2.5 py-1 font-semibold text-purple-900 shadow-xs"
                  >
                    {labels.generateLinks}
                  </button>

                  {smsEmailFeatureEnabled ? (
                    <button
                      type="button"
                      onClick={() => {
                        onBulkSendSmsEmail(selectedIds);
                        setBulkNotice(labels.bulkSmsEmailSent);
                      }}
                      className="rounded-lg bg-purple-800 px-2.5 py-1 font-semibold text-white"
                    >
                      {labels.sendSmsEmail}
                    </button>
                  ) : (
                    <span
                      className="rounded-lg border border-dashed border-stone-300 px-2.5 py-1 text-[11px] text-stone-500"
                      title={labels.smsEmailFlagDisabledHint}
                    >
                      {labels.sendSmsEmail} ({labels.featureFlagOff})
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onBulkArchive(selectedIds);
                      setSelectedIds([]);
                    }}
                    className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    {labels.archive}
                  </button>
                </div>
              </div>
            )}

            {bulkNotice && (
              <div className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                {bulkNotice}
              </div>
            )}
          </section>

          {/* Table */}
          <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50/80 text-stone-500">
                  <tr>
                    {capabilities.canManageGuests && (
                      <th className="w-10 px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select all visible guests"
                          checked={
                            filteredRows.length > 0 &&
                            filteredRows.every((r) => selectedIds.includes(r.guest.id))
                          }
                          onChange={toggleAllVisible}
                        />
                      </th>
                    )}
                    <th className="px-3 py-3 font-semibold">{labels.guestCol}</th>
                    <th className="px-3 py-3 font-semibold">{labels.groupCategoryCol}</th>
                    <th className="px-3 py-3 font-semibold">{labels.seatsCol}</th>
                    <th className="px-3 py-3 font-semibold">{labels.rsvpCol}</th>
                    <th className="px-3 py-3 font-semibold">{labels.deliveryCol}</th>
                    <th className="px-3 py-3 text-right font-semibold">{labels.actionsCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredRows.map((row) => {
                    const { guest, group, invitation: inv } = row;
                    const displayContact = capabilities.isReadOnly
                      ? (maskPhone(guest.phone) ?? maskEmail(guest.email) ?? '—')
                      : (guest.phone ?? guest.email ?? '—');

                    const token = inv?.invitation_code ?? 'PENDING';
                    const isEditingSeats = editingSeatInvId === inv?.id;

                    return (
                      <tr key={guest.id} className="hover:bg-stone-50/70">
                        {capabilities.canManageGuests && (
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              aria-label={`Select ${guest.full_name}`}
                              checked={selectedIds.includes(guest.id)}
                              onChange={() => toggleRowSelection(guest.id)}
                            />
                          </td>
                        )}

                        <td className="px-3 py-3">
                          <div className="font-semibold text-stone-900">{guest.full_name}</div>
                          <div className="mt-0.5 text-[11px] text-stone-500">{displayContact}</div>
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {group && (
                              <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                                {group.name}
                              </span>
                            )}
                            <span className="rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] text-stone-700">
                              {guest.guest_category}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          {isEditingSeats && inv ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                max={20}
                                aria-label={`Max seats for ${guest.full_name}`}
                                value={seatDraft}
                                onChange={(e) => setSeatDraft(e.target.value)}
                                className="w-14 rounded border border-purple-400 px-1.5 py-0.5 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const parsed = Number.parseInt(seatDraft, 10);
                                  onUpdateMaxPartySize(
                                    inv.id,
                                    Number.isFinite(parsed) ? parsed : 1,
                                  );
                                  setEditingSeatInvId(null);
                                }}
                                className="rounded bg-purple-800 px-1.5 py-0.5 text-[11px] font-semibold text-white"
                              >
                                {labels.save}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-stone-800">
                                {row.confirmedSeats} / {inv?.max_party_size ?? 1}
                              </span>
                              {capabilities.canManageGuests && inv && (
                                <button
                                  type="button"
                                  aria-label={`Edit seats for ${guest.full_name}`}
                                  onClick={() => {
                                    setEditingSeatInvId(inv.id);
                                    setSeatDraft(String(inv.max_party_size));
                                  }}
                                  className="rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="relative px-3 py-3">
                          <button
                            type="button"
                            onMouseEnter={() => setTooltipGuestId(guest.id)}
                            onMouseLeave={() => setTooltipGuestId(null)}
                            onClick={() =>
                              setTooltipGuestId((curr) => (curr === guest.id ? null : guest.id))
                            }
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${RSVP_BADGE_STYLES[row.rsvpStatus]}`}
                          >
                            {row.rsvpStatus}
                          </button>

                          {tooltipGuestId === guest.id && (
                            <div
                              role="tooltip"
                              className="absolute left-3 top-10 z-30 w-60 rounded-xl border border-stone-200 bg-white p-2.5 text-[11px] shadow-xl"
                            >
                              <div className="font-semibold text-stone-800">
                                {row.respondedAt
                                  ? formatCalendarDateTime(
                                      row.respondedAt,
                                      calendar,
                                      locale,
                                      bundle.wedding.timezone,
                                    )
                                  : labels.noResponseYet}
                              </div>
                              {row.responses.length > 0 && (
                                <ul className="mt-1.5 space-y-1 border-t border-stone-100 pt-1.5">
                                  {row.responses.map((resp) => {
                                    const ev = bundle.events.find((e) => e.id === resp.event_id);
                                    return (
                                      <li key={resp.id} className="flex justify-between gap-2">
                                        <span className="text-stone-600">
                                          {ev?.event_name ?? 'Ceremony'}
                                        </span>
                                        <span className="font-semibold capitalize text-stone-900">
                                          {resp.attendance_status} ({resp.party_size})
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5">
                            <ChannelIcon channel={row.deliveryChannel} />
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${DELIVERY_BADGE_STYLES[row.deliveryStatus]}`}
                            >
                              {row.deliveryStatus}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {inv && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => copyTokenizedLink(inv.id, token)}
                                  aria-label={`Copy invite link for ${guest.full_name}`}
                                  title={`?invite=${token}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                                >
                                  {copiedInvId === inv.id ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  {copiedInvId === inv.id ? labels.copied : labels.link}
                                </button>

                                {!capabilities.isReadOnly && (
                                  <a
                                    href={whatsappHref(guest.full_name, guest.phone, token)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Share via WhatsApp for ${guest.full_name}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                  >
                                    <MessageCircle className="h-3 w-3" />
                                    WhatsApp
                                  </a>
                                )}
                              </>
                            )}

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuGuestId((curr) =>
                                    curr === guest.id ? null : guest.id,
                                  )
                                }
                                aria-label={`More actions for ${guest.full_name}`}
                                className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-50"
                              >
                                <MoreVertical className="h-3.5 w-3.5" />
                              </button>

                              {openMenuGuestId === guest.id && (
                                <div className="absolute right-0 z-30 mt-1 w-48 rounded-xl border border-stone-200 bg-white p-1.5 shadow-xl">
                                  {capabilities.canManageGuests && (
                                    <RowMenuBtn
                                      icon={<Pencil className="h-3.5 w-3.5" />}
                                      label={labels.edit}
                                      onClick={() => openEditDrawer(guest)}
                                    />
                                  )}
                                  <RowMenuBtn
                                    icon={<History className="h-3.5 w-3.5" />}
                                    label={labels.rsvpHistory}
                                    onClick={() => {
                                      setHistoryGuest(guest);
                                      setOpenMenuGuestId(null);
                                    }}
                                  />
                                  {capabilities.canManageGuests && inv && (
                                    <>
                                      <RowMenuBtn
                                        icon={<RefreshCw className="h-3.5 w-3.5" />}
                                        label={labels.regenerateToken}
                                        onClick={() => {
                                          onRegenerateToken(inv.id);
                                          setOpenMenuGuestId(null);
                                        }}
                                      />
                                      <RowMenuBtn
                                        icon={<ShieldOff className="h-3.5 w-3.5" />}
                                        label={labels.revokeToken}
                                        onClick={() => {
                                          onRevokeToken(inv.id);
                                          setOpenMenuGuestId(null);
                                        }}
                                      />
                                      <RowMenuBtn
                                        icon={<Archive className="h-3.5 w-3.5" />}
                                        label={labels.archive}
                                        danger
                                        onClick={() => {
                                          onBulkArchive([guest.id]);
                                          setOpenMenuGuestId(null);
                                        }}
                                      />
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Drawers & Modals */}
      <GuestFormDrawer
        key={editingGuest?.id ?? (drawerOpen ? 'new-guest' : 'closed')}
        open={drawerOpen}
        editingGuest={editingGuest}
        initialMaxPartySize={editingInvitation?.max_party_size ?? 1}
        initialEventIds={editingEventIds}
        groups={bundle.guest_groups}
        events={bundle.events}
        locale={locale}
        onCreateGroup={onCreateGroup}
        onSubmit={(values) => {
          onSaveGuest(editingGuest?.id ?? null, values);
          setDrawerOpen(false);
        }}
        onClose={() => setDrawerOpen(false)}
        labels={labels}
      />

      <RsvpHistoryDrawer
        guest={historyGuest}
        history={guestHistoryRecords}
        locale={locale}
        calendar={calendar}
        timeZone={bundle.wedding.timezone}
        onClose={() => setHistoryGuest(null)}
        labels={labels}
      />

      <CsvImportModal
        key={csvOpen ? 'csv-open' : 'csv-closed'}
        open={csvOpen}
        existingGuests={bundle.guests}
        onImport={onImportCsv}
        onClose={() => setCsvOpen(false)}
        labels={labels}
      />
    </div>
  );
}

function RowMenuBtn({
  icon,
  label,
  danger,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${
        danger ? 'text-rose-700 hover:bg-rose-50' : 'text-stone-700 hover:bg-stone-50'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
