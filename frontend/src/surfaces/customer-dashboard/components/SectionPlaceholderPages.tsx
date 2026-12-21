import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CreditCard,
  FileEdit,
  HardDrive,
  Image as ImageIcon,
  MapPin,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { SupportedLocale, WeddingRole as SharedWeddingRole } from '@wedora/shared';
import { useLocale } from '../../../i18n/locale';
import {
  formatCalendarDateTime,
  formatEthiopianDate,
  formatGregorianDate,
  type CalendarMode,
} from '../../../lib/ethiopian-calendar';
import type { WeddingRole, WeddingWorkspaceBundle } from '../types/dashboard';
import type { RoleCapabilities } from '../utils/role-permissions';
import { computeInvitationRsvpSummaries } from '../utils/rsvp-summary';

interface SectionViewProps {
  bundle: WeddingWorkspaceBundle;
  capabilities: RoleCapabilities;
  locale: SupportedLocale;
  calendar: CalendarMode;
  labels: Record<string, string>;
}

interface SettingsViewProps extends SectionViewProps {
  onAddTeamMember?: (identifier: string, role: SharedWeddingRole) => void;
  onUpdateTeamMemberRole?: (memberId: string, role: SharedWeddingRole) => void;
  onRemoveTeamMember?: (memberId: string) => void;
}

export function RsvpAttendanceView({ bundle, locale, calendar, labels }: SectionViewProps) {
  const summaries = computeInvitationRsvpSummaries(bundle);
  const attendingSeats = summaries
    .filter((s) => s.overallStatus === 'attending')
    .reduce((sum, s) => sum + s.confirmedSeats, 0);
  const totalMaxSeats = summaries.reduce((sum, s) => sum + s.invitation.max_party_size, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-stone-900">{labels.navRsvp}</h1>
        <p className="text-xs text-stone-500">
          {attendingSeats} / {totalMaxSeats} {labels.seats} · {bundle.rsvp_history.length}{' '}
          {labels.rsvpUpdatesRecorded}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {bundle.events.map((ev) => (
          <div
            key={ev.id}
            className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs"
          >
            <div className="font-semibold text-stone-900">
              {locale === 'am' ? ev.event_name_am : ev.event_name}
            </div>
            <div className="mt-1 text-xs text-stone-600">
              {formatCalendarDateTime(ev.start_at, calendar, locale, bundle.wedding.timezone)}
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-stone-500">
              <MapPin className="h-3.5 w-3.5 text-purple-700" />
              {locale === 'am' ? ev.venue_name_am : ev.venue_name}
            </div>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-stone-900">{labels.activityWishesFeed}</h2>
        {bundle.rsvp_history.length === 0 ? (
          <p className="mt-3 text-xs text-stone-500">{labels.noActivityYet}</p>
        ) : (
          <ul className="mt-3 divide-y divide-stone-100">
            {bundle.rsvp_history.map((item) => (
              <li key={item.id} className="py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-stone-900">{item.actor_name}</strong>
                  <span className="text-stone-500">
                    {formatCalendarDateTime(
                      item.responded_at,
                      calendar,
                      locale,
                      bundle.wedding.timezone,
                    )}
                  </span>
                </div>
                <div className="mt-0.5 text-stone-600">
                  {item.previous_status
                    ? `${item.previous_status} → ${item.new_status}`
                    : item.new_status}{' '}
                  ({item.new_party_size} {labels.seats})
                </div>
                {item.guest_message && (
                  <p className="mt-1 italic text-stone-700">“{item.guest_message}”</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function EditorPlaceholderPage({ bundle, labels }: SectionViewProps) {
  const { wedding, invitation_page: page } = bundle;
  return (
    <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-800">
            <FileEdit className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-stone-900">{labels.navEditor}</h1>
            <p className="text-xs text-stone-500">
              {page?.template_name ?? 'Classic'} · v{page?.version_number.toFixed(1) ?? '1.0'} ·{' '}
              {wedding.title}
            </p>
          </div>
        </div>
        <Link
          to="/create"
          className="rounded-xl bg-purple-900 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-950"
        >
          {labels.openLiveCardStudio}
        </Link>
      </div>
      <p className="mt-4 text-sm text-stone-600">{labels.editorPlaceholderBody}</p>
    </section>
  );
}

export function EventsPlaceholderPage({ bundle, locale, labels }: SectionViewProps) {
  return (
    <section className="space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-800">
          <Calendar className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-semibold text-stone-900">{labels.navEvents}</h1>
          <p className="text-xs text-stone-500">{labels.eventsPlaceholderBody}</p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {bundle.events.map((ev) => (
          <div
            key={ev.id}
            className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-xs"
          >
            <div className="text-sm font-semibold text-stone-900">
              {locale === 'am' ? ev.event_name_am : ev.event_name}
            </div>
            <div className="mt-1 text-stone-600">
              {formatGregorianDate(ev.start_at, locale, bundle.wedding.timezone)} ·{' '}
              {formatEthiopianDate(ev.start_at, locale, bundle.wedding.timezone)}
            </div>
            <div className="mt-1 text-stone-500">
              {locale === 'am' ? ev.venue_name_am : ev.venue_name} ({ev.address})
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function MediaPlaceholderPage({ bundle, labels }: SectionViewProps) {
  const { package_summary: pkg } = bundle;
  const pct = Math.min(
    100,
    Math.round((pkg.storage_mb_used / Math.max(1, pkg.storage_mb_limit)) * 100),
  );
  return (
    <section className="space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-800">
          <ImageIcon className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-semibold text-stone-900">{labels.navMedia}</h1>
          <p className="text-xs text-stone-500">{labels.mediaPlaceholderBody}</p>
        </div>
      </div>
      <div className="max-w-md rounded-xl border border-stone-200 bg-stone-50 p-4">
        <div className="flex items-center justify-between text-xs font-semibold text-stone-800">
          <span className="flex items-center gap-1.5">
            <HardDrive className="h-4 w-4 text-purple-700" />
            {labels.mediaStorage}
          </span>
          <span>
            {pkg.storage_mb_used} MB / {pkg.storage_mb_limit} MB ({pct}%)
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-purple-700" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </section>
  );
}

export function BillingPlaceholderPage({ bundle, capabilities, locale, labels }: SectionViewProps) {
  if (!capabilities.canViewBilling) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        {labels.billingRestricted}
      </section>
    );
  }
  const { package_summary: pkg } = bundle;
  return (
    <section className="space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-800">
          <CreditCard className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-semibold text-stone-900">{labels.navBilling}</h1>
          <p className="text-xs text-stone-500">{labels.billingPlaceholderBody}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 p-4">
          <div className="text-xs text-stone-500">{labels.currentPackage}</div>
          <div className="mt-1 font-semibold text-stone-900">{pkg.name}</div>
        </div>
        <div className="rounded-xl border border-stone-200 p-4">
          <div className="text-xs text-stone-500">{labels.guestQuota}</div>
          <div className="mt-1 font-semibold text-stone-900">{pkg.guest_limit}</div>
        </div>
        <div className="rounded-xl border border-stone-200 p-4">
          <div className="text-xs text-stone-500">{labels.expiresAt}</div>
          <div className="mt-1 font-semibold text-stone-900">
            {formatGregorianDate(pkg.expires_at, locale)}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SettingsPlaceholderPage({
  bundle,
  capabilities,
  labels,
  onAddTeamMember,
  onUpdateTeamMemberRole,
  onRemoveTeamMember,
}: SettingsViewProps) {
  const { t } = useLocale();
  const { wedding, members } = bundle;
  const [identifier, setIdentifier] = useState('');
  const [newRole, setNewRole] = useState<WeddingRole>('editor');
  const canManageTeam = capabilities.canManageTeam && Boolean(onAddTeamMember);

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    const cleaned = identifier.trim();
    if (!cleaned || !onAddTeamMember) return;
    onAddTeamMember(cleaned, newRole);
    setIdentifier('');
    setNewRole('editor');
  }

  return (
    <section className="space-y-5 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-800">
          <Settings className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-semibold text-stone-900">{labels.navSettings}</h1>
          <p className="text-xs text-stone-500">{labels.settingsPlaceholderBody}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 p-4 text-xs">
          <div className="text-stone-500">{labels.weddingSlugLabel}</div>
          <div className="mt-1 font-mono font-semibold text-stone-900">
            wedora.et/w/{wedding.slug}
          </div>
        </div>
        <div className="rounded-xl border border-stone-200 p-4 text-xs">
          <div className="text-stone-500">{labels.defaultCalendar}</div>
          <div className="mt-1 font-semibold capitalize text-stone-900">
            {wedding.calendar_type}
          </div>
        </div>
        <div className="rounded-xl border border-stone-200 p-4 text-xs">
          <div className="text-stone-500">{labels.defaultLanguage}</div>
          <div className="mt-1 font-semibold text-stone-900">
            {wedding.primary_language === 'am' ? 'አማርኛ (am)' : 'English (en)'}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Users className="h-3.5 w-3.5" />
            {labels.weddingTeamMembers}
          </h2>
          <p className="mt-1 text-xs text-stone-500">{t.teamMgmt.subtitle}</p>
        </div>

        {canManageTeam ? (
          <form
            onSubmit={handleAdd}
            className="grid gap-3 rounded-xl border border-purple-100 bg-purple-50/40 p-4 sm:grid-cols-[1fr_160px_auto]"
          >
            <div>
              <label
                htmlFor="team-member-identifier"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                {t.teamMgmt.identifier}
              </label>
              <input
                id="team-member-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="selam@wedora.et or +251 911 223 344"
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900"
              />
            </div>
            <div>
              <label
                htmlFor="team-member-role"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                {t.teamMgmt.role}
              </label>
              <select
                id="team-member-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as WeddingRole)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900"
              >
                <option value="owner">Owner</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-purple-800 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-900 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {t.teamMgmt.inviteBtn}
              </button>
            </div>
          </form>
        ) : null}

        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
          {members.length === 0 ? (
            <li className="px-4 py-4 text-xs text-stone-500">{t.teamMgmt.noMembers}</li>
          ) : (
            members.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-stone-900">{m.full_name}</div>
                  <div className="text-stone-500">
                    {capabilities.isReadOnly ? '••••@wedora.et' : m.email}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canManageTeam && onUpdateTeamMemberRole ? (
                    <select
                      aria-label={`${t.teamMgmt.role} ${m.full_name}`}
                      value={m.role}
                      onChange={(e) => onUpdateTeamMemberRole(m.id, e.target.value as WeddingRole)}
                      className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold capitalize text-stone-800"
                    >
                      <option value="owner">owner</option>
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 font-semibold capitalize text-purple-800">
                      <Shield className="h-3 w-3" />
                      {m.role}
                    </span>
                  )}
                  {canManageTeam && onRemoveTeamMember && members.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => onRemoveTeamMember(m.id)}
                      aria-label={`${t.teamMgmt.remove} ${m.full_name}`}
                      className="rounded-lg border border-stone-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}
