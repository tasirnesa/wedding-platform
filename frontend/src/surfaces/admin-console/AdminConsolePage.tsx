import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  INVITATION_COLOR_THEMES,
  resolveVenueMapsLink,
  type CeremonyInvitation,
} from '@wedora/shared';
import { useAuth } from '../../auth/auth-context';
import {
  DonutChart,
  PackageBarChart,
  TrendLineChart,
} from '../../components/dashboard/DashboardCharts';
import { DashboardShell, type SidebarNavItem } from '../../components/dashboard/DashboardShell';
import { LocaleToggle } from '../../components/ui/LocaleToggle';
import { useLocale } from '../../i18n/locale';
import {
  editInvitationPath,
  invitationPath,
  listInvitations,
} from '../../lib/api/ceremony-invitations';
import { formatCeremonyDate } from '../../lib/date-time';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AdminReportsPanel } from './AdminReportsPanel';
import './AdminConsolePage.css';

type AdminSection =
  | 'dashboard'
  | 'transactions'
  | 'templates'
  | 'projects'
  | 'users'
  | 'support'
  | 'reports'
  | 'settings';

type PaymentStatus = 'Pending' | 'Confirmed' | 'Under Review';

interface PaymentRecord {
  id: string;
  provider: string;
  reference: string;
  amount: string;
  status: PaymentStatus;
}

const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: 'pay-1',
    provider: 'CBE Bank Transfer',
    reference: '#TRX-20261201-001',
    amount: 'ETB 15,000',
    status: 'Pending',
  },
  {
    id: 'pay-2',
    provider: 'Chapa Payment',
    reference: '#TRX-20261130-872',
    amount: 'ETB 8,500',
    status: 'Confirmed',
  },
  {
    id: 'pay-3',
    provider: 'Telebirr Payment',
    reference: '#TRX-20261130-771',
    amount: 'ETB 12,000',
    status: 'Confirmed',
  },
  {
    id: 'pay-4',
    provider: 'Bank Transfer',
    reference: '#TRX-20261129-654',
    amount: 'ETB 15,000',
    status: 'Under Review',
  },
];

export function AdminConsolePage() {
  const { locale, t } = useLocale();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [invitations, setInvitations] = useState<CeremonyInvitation[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [paymentTab, setPaymentTab] = useState<'all' | 'pending' | 'approved'>('all');
  const [revenueRange, setRevenueRange] = useState<'6m' | '12m'>('6m');
  const [packagePeriod, setPackagePeriod] = useState<'month' | 'quarter'>('month');

  useEffect(() => {
    let cancelled = false;
    listInvitations().then(
      (rows) => {
        if (!cancelled) {
          setInvitations(rows);
          setLoadFailed(false);
        }
      },
      () => {
        if (!cancelled) {
          setLoadFailed(true);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  function approvePayment(id: string) {
    setPayments((current) => current.map((p) => (p.id === id ? { ...p, status: 'Confirmed' } : p)));
  }

  const pendingVerifications = payments.filter((p) => p.status !== 'Confirmed').length;
  const approvedPayments = payments.filter((p) => p.status === 'Confirmed').length;
  const visiblePayments = payments.filter((p) => {
    if (paymentTab === 'pending') return p.status !== 'Confirmed';
    if (paymentTab === 'approved') return p.status === 'Confirmed';
    return true;
  });

  const navItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      label: t.adminDash.navDashboard,
      icon: '⌂',
      active: section === 'dashboard',
      onClick: () => setSection('dashboard'),
    },
    {
      id: 'transactions',
      label: t.adminDash.navTransactions,
      icon: '⇄',
      active: section === 'transactions',
      onClick: () => setSection('transactions'),
    },
    {
      id: 'templates',
      label: t.adminDash.navTemplates,
      icon: '▤',
      active: section === 'templates',
      onClick: () => setSection('templates'),
    },
    {
      id: 'projects',
      label: t.adminDash.navProjects,
      icon: '💍',
      active: section === 'projects',
      onClick: () => setSection('projects'),
    },
    {
      id: 'users',
      label: t.adminDash.navUsers,
      icon: '👥',
      active: section === 'users',
      onClick: () => setSection('users'),
    },
    {
      id: 'support',
      label: t.adminDash.navSupport,
      icon: 'ⓘ',
      active: section === 'support',
      onClick: () => setSection('support'),
    },
    {
      id: 'reports',
      label: t.adminDash.navReports,
      icon: '📊',
      active: section === 'reports',
      onClick: () => setSection('reports'),
    },
    {
      id: 'settings',
      label: t.adminDash.navSettings,
      icon: '⚙',
      active: section === 'settings',
      onClick: () => setSection('settings'),
    },
  ];

  const publishedCount = invitations.length;
  const draftCount = 2;
  const archivedCount = 1;
  const totalProjects = publishedCount + draftCount + archivedCount;
  const orgCount = new Set(invitations.map((i) => i.organizationSlug)).size || 1;

  const revenueSeries =
    revenueRange === '6m'
      ? [
          { name: 'Basic', color: '#4285f4', values: [180, 260, 230, 310, 280, 360] },
          { name: 'Premium', color: '#6b3ec2', values: [300, 410, 480, 560, 620, 660] },
          { name: 'Luxury', color: '#f2a93b', values: [470, 640, 740, 810, 910, 960] },
        ]
      : [
          { name: 'Basic', color: '#4285f4', values: [140, 210, 250, 290, 320, 360] },
          { name: 'Premium', color: '#6b3ec2', values: [260, 390, 510, 590, 640, 690] },
          { name: 'Luxury', color: '#f2a93b', values: [420, 610, 760, 850, 940, 1050] },
        ];

  const packageBars =
    packagePeriod === 'month'
      ? [
          { label: 'Basic', amountLabel: 'ETB 320K', value: 320 },
          { label: 'Premium', amountLabel: 'ETB 540K', value: 540 },
          { label: 'Luxury', amountLabel: 'ETB 760K', value: 760 },
        ]
      : [
          { label: 'Basic', amountLabel: 'ETB 890K', value: 890 },
          { label: 'Premium', amountLabel: 'ETB 1.48M', value: 1480 },
          { label: 'Luxury', amountLabel: 'ETB 2.15M', value: 2150 },
        ];

  const templateCards = [
    {
      name: 'Modern Royal',
      version: 'v1.2.0',
      uses: '12.5k uses',
      popular: true,
      theme: INVITATION_COLOR_THEMES[1]!,
    },
    {
      name: 'Ethiopian Heritage',
      version: 'v1.1.0',
      uses: '8.7k uses',
      popular: false,
      theme: INVITATION_COLOR_THEMES[6]!,
    },
    {
      name: 'Minimal Elegance',
      version: 'v1.0.0',
      uses: '6.3k uses',
      popular: false,
      theme: INVITATION_COLOR_THEMES[0]!,
    },
  ];

  const sidebarFooter = (
    <div className="adm-help-box">
      <div className="adm-help-box__icon" aria-hidden="true">
        🎧
      </div>
      <strong className="adm-help-box__title">{t.adminDash.needHelp}</strong>
      <p className="adm-help-box__sub">{t.adminDash.support247}</p>
      <button type="button" className="adm-help-box__btn" onClick={() => setSection('support')}>
        {t.adminDash.contactSupport}
      </button>
    </div>
  );

  const topBarLeft = (
    <span className="dash-pill dash-pill--live">
      <span className="dash-pill__dot" />
      {t.adminDash.systemOnline}
    </span>
  );

  const topBarRight = (
    <>
      <span className="adm-admin-badge">
        <span className="dash-pill__dot" />
        {user?.fullName ?? 'Admin One'}
      </span>
      <span className="adm-bell" aria-label="Notifications">
        🔔 <span className="adm-bell__count">{pendingVerifications + 1}</span>
      </span>
      <LocaleToggle />
      <Link to="/dashboard" className="dash-btn-outline">
        {t.nav.customerView}
      </Link>
      {user ? (
        <button
          type="button"
          onClick={() => {
            void logout().then(() => navigate('/login', { replace: true }));
          }}
          className="dash-btn-outline"
        >
          {t.auth.signOut}
        </button>
      ) : null}
    </>
  );

  const showAll = section === 'dashboard';

  return (
    <DashboardShell
      brand={t.brand}
      brandSubtitle={t.adminDash.consoleSubtitle}
      navItems={navItems}
      sidebarFooter={sidebarFooter}
      topBarLeft={topBarLeft}
      topBarRight={topBarRight}
    >
      <header className="adm-welcome">
        <div>
          <h1 className="adm-welcome__title">{t.adminDash.welcomeTitle}</h1>
          <p className="adm-welcome__sub">{t.adminDash.welcomeSubtitle}</p>
        </div>
        <Link to="/create" className="dash-btn-purple">
          {t.dashboard.newInvitation}
        </Link>
      </header>

      <section className="adm-kpis" aria-label="Platform metrics">
        <div className="adm-kpi adm-kpi--purple">
          <span className="adm-kpi__label">{t.adminDash.grossRevenue}</span>
          <strong className="adm-kpi__value">ETB 1,248,750</strong>
          <span className="adm-kpi__delta">↑ 12.5%</span>
        </div>
        <div className="adm-kpi adm-kpi--green">
          <span className="adm-kpi__label">{t.adminDash.activeProjects}</span>
          <strong className="adm-kpi__value">{publishedCount}</strong>
          <span className="adm-kpi__delta">↑ 8.3%</span>
        </div>
        <div className="adm-kpi adm-kpi--blue">
          <span className="adm-kpi__label">{t.adminDash.organizations}</span>
          <strong className="adm-kpi__value">{orgCount}</strong>
          <span className="adm-kpi__delta">↑ 6.1%</span>
        </div>
        <div className="adm-kpi adm-kpi--amber">
          <span className="adm-kpi__label">{t.adminDash.pendingVerifications}</span>
          <strong className="adm-kpi__value">{pendingVerifications}</strong>
          <span className="adm-kpi__delta">{t.adminDash.requiresReview}</span>
        </div>
      </section>

      {section === 'reports' && <AdminReportsPanel />}

      {(showAll || section === 'transactions' || section === 'reports') && (
        <div className="adm-two-col">
          {(showAll || section === 'reports') && (
            <section className="dash-card">
              <div className="dash-card__head">
                <h2 className="dash-card__title">{t.adminDash.revenueTrends}</h2>
                <select
                  aria-label="Revenue period"
                  className="adm-select"
                  value={revenueRange}
                  onChange={(event) => setRevenueRange(event.target.value as '6m' | '12m')}
                >
                  <option value="6m">{t.adminDash.last6Months}</option>
                  <option value="12m">{t.adminDash.last12Months}</option>
                </select>
              </div>
              <TrendLineChart
                labels={['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']}
                yTicks={['1.2M', '900K', '600K', '300K', '0K']}
                maxValue={1200}
                series={revenueSeries}
              />
            </section>
          )}

          {(showAll || section === 'transactions') && (
            <section className="dash-card">
              <div className="dash-card__head">
                <h2 className="dash-card__title">{t.adminDash.reconciliation}</h2>
                <div className="adm-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentTab === 'all'}
                    className={paymentTab === 'all' ? 'adm-tab adm-tab--active' : 'adm-tab'}
                    onClick={() => setPaymentTab('all')}
                  >
                    All ({payments.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentTab === 'pending'}
                    className={paymentTab === 'pending' ? 'adm-tab adm-tab--active' : 'adm-tab'}
                    onClick={() => setPaymentTab('pending')}
                  >
                    Pending ({pendingVerifications})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentTab === 'approved'}
                    className={paymentTab === 'approved' ? 'adm-tab adm-tab--active' : 'adm-tab'}
                    onClick={() => setPaymentTab('approved')}
                  >
                    Approved ({approvedPayments})
                  </button>
                </div>
              </div>

              <ul className="adm-pay-list">
                {visiblePayments.map((pay) => (
                  <li key={pay.id} className="adm-pay-row">
                    <div className="adm-pay-row__info">
                      <strong>{pay.provider}</strong>
                      <span>
                        {pay.reference} · {pay.amount}
                      </span>
                    </div>
                    <div className="adm-pay-row__actions">
                      <span
                        className={`adm-pay-pill adm-pay-pill--${pay.status.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        {pay.status}
                      </span>
                      {pay.status !== 'Confirmed' && (
                        <button
                          type="button"
                          className="dash-btn-outline"
                          onClick={() => approvePayment(pay.id)}
                        >
                          {t.adminDash.approve}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {(showAll || section === 'templates' || section === 'reports') && (
        <div className="adm-two-col">
          {(showAll || section === 'templates') && (
            <section className="dash-card">
              <div className="dash-card__head">
                <h2 className="dash-card__title">{t.adminDash.templateCatalog}</h2>
                <Link to="/create" className="dash-btn-outline">
                  {t.adminDash.useTemplate}
                </Link>
              </div>
              <div className="adm-templates">
                {templateCards.map((tpl) => (
                  <div key={tpl.name} className="adm-tpl-card">
                    <div
                      className="adm-tpl-card__preview"
                      style={{
                        backgroundColor: tpl.theme.cardColor,
                        borderColor: tpl.theme.accentColor,
                        color: tpl.theme.textColor,
                      }}
                    >
                      {tpl.popular && <span className="adm-tpl-card__badge">Popular</span>}
                      <span className="adm-tpl-card__sample">WEDORA</span>
                    </div>
                    <strong className="adm-tpl-card__name">{tpl.name}</strong>
                    <span className="adm-tpl-card__meta">
                      {tpl.version} · {tpl.uses}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(showAll || section === 'reports') && (
            <section className="dash-card">
              <div className="dash-card__head">
                <h2 className="dash-card__title">{t.adminDash.projectStatusOverview}</h2>
              </div>
              <DonutChart
                centerValue={totalProjects}
                centerLabel={t.adminDash.projectsLabel}
                segments={[
                  {
                    label: t.adminDash.published,
                    value: publishedCount,
                    color: '#22a35a',
                    detail: `${publishedCount} (${Math.round((publishedCount / Math.max(1, totalProjects)) * 100)}%)`,
                  },
                  {
                    label: t.adminDash.draft,
                    value: draftCount,
                    color: '#f0b429',
                    detail: `${draftCount} (${Math.round((draftCount / Math.max(1, totalProjects)) * 100)}%)`,
                  },
                  {
                    label: t.adminDash.archived,
                    value: archivedCount,
                    color: '#8854d0',
                    detail: `${archivedCount} (${Math.round((archivedCount / Math.max(1, totalProjects)) * 100)}%)`,
                  },
                ]}
              />
            </section>
          )}
        </div>
      )}

      {(showAll || section === 'reports' || section === 'support') && (
        <div className="adm-two-col">
          <section className="dash-card">
            <div className="dash-card__head">
              <h2 className="dash-card__title">{t.adminDash.recentActivities}</h2>
            </div>
            <ul className="adm-activity-list">
              {invitations.slice(0, 2).map((inv) => (
                <li key={inv.id} className="adm-activity-item">
                  <span className="adm-activity-dot adm-activity-dot--purple" />
                  <span className="adm-activity-text">
                    {t.adminDash.activityProjectCreated} ({inv.title})
                  </span>
                </li>
              ))}
              <li className="adm-activity-item">
                <span className="adm-activity-dot adm-activity-dot--green" />
                <span className="adm-activity-text">
                  New payment received — ETB 15,000 (#TRX-20261201-001)
                </span>
              </li>
              <li className="adm-activity-item">
                <span className="adm-activity-dot adm-activity-dot--amber" />
                <span className="adm-activity-text">Bank transfer awaiting verification (CBE)</span>
              </li>
            </ul>
          </section>

          <section className="dash-card">
            <div className="dash-card__head">
              <h2 className="dash-card__title">{t.adminDash.topPackages}</h2>
              <select
                aria-label="Package period"
                className="adm-select"
                value={packagePeriod}
                onChange={(event) => setPackagePeriod(event.target.value as 'month' | 'quarter')}
              >
                <option value="month">{t.adminDash.thisMonth}</option>
                <option value="quarter">{t.adminDash.thisQuarter}</option>
              </select>
            </div>
            <PackageBarChart bars={packageBars} />
          </section>
        </div>
      )}

      {(showAll || section === 'projects') && (
        <section className="dash-card">
          <div className="dash-card__head">
            <h2 className="dash-card__title">
              {t.adminDash.liveWeddingProjects} ({invitations.length})
            </h2>
            <Link to="/create" className="dash-btn-outline">
              {t.dashboard.newInvitation}
            </Link>
          </div>
          {loadFailed ? (
            <p className="adm-muted">{t.dashboard.loadFailed}</p>
          ) : invitations.length === 0 ? (
            <p className="adm-muted">{t.dashboard.emptySubtitle}</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t.adminDash.projectColumn}</th>
                    <th>{t.invitation.venue}</th>
                    <th>{t.invitation.ceremony}</th>
                    <th>{t.create.colors}</th>
                    <th>{t.customerDash.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((inv) => {
                    const mapLink = resolveVenueMapsLink({
                      mapsUrl: inv.ceremony.mapsUrl,
                      venueName: inv.ceremony.venueName,
                      venueAddress: inv.ceremony.venueAddress,
                    });
                    return (
                      <tr key={inv.id}>
                        <td>
                          <strong>{inv.title}</strong>
                          <div className="adm-subtext">
                            /{inv.organizationSlug}/{inv.slug}
                          </div>
                        </td>
                        <td>
                          <span>{inv.ceremony.venueName}</span>
                          {mapLink && (
                            <div>
                              <a
                                href={mapLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="adm-map-link"
                              >
                                {t.invitation.openInMaps}
                              </a>
                            </div>
                          )}
                        </td>
                        <td>{formatCeremonyDate(inv.ceremony.startsAt, inv.timeZone, locale)}</td>
                        <td>
                          <span
                            className="adm-color-chip"
                            style={{
                              backgroundColor: inv.colors.cardColor,
                              borderColor: inv.colors.accentColor,
                              color: inv.colors.textColor,
                            }}
                          >
                            {inv.colors.preset}
                          </span>
                        </td>
                        <td className="adm-row-actions">
                          <Link className="link-button" to={invitationPath(inv)}>
                            {t.dashboard.viewCard}
                          </Link>
                          <Link className="link-button" to={editInvitationPath(inv)}>
                            {t.dashboard.edit}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {section === 'users' && <AdminUsersPanel currentUserId={user?.id} />}

      {section === 'settings' && (
        <section className="dash-card">
          <div className="dash-card__head">
            <h2 className="dash-card__title">{t.adminDash.navSettings}</h2>
          </div>
          <p className="adm-muted">{t.adminDash.settingsSummary}</p>
        </section>
      )}
    </DashboardShell>
  );
}
