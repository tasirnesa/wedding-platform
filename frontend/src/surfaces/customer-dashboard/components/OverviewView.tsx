import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Eye,
  FileEdit,
  Globe,
  HardDrive,
  MapPin,
  Monitor,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { SupportedLocale } from '@wedora/shared';
import { InvitationCard } from '../../../components/InvitationCard';
import {
  formatCalendarDateTime,
  formatEthiopianDate,
  formatGregorianDate,
  type CalendarMode,
} from '../../../lib/ethiopian-calendar';
import type { DashboardSection, WeddingWorkspaceBundle } from '../types/dashboard';
import type { RoleCapabilities } from '../utils/role-permissions';
import { computeInvitationRsvpSummaries } from '../utils/rsvp-summary';

interface OverviewViewProps {
  bundle: WeddingWorkspaceBundle;
  capabilities: RoleCapabilities;
  locale: SupportedLocale;
  calendar: CalendarMode;
  onNavigate: (section: DashboardSection) => void;
  onTogglePublish: () => void;
  labels: Record<string, string>;
}

export function OverviewView({
  bundle,
  capabilities,
  locale,
  calendar,
  onNavigate,
  onTogglePublish,
  labels,
}: OverviewViewProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [nowMs] = useState(() => Date.now());

  const {
    wedding,
    events,
    invitation_page: page,
    package_summary: pkg,
    rsvp_history: history,
  } = bundle;

  const primaryEvent = events[0];
  const heroDateIso = primaryEvent?.start_at ?? `${wedding.wedding_date}T07:00:00.000Z`;
  const isPublished = wedding.status === 'published';

  // Readiness Stepper logic
  const step1Ok = Boolean(wedding.groom_name && wedding.bride_name && events.length > 0);
  const step2Ok = Boolean(page && page.has_valid_template && page.title.trim());
  const step3Ok = pkg.order_status === 'paid' || pkg.is_free_tier;
  const hasUnpublishedChanges = Boolean(
    page?.published_at && Date.parse(page.updated_at) > Date.parse(page.published_at),
  );
  const step4Ok = isPublished && !hasUnpublishedChanges;

  const readinessSteps = [
    {
      id: 'couple-events',
      title: labels.stepCoupleEvents,
      ok: step1Ok,
      detail: step1Ok ? `${events.length} ${labels.eventsConfigured}` : labels.stepCoupleEventsWarn,
    },
    {
      id: 'template',
      title: labels.stepTemplate,
      ok: step2Ok,
      detail: step2Ok
        ? `${page?.template_name} v${page?.version_number.toFixed(1)}`
        : labels.stepTemplateWarn,
    },
    {
      id: 'package',
      title: labels.stepPackage,
      ok: step3Ok,
      detail: step3Ok ? pkg.name : labels.stepPackagePending,
    },
    {
      id: 'snapshot',
      title: labels.stepPublishedSnapshot,
      ok: step4Ok,
      detail: hasUnpublishedChanges
        ? labels.unpublishedChangesWarning
        : isPublished
          ? labels.snapshotLive
          : labels.notPublishedYet,
    },
  ];

  // Package quotas
  const activeGuestCount = bundle.guests.filter((g) => !g.deleted_at).length;
  const guestPct = Math.min(
    100,
    Math.round((activeGuestCount / Math.max(1, pkg.guest_limit)) * 100),
  );
  const storagePct = Math.min(
    100,
    Math.round((pkg.storage_mb_used / Math.max(1, pkg.storage_mb_limit)) * 100),
  );
  const daysLeft = Math.max(
    0,
    Math.ceil((Date.parse(pkg.expires_at) - nowMs) / (1000 * 60 * 60 * 24)),
  );
  const showUpgradeCta =
    pkg.order_status === 'pending_payment' || guestPct >= 80 || storagePct >= 80;

  // RSVP tracker calculations
  const summaries = computeInvitationRsvpSummaries(bundle);
  const attendingList = summaries.filter((s) => s.overallStatus === 'attending');
  const pendingList = summaries.filter((s) => s.overallStatus === 'pending');
  const maybeList = summaries.filter((s) => s.overallStatus === 'maybe');
  const declinedList = summaries.filter((s) => s.overallStatus === 'declined');

  const attendingSeatsSum = attendingList.reduce((sum, s) => sum + s.confirmedSeats, 0);
  const totalMaxSeats = summaries.reduce((sum, s) => sum + s.invitation.max_party_size, 0);
  const attendingSeatPct = Math.min(
    100,
    Math.round((attendingSeatsSum / Math.max(1, totalMaxSeats)) * 100),
  );

  return (
    <div className="space-y-6">
      {/* 1. Invitation Hero Card */}
      <section className="grid gap-6 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs lg:grid-cols-[260px_1fr] lg:p-6">
        {/* Left: Phone Frame Preview */}
        <div className="flex flex-col items-center">
          <div className="w-[236px] rounded-[28px] border-[6px] border-stone-900 bg-stone-900 p-1.5 shadow-lg">
            <div className="mx-auto mb-1.5 h-1.5 w-12 rounded-full bg-stone-700" />
            <div className="max-h-[300px] overflow-hidden rounded-[20px] bg-white">
              <div className="origin-top scale-[0.58] w-[172%]">
                <InvitationCard
                  title={wedding.title}
                  groomName={wedding.groom_name}
                  brideName={wedding.bride_name}
                  photoUrl={page?.content.photo_url ?? null}
                  message={
                    locale === 'am'
                      ? (page?.content.welcome_note_am ?? null)
                      : (page?.content.welcome_note ?? null)
                  }
                  language={locale}
                  timeZone={wedding.timezone}
                  startsAt={heroDateIso}
                  venueName={
                    locale === 'am'
                      ? (primaryEvent?.venue_name_am ?? '')
                      : (primaryEvent?.venue_name ?? '')
                  }
                  venueAddress={primaryEvent?.address ?? null}
                  mapsUrl={primaryEvent?.maps_url ?? null}
                  colors={page?.custom_css_tokens}
                  headingLevel={2}
                />
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="font-semibold text-stone-700">{page?.template_name ?? 'Classic'}</span>
            <span className="rounded-full bg-purple-50 px-2 py-0.5 font-semibold text-purple-800">
              v{page ? page.version_number.toFixed(1) : '1.0'}
            </span>
          </div>
        </div>

        {/* Right: Wedding Title, Dual Calendars & Primary Actions */}
        <div className="flex flex-col justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" />
              {locale === 'am'
                ? page?.content.hero_subtitle_am
                : (page?.content.hero_subtitle ?? wedding.description)}
            </div>
            <h1 className="mt-3 font-serif text-3xl font-semibold text-stone-900 sm:text-4xl">
              {wedding.title}
            </h1>
            <p className="mt-1 text-sm font-medium text-stone-600">
              {wedding.groom_name} &amp; {wedding.bride_name}
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  {labels.gregorianCal}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-stone-800">
                  <Calendar className="h-4 w-4 text-purple-700" />
                  {formatGregorianDate(heroDateIso, locale, wedding.timezone)}
                </div>
              </div>
              <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  {labels.ethiopianCal}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-stone-800">
                  <Calendar className="h-4 w-4 text-amber-700" />
                  {formatEthiopianDate(heroDateIso, locale, wedding.timezone)}
                </div>
              </div>
            </div>

            {primaryEvent && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-600">
                <MapPin className="h-3.5 w-3.5 text-purple-700" />
                <span>
                  {locale === 'am' ? primaryEvent.venue_name_am : primaryEvent.venue_name} ·{' '}
                  {primaryEvent.address}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {capabilities.canEditContent && (
              <button
                type="button"
                onClick={() => onNavigate('editor')}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-purple-950"
              >
                <FileEdit className="h-4 w-4" />
                {labels.openInvitationEditor}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-50"
            >
              <Eye className="h-4 w-4" />
              {labels.previewPage}
            </button>
            {capabilities.canPublish && (
              <button
                type="button"
                onClick={onTogglePublish}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
                  isPublished
                    ? 'border border-stone-300 bg-stone-100 text-stone-800 hover:bg-stone-200'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                <Globe className="h-4 w-4" />
                {isPublished ? labels.unpublish : labels.publish}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Publication Readiness Stepper */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold uppercase tracking-wider text-stone-500">
          {labels.publicationReadiness}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {readinessSteps.map((step, index) => (
            <div
              key={step.id}
              className={`rounded-xl border p-3.5 ${
                step.ok ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-200 bg-amber-50/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-bold text-stone-500">0{index + 1}</span>
                {step.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                )}
              </div>
              <div className="mt-1.5 text-sm font-semibold text-stone-900">{step.title}</div>
              <div
                className={`mt-1 text-xs ${step.ok ? 'text-emerald-800' : 'text-amber-800 font-medium'}`}
              >
                {step.detail}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Package Strip */}
      <section className="flex flex-col gap-4 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold text-stone-900">{pkg.name}</span>
            {pkg.order_status === 'pending_payment' && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {labels.pendingPayment}
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500">
            {daysLeft} {labels.daysRemaining} · {formatGregorianDate(pkg.expires_at, locale)}
          </p>
        </div>

        <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:max-w-xl">
          <div>
            <div className="flex justify-between text-xs font-medium text-stone-700">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-purple-700" />
                {labels.guestQuota}
              </span>
              <span>
                {activeGuestCount} / {pkg.guest_limit}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full rounded-full ${guestPct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${guestPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-stone-700">
              <span className="flex items-center gap-1">
                <HardDrive className="h-3.5 w-3.5 text-purple-700" />
                {labels.mediaStorage}
              </span>
              <span>
                {pkg.storage_mb_used} / {pkg.storage_mb_limit} MB
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full rounded-full ${storagePct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${storagePct}%` }}
              />
            </div>
          </div>
        </div>

        {showUpgradeCta && capabilities.canViewBilling && (
          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            <CreditCard className="h-3.5 w-3.5" />
            {pkg.order_status === 'pending_payment' ? labels.completePayment : labels.upgradeRenew}
          </button>
        )}
      </section>

      {/* 4. RSVP Tracker */}
      <section className="space-y-5 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-stone-900">{labels.rsvpTracker}</h2>
          <button
            type="button"
            onClick={() => onNavigate('rsvp')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-purple-800 hover:underline"
          >
            {labels.viewFullRsvp}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="text-xs font-semibold text-emerald-800">{labels.attending}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-950">{attendingSeatsSum}</span>
              <span className="text-xs text-emerald-700">
                / {totalMaxSeats} {labels.seats} ({attendingList.length} {labels.confirmedInvites})
              </span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-emerald-200/70">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${attendingSeatPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="text-xs font-semibold text-amber-800">{labels.pending}</div>
            <div className="mt-1 text-2xl font-bold text-amber-950">{pendingList.length}</div>
            <div className="mt-1 text-xs text-amber-700">{labels.awaitingResponse}</div>
          </div>

          <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4">
            <div className="text-xs font-semibold text-purple-800">{labels.maybe}</div>
            <div className="mt-1 text-2xl font-bold text-purple-950">{maybeList.length}</div>
            <div className="mt-1 text-xs text-purple-700">{labels.tentativeReplies}</div>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
            <div className="text-xs font-semibold text-rose-800">{labels.declined}</div>
            <div className="mt-1 text-2xl font-bold text-rose-950">{declinedList.length}</div>
            <div className="mt-1 text-xs text-rose-700">{labels.unableToAttend}</div>
          </div>
        </div>

        {/* Per-event Breakdown + Activity & Wishes Feed */}
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
              {labels.perEventBreakdown}
            </h3>
            {events.map((ev) => {
              const invitedGuestIds = new Set(
                bundle.wedding_event_guests
                  .filter((eg) => eg.event_id === ev.id)
                  .map((eg) => eg.guest_id),
              );
              const eventInvitations = bundle.invitations.filter(
                (inv) => inv.status !== 'archived' && invitedGuestIds.has(inv.guest_id),
              );

              let att = 0;
              let may = 0;
              let dec = 0;
              let pen = 0;

              eventInvitations.forEach((inv) => {
                const resp = bundle.rsvp_responses.find(
                  (r) => r.invitation_id === inv.id && r.event_id === ev.id,
                );
                if (!resp) {
                  pen += inv.max_party_size;
                } else if (resp.attendance_status === 'attending') {
                  att += resp.party_size;
                } else if (resp.attendance_status === 'maybe') {
                  may += resp.party_size;
                } else if (resp.attendance_status === 'declined') {
                  dec += inv.max_party_size;
                } else {
                  pen += inv.max_party_size;
                }
              });

              const total = Math.max(1, att + may + pen + dec);

              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-stone-900">
                        {locale === 'am' ? ev.event_name_am : ev.event_name}
                      </div>
                      <div className="mt-0.5 text-xs text-stone-600">
                        {locale === 'am' ? ev.venue_name_am : ev.venue_name} · {ev.address}
                      </div>
                      <div className="mt-1 text-xs text-stone-500">
                        {formatCalendarDateTime(ev.start_at, 'gregorian', locale, wedding.timezone)}
                        {' · '}
                        {formatEthiopianDate(ev.start_at, locale, wedding.timezone)}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        ev.rsvp_required
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {ev.rsvp_required ? labels.rsvpRequired : labels.openAttendance}
                    </span>
                  </div>

                  {/* Segmented Bar */}
                  <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-stone-200">
                    <div
                      className="bg-emerald-500"
                      style={{ width: `${(att / total) * 100}%` }}
                      title={`Attending: ${att}`}
                    />
                    <div
                      className="bg-purple-500"
                      style={{ width: `${(may / total) * 100}%` }}
                      title={`Maybe: ${may}`}
                    />
                    <div
                      className="bg-amber-400"
                      style={{ width: `${(pen / total) * 100}%` }}
                      title={`Pending: ${pen}`}
                    />
                    <div
                      className="bg-rose-400"
                      style={{ width: `${(dec / total) * 100}%` }}
                      title={`Declined: ${dec}`}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-stone-600">
                    <span className="text-emerald-700 font-semibold">
                      {labels.attending}: {att}
                    </span>
                    <span className="text-purple-700 font-semibold">
                      {labels.maybe}: {may}
                    </span>
                    <span className="text-amber-700 font-semibold">
                      {labels.pending}: {pen}
                    </span>
                    <span className="text-rose-700 font-semibold">
                      {labels.declined}: {dec}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
              {labels.activityWishesFeed}
            </h3>
            {history.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-200 p-6 text-center text-xs text-stone-500">
                {labels.noActivityYet}
              </div>
            ) : (
              <ul className="space-y-2.5">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-stone-200/80 bg-stone-50/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-stone-900">{item.actor_name}</strong>
                      <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-purple-800">
                        {item.new_status}
                      </span>
                    </div>
                    <div className="mt-1 text-stone-600">
                      {item.previous_status
                        ? `${item.previous_status} → ${item.new_status}, ${item.new_party_size} ${labels.guestsUnit}`
                        : `${item.new_status}, ${item.new_party_size} ${labels.guestsUnit}`}
                    </div>
                    {item.guest_message && (
                      <blockquote className="mt-1.5 border-l-2 border-amber-300 pl-2 italic text-stone-700">
                        “{item.guest_message}”
                      </blockquote>
                    )}
                    <div className="mt-1.5 text-[11px] text-stone-400">
                      {formatCalendarDateTime(
                        item.responded_at,
                        calendar,
                        locale,
                        wedding.timezone,
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Full-Screen Preview Modal with Mobile / Desktop Switch */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-stone-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={labels.previewPage}
        >
          <div className="flex h-16 items-center justify-between border-b border-white/10 bg-stone-900 px-4 text-white lg:px-6">
            <div className="font-semibold">
              {wedding.title} — {labels.previewPage}
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-lg border border-white/15 bg-stone-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${
                    previewDevice === 'mobile' ? 'bg-purple-700 text-white' : 'text-stone-300'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${
                    previewDevice === 'desktop' ? 'bg-purple-700 text-white' : 'text-stone-300'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview"
                className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 items-start justify-center overflow-y-auto p-6">
            <div
              className={`w-full transition-all ${
                previewDevice === 'mobile'
                  ? 'max-w-[375px] rounded-[32px] border-[8px] border-stone-800 bg-stone-100 p-3 shadow-2xl'
                  : 'max-w-2xl rounded-2xl bg-stone-100 p-8 shadow-2xl'
              }`}
            >
              <InvitationCard
                title={wedding.title}
                groomName={wedding.groom_name}
                brideName={wedding.bride_name}
                photoUrl={page?.content.photo_url ?? null}
                message={
                  locale === 'am'
                    ? (page?.content.welcome_note_am ?? null)
                    : (page?.content.welcome_note ?? null)
                }
                language={locale}
                timeZone={wedding.timezone}
                startsAt={heroDateIso}
                venueName={
                  locale === 'am'
                    ? (primaryEvent?.venue_name_am ?? '')
                    : (primaryEvent?.venue_name ?? '')
                }
                venueAddress={primaryEvent?.address ?? null}
                mapsUrl={primaryEvent?.maps_url ?? null}
                colors={page?.custom_css_tokens}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
