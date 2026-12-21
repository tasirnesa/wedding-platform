import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  ExternalLink,
  FileEdit,
  HardDrive,
  Heart,
  Image as ImageIcon,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { SupportedLocale } from '@wedora/shared';
import { hasPlatformRole, useAuth } from '../../../auth/auth-context';
import { useLocale } from '../../../i18n/locale';
import type { CalendarMode } from '../../../lib/ethiopian-calendar';
import type {
  DashboardSection,
  OrganizationRecord,
  WeddingRole,
  WeddingStatus,
  WeddingWorkspaceBundle,
} from '../types/dashboard';
import type { RoleCapabilities } from '../utils/role-permissions';

interface DashboardLayoutProps {
  organizations: OrganizationRecord[];
  bundles: WeddingWorkspaceBundle[];
  activeBundle: WeddingWorkspaceBundle;
  activeSection: DashboardSection;
  activeRole: WeddingRole;
  capabilities: RoleCapabilities;
  locale: SupportedLocale;
  calendar: CalendarMode;
  onSelectWedding: (weddingId: string) => void;
  onSelectSection: (section: DashboardSection) => void;
  onChangeLocale: (locale: SupportedLocale) => void;
  onChangeCalendar: (calendar: CalendarMode) => void;
  onChangeRole: (role: WeddingRole) => void;
  onCreateWedding: (input: {
    organization_id: string;
    title: string;
    groom_name: string;
    bride_name: string;
    wedding_date: string;
    venue_name: string;
  }) => void;
  labels: Record<string, string>;
  children: ReactNode;
}

const STATUS_BADGE_STYLES: Record<WeddingStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  pending_payment: 'bg-amber-50 text-amber-800 border-amber-200',
  ready_to_publish: 'bg-sky-50 text-sky-800 border-sky-200',
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  unpublished: 'bg-stone-100 text-stone-700 border-stone-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  expired: 'bg-orange-50 text-orange-800 border-orange-200',
  archived: 'bg-zinc-100 text-zinc-600 border-zinc-200',
};

const STATUS_LABELS: Record<WeddingStatus, { en: string; am: string; om: string }> = {
  draft: { en: 'Draft', am: 'ረቂቅ', om: 'Raqiiqaa' },
  pending_payment: { en: 'Pending Payment', am: 'ክፍያ በመጠባበቅ ላይ', om: 'Kaffaltii Eegamaa' },
  ready_to_publish: { en: 'Ready to Publish', am: 'ለመታተም ዝግጁ', om: 'Eeyyeeffachuuf Qabameera' },
  published: { en: 'Published', am: 'ታትሟል', om: 'Eeyyeeffame' },
  unpublished: { en: 'Unpublished', am: 'ያልታተመ', om: 'Eeyyeeffamuu Hin Taane' },
  suspended: { en: 'Suspended', am: 'ታግዷል', om: 'Cufameera' },
  expired: { en: 'Expired', am: 'ጊዜው አልፏል', om: 'Yoo Darbe' },
  archived: { en: 'Archived', am: 'ተቀምጧል', om: 'Kuufameera' },
};

/** The languages the app itself reads in, each named in its own script. */
const APP_LOCALE_OPTIONS: { code: SupportedLocale; ownName: string }[] = [
  { code: 'en', ownName: 'English' },
  { code: 'am', ownName: 'አማርኛ' },
  { code: 'om', ownName: 'Afaan Oromoo' },
];

/** The language the top bar's toggle switches to next. */
function nextAppLocale(current: SupportedLocale): SupportedLocale {
  const index = APP_LOCALE_OPTIONS.findIndex((option) => option.code === current);
  return APP_LOCALE_OPTIONS[(index + 1) % APP_LOCALE_OPTIONS.length]!.code;
}

/** The next language's own name, as the toggle's label shows it. */
function nextAppLocaleName(current: SupportedLocale): string {
  return APP_LOCALE_OPTIONS.find((option) => option.code === nextAppLocale(current))!.ownName;
}

export function DashboardLayout({
  organizations,
  bundles,
  activeBundle,
  activeSection,
  activeRole,
  capabilities,
  locale,
  calendar,
  onSelectWedding,
  onSelectSection,
  onChangeLocale,
  onChangeCalendar,
  onChangeRole,
  onCreateWedding,
  labels,
  children,
}: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const canOpenAdmin = hasPlatformRole(user, ['admin', 'operator']);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showNewWeddingModal, setShowNewWeddingModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newGroom, setNewGroom] = useState('');
  const [newBride, setNewBride] = useState('');
  const [newDate, setNewDate] = useState('2027-02-14');
  const [newVenue, setNewVenue] = useState('');
  const [newOrgId, setNewOrgId] = useState(organizations[0]?.id ?? '');

  const { wedding, package_summary: pkg, notifications } = activeBundle;
  const activeOrg = organizations.find((o) => o.id === wedding.organization_id);
  const unreadCount = notifications.filter((n) => n.unread).length;
  const storagePct = Math.min(
    100,
    Math.round((pkg.storage_mb_used / Math.max(1, pkg.storage_mb_limit)) * 100),
  );

  const ownedBundles = bundles.filter((b) => b.ownership === 'owned');
  const memberBundles = bundles.filter((b) => b.ownership === 'member');

  const navItems: {
    id: DashboardSection;
    label: string;
    icon: ReactNode;
    hidden?: boolean;
    meta?: string;
  }[] = [
    { id: 'overview', label: labels.navOverview, icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'editor', label: labels.navEditor, icon: <FileEdit className="h-4 w-4" /> },
    { id: 'events', label: labels.navEvents, icon: <Calendar className="h-4 w-4" /> },
    { id: 'guests', label: labels.navGuests, icon: <Users className="h-4 w-4" /> },
    { id: 'rsvp', label: labels.navRsvp, icon: <UserCheck className="h-4 w-4" /> },
    {
      id: 'media',
      label: labels.navMedia,
      icon: <ImageIcon className="h-4 w-4" />,
      meta: `${pkg.storage_mb_used}/${pkg.storage_mb_limit} MB`,
    },
    {
      id: 'billing',
      label: labels.navBilling,
      icon: <CreditCard className="h-4 w-4" />,
      hidden: !capabilities.canViewBilling,
    },
    { id: 'settings', label: labels.navSettings, icon: <Settings className="h-4 w-4" /> },
  ];

  async function handleCopyPublicLink() {
    const url = `https://wedora.et/w/${wedding.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  }

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newGroom.trim() || !newBride.trim()) return;
    onCreateWedding({
      organization_id: newOrgId || organizations[0]!.id,
      title: newTitle.trim() || `${newGroom.trim()} & ${newBride.trim()}`,
      groom_name: newGroom.trim(),
      bride_name: newBride.trim(),
      wedding_date: newDate,
      venue_name: newVenue.trim() || 'Addis Ababa Venue',
    });
    setNewTitle('');
    setNewGroom('');
    setNewBride('');
    setNewVenue('');
    setShowNewWeddingModal(false);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#271546] text-purple-50">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/" className="flex items-center gap-2.5 text-white no-underline">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-300/20 text-amber-200">
            <Heart className="h-4 w-4" />
          </span>
          {!sidebarCollapsed && (
            <div className="leading-tight">
              <div className="font-serif text-base font-bold tracking-[0.18em]">WEDORA</div>
              <div className="text-[11px] text-purple-200/75">wedora.et</div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden rounded-md p-1.5 text-purple-200 hover:bg-white/10 hover:text-white lg:inline-flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="rounded-md p-1.5 text-purple-200 hover:bg-white/10 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Organization & Wedding Switcher */}
      {!sidebarCollapsed && (
        <div className="border-b border-white/10 p-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((o) => !o)}
              aria-expanded={switcherOpen}
              className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-left hover:bg-white/12"
            >
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium text-amber-200/90">
                  {activeOrg?.name}
                </div>
                <div className="truncate text-sm font-semibold text-white">{wedding.title}</div>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-purple-200" />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-purple-200 bg-white p-2 text-slate-800 shadow-xl">
                {ownedBundles.length > 0 && (
                  <div className="mb-1.5">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {labels.ownedWeddings}
                    </div>
                    {ownedBundles.map((b) => {
                      const org = organizations.find((o) => o.id === b.wedding.organization_id);
                      return (
                        <button
                          key={b.wedding.id}
                          type="button"
                          onClick={() => {
                            onSelectWedding(b.wedding.id);
                            setSwitcherOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs ${
                            b.wedding.id === wedding.id
                              ? 'bg-purple-50 font-semibold text-purple-900'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{b.wedding.title}</div>
                            <div className="truncate text-[10px] text-slate-500">{org?.name}</div>
                          </div>
                          {b.wedding.id === wedding.id && (
                            <Check className="h-3.5 w-3.5 text-purple-700" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {memberBundles.length > 0 && (
                  <div className="mb-1.5 border-t border-slate-100 pt-1.5">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {labels.assignedWeddings}
                    </div>
                    {memberBundles.map((b) => {
                      const org = organizations.find((o) => o.id === b.wedding.organization_id);
                      return (
                        <button
                          key={b.wedding.id}
                          type="button"
                          onClick={() => {
                            onSelectWedding(b.wedding.id);
                            setSwitcherOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs ${
                            b.wedding.id === wedding.id
                              ? 'bg-purple-50 font-semibold text-purple-900'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{b.wedding.title}</div>
                            <div className="truncate text-[10px] text-slate-500">
                              {org?.name} · {b.current_user_role}
                            </div>
                          </div>
                          {b.wedding.id === wedding.id && (
                            <Check className="h-3.5 w-3.5 text-purple-700" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!capabilities.isReadOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setShowNewWeddingModal(true);
                    }}
                    className="flex w-full items-center gap-1.5 rounded-lg border-t border-slate-100 px-2 pt-2 pb-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {labels.newWedding}
                  </button>
                )}
              </div>
            )}
          </div>

          {!capabilities.isReadOnly && (
            <button
              type="button"
              onClick={() => setShowNewWeddingModal(true)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-300/20"
            >
              <Plus className="h-3.5 w-3.5" />
              {labels.newWedding}
            </button>
          )}
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3" aria-label="Customer Dashboard">
        {navItems
          .filter((item) => !item.hidden)
          .map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  setMobileOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                  active
                    ? 'bg-white/16 font-semibold text-white shadow-[inset_3px_0_0_#f2c56b]'
                    : 'text-purple-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.meta && (
                  <span className="ml-2 shrink-0 rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-medium text-purple-100">
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
      </nav>

      {/* The live guest list, invitations and QR check-in for the addressed wedding. */}
      <div className="px-2.5 pb-3">
        <Link
          to="/guests"
          className="flex w-full items-center gap-2.5 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-2.5 text-left text-sm font-semibold text-amber-100 no-underline hover:bg-amber-300/20"
        >
          <UserCheck className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Live guests &amp; QR check-in</span>}
        </Link>
      </div>

      {/* Media Storage Quota Mini-Card */}
      {!sidebarCollapsed && (
        <div className="border-t border-white/10 p-3">
          <div className="rounded-xl bg-white/8 p-3">
            <div className="flex items-center justify-between text-xs text-purple-100">
              <span className="flex items-center gap-1.5 font-medium">
                <HardDrive className="h-3.5 w-3.5 text-amber-200" />
                {labels.mediaStorage}
              </span>
              <span className="font-semibold">{storagePct}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full ${storagePct >= 80 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                style={{ width: `${storagePct}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-purple-200/75">
              {pkg.storage_mb_used} MB / {pkg.storage_mb_limit} MB
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#faf7f2] text-stone-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[240px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[240px] shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 64px Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-stone-200/80 bg-white/95 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-stone-400 sm:inline">{activeOrg?.name}</span>
              <span className="hidden text-stone-300 sm:inline">/</span>
              <span className="truncate font-semibold text-stone-900">{wedding.title}</span>
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_STYLES[wedding.status]}`}
              >
                {STATUS_LABELS[wedding.status][locale]}
              </span>
            </nav>

            {wedding.status === 'published' && (
              <div className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 py-1 pl-3 pr-1.5 text-xs xl:flex">
                <span className="font-medium text-stone-700">wedora.et/w/{wedding.slug}</span>
                <button
                  type="button"
                  onClick={handleCopyPublicLink}
                  aria-label="Copy public wedding link"
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-semibold text-purple-800 shadow-xs hover:bg-purple-50"
                >
                  {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedLink ? labels.copied : labels.copy}
                </button>
                <a
                  href={`https://wedora.et/w/${wedding.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open published wedding page"
                  className="rounded-full p-1 text-stone-500 hover:bg-white hover:text-purple-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Calendar Toggle */}
            <button
              type="button"
              onClick={() => onChangeCalendar(calendar === 'gregorian' ? 'ethiopian' : 'gregorian')}
              aria-label="Toggle calendar"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Calendar className="h-3.5 w-3.5 text-purple-700" />
              <span className="hidden sm:inline">
                {calendar === 'ethiopian' ? labels.ethiopianCal : labels.gregorianCal}
              </span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => onChangeLocale(nextAppLocale(locale))}
              aria-label="Toggle language"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Languages className="h-3.5 w-3.5 text-purple-700" />
              <span>{nextAppLocaleName(locale)}</span>
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-lg border border-stone-200 bg-white p-2 text-stone-700 hover:bg-stone-50"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 z-40 mt-2 w-72 rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-400">
                    {labels.notifications}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-stone-500">{labels.noNotifications}</p>
                  ) : (
                    <ul className="space-y-2">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className="rounded-lg border border-stone-100 bg-stone-50/70 p-2 text-xs"
                        >
                          <div className="font-semibold text-stone-800">{n.title}</div>
                          <div className="mt-0.5 text-stone-600">{n.message}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Profile & Dev Role Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotificationsOpen(false);
                }}
                aria-label="Profile and role menu"
                className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-900 text-[11px] font-bold text-amber-200">
                  {wedding.groom_name.charAt(0)}
                </span>
                <span className="hidden capitalize md:inline">{activeRole}</span>
                <ChevronDown className="h-3.5 w-3.5 text-stone-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
                  <div className="border-b border-stone-100 pb-2">
                    <div className="text-xs font-bold text-stone-900">
                      {user?.fullName ?? 'Abel Bekele'}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {user?.email ?? user?.phone ?? 'abel@wedora.et'}
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-800">
                      <Shield className="h-3.5 w-3.5" />
                      {labels.devRoleSwitcher}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['owner', 'editor', 'viewer'] as WeddingRole[]).map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            onChangeRole(role);
                            setProfileOpen(false);
                          }}
                          className={`rounded-lg px-2 py-1.5 text-xs font-semibold capitalize ${
                            activeRole === role
                              ? 'bg-purple-800 text-white'
                              : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                  </div>
                  {(canOpenAdmin || user) && (
                    <div className="mt-3 space-y-1 border-t border-stone-100 pt-2">
                      {canOpenAdmin ? (
                        <Link
                          to="/admin"
                          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-purple-700" />
                          {labels.openAdminConsole}
                        </Link>
                      ) : null}
                      {user ? (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            void logout().then(() => navigate('/login', { replace: true }));
                          }}
                          className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          {t.auth.signOut}
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* New Wedding Modal */}
      {showNewWeddingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-stone-900">
                {labels.createWeddingTitle}
              </h2>
              <button
                type="button"
                onClick={() => setShowNewWeddingModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  {labels.organization}
                </label>
                <select
                  value={newOrgId}
                  onChange={(e) => setNewOrgId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    {labels.groomName}
                  </label>
                  <input
                    required
                    value={newGroom}
                    onChange={(e) => setNewGroom(e.target.value)}
                    placeholder="Samuel"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    {labels.brideName}
                  </label>
                  <input
                    required
                    value={newBride}
                    onChange={(e) => setNewBride(e.target.value)}
                    placeholder="Liya"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  {labels.weddingTitleOptional}
                </label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Samuel & Liya"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    {labels.weddingDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    {labels.primaryVenue}
                  </label>
                  <input
                    value={newVenue}
                    onChange={(e) => setNewVenue(e.target.value)}
                    placeholder="Sheraton Addis"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewWeddingModal(false)}
                  className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {labels.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-purple-800 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-900"
                >
                  {labels.createWeddingBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
