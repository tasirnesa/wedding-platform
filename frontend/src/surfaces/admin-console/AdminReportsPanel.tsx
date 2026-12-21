import { useEffect, useState } from 'react';
import type { AdminOverview, AdminWeddingSummary } from '@wedora/shared';
import { getAdminOverview, listAdminWeddings } from '../../lib/api/guests';

/**
 * The admin console's reports view, on live numbers: platform counters and one row per wedding
 * with its guests, attending and declined replies, and arrivals recorded at the door.
 */
export function AdminReportsPanel() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [weddings, setWeddings] = useState<AdminWeddingSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAdminOverview(), listAdminWeddings()]).then(
      ([overviewRow, weddingRows]) => {
        if (cancelled) return;
        setOverview(overviewRow);
        setWeddings(weddingRows);
        setFailed(false);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <section className="dash-card space-y-3">
        <h2 className="dash-card__title">Platform report</h2>
        <p className="adm-muted">
          The report could not be loaded. Check that you are signed in with an admin or operator
          account and try again.
        </p>
      </section>
    );
  }

  const kpis = overview
    ? [
        { label: 'Users', value: overview.users.total },
        {
          label: 'Admins / Operators',
          value: `${overview.users.admins} / ${overview.users.operators}`,
        },
        { label: 'Suspended users', value: overview.users.suspended },
        { label: 'Organizations', value: overview.organizations },
        {
          label: 'Weddings (published / draft)',
          value: `${overview.weddings.published} / ${overview.weddings.draft}`,
        },
        { label: 'Guests', value: overview.guests },
        { label: 'Active invitations', value: overview.invitations },
        { label: 'Replies attending', value: overview.replies.attending },
        { label: 'Replies declined', value: overview.replies.declined },
        { label: 'Replies unanswered', value: overview.pendingReplies },
        { label: 'Arrivals at the door', value: overview.checkIns },
        { label: 'Guest messages', value: overview.guestMessages },
      ]
    : [];

  return (
    <section className="dash-card space-y-4">
      <div className="dash-card__head">
        <h2 className="dash-card__title">Platform report (live)</h2>
      </div>

      {overview ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-purple-100 bg-purple-50/40 p-3 text-center"
            >
              <p className="text-lg font-bold text-purple-950">{kpi.value}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                {kpi.label}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="adm-muted">Loading the platform numbers…</p>
      )}

      {weddings === null ? (
        <p className="adm-muted">Loading the wedding report table…</p>
      ) : weddings.length === 0 ? (
        <p className="adm-muted">No weddings exist yet.</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Wedding</th>
                <th>Status</th>
                <th>Ceremony</th>
                <th>Guests</th>
                <th>Attending</th>
                <th>Declined</th>
                <th>Arrived</th>
              </tr>
            </thead>
            <tbody>
              {weddings.map((wedding) => (
                <tr key={wedding.id}>
                  <td>
                    <strong>{wedding.title}</strong>
                    <div className="adm-subtext">
                      /{wedding.organizationSlug}/{wedding.slug}
                    </div>
                  </td>
                  <td>{wedding.status}</td>
                  <td>{wedding.ceremonyStartsAt ? wedding.ceremonyStartsAt.slice(0, 10) : '—'}</td>
                  <td>{wedding.guestCount}</td>
                  <td>{wedding.attending}</td>
                  <td>{wedding.declined}</td>
                  <td>{wedding.checkedIn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
