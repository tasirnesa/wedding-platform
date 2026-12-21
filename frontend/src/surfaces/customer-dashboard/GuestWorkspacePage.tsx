import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type {
  CeremonyGuestMessage,
  CeremonyInvitation,
  GuestQrResponse,
  ManagedGuest,
  RsvpSummary,
} from '@wedora/shared';
import { useAuth } from '../../auth/auth-context';
import { ApiError } from '../../lib/api/client';
import {
  createManagedGuest,
  fetchGuestListCsv,
  getRsvpSummary,
  getWeddingReport,
  inviteManagedGuest,
  listManagedGuests,
  removeManagedGuest,
} from '../../lib/api/guests';
import { listGuestMessages, listInvitations } from '../../lib/api/ceremony-invitations';

/**
 * The couple's live workspace for one wedding: add guests, invite them with a QR code each,
 * watch who is coming, read the messages guests wrote, and download the closing report.
 */
export function GuestWorkspacePage() {
  const { organizationSlug, weddingSlug } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [invitations, setInvitations] = useState<CeremonyInvitation[]>([]);
  const [invitationsFailed, setInvitationsFailed] = useState(false);
  const [guests, setGuests] = useState<ManagedGuest[] | null>(null);
  const [summary, setSummary] = useState<RsvpSummary | null>(null);
  const [messages, setMessages] = useState<CeremonyGuestMessage[] | null>(null);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [groupName, setGroupName] = useState('');
  const [category, setCategory] = useState('');
  const [partySizeAllowed, setPartySizeAllowed] = useState('1');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [qrShown, setQrShown] = useState<{ guestName: string; qr: GuestQrResponse } | null>(null);

  const activeInvitation = useMemo(() => {
    if (invitations.length === 0) return null;
    if (organizationSlug && weddingSlug) {
      const matched = invitations.find(
        (invitation) =>
          invitation.organizationSlug === organizationSlug && invitation.slug === weddingSlug,
      );
      if (matched) return matched;
    }
    return invitations[0]!;
  }, [invitations, organizationSlug, weddingSlug]);

  const loadWorkspace = useCallback(async (invitation: CeremonyInvitation) => {
    setGuests(null);
    setSummary(null);
    setMessages(null);
    setLoadFailed(null);
    const ref = { organizationSlug: invitation.organizationSlug, slug: invitation.slug };
    try {
      const [guestRows, summaryRow, messageRows] = await Promise.all([
        listManagedGuests(ref),
        getRsvpSummary(ref),
        listGuestMessages(invitation.organizationSlug, invitation.slug),
      ]);
      setGuests(guestRows);
      setSummary(summaryRow);
      setMessages(messageRows);
    } catch (err) {
      setLoadFailed(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The guest list could not be loaded. Please try again.',
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listInvitations().then(
      (rows) => {
        if (cancelled) return;
        setInvitations(rows);
        setInvitationsFailed(false);
        const target =
          rows.find(
            (invitation) =>
              invitation.organizationSlug === organizationSlug && invitation.slug === weddingSlug,
          ) ?? rows[0];
        if (target) {
          void loadWorkspace(target);
        }
      },
      () => {
        if (!cancelled) setInvitationsFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
    // Reload the wedding list whenever the addressed wedding changes.
  }, [organizationSlug, weddingSlug, loadWorkspace]);

  function selectWedding(invitation: CeremonyInvitation) {
    navigate(
      `/guests/${encodeURIComponent(invitation.organizationSlug)}/${encodeURIComponent(
        invitation.slug,
      )}`,
    );
  }

  async function handleAddGuest(event: FormEvent) {
    event.preventDefault();
    if (!activeInvitation) return;
    setFormError(null);
    setStatusMessage(null);
    if (fullName.trim().length < 2) {
      setFormError("Enter the guest's full name.");
      return;
    }
    setBusy(true);
    try {
      await createManagedGuest(
        { organizationSlug: activeInvitation.organizationSlug, slug: activeInvitation.slug },
        {
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          groupName: groupName.trim() || undefined,
          category: category.trim() || undefined,
          notes: notes.trim() || undefined,
          partySizeAllowed: Number(partySizeAllowed) || 1,
          eventIds: [],
        },
      );
      setFullName('');
      setPhone('');
      setEmail('');
      setGroupName('');
      setCategory('');
      setPartySizeAllowed('1');
      setNotes('');
      setStatusMessage(`${fullName.trim()} was added and invited.`);
      await loadWorkspace(activeInvitation);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldError = err.fieldErrors()?.[0]?.message;
        setFormError(fieldError ?? err.errorMessage() ?? 'The guest could not be added.');
      } else {
        setFormError('The guest could not be added.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleInvite(guestId: string, guestName: string) {
    if (!activeInvitation) return;
    setBusy(true);
    try {
      const receipt = await inviteManagedGuest(
        { organizationSlug: activeInvitation.organizationSlug, slug: activeInvitation.slug },
        guestId,
      );
      setQrShown({ guestName, qr: receipt.qr });
      await loadWorkspace(activeInvitation);
    } catch (err) {
      setStatusMessage(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The invitation could not be sent.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(guest: ManagedGuest) {
    if (!activeInvitation) return;
    if (!window.confirm(`Remove ${guest.fullName} from the guest list?`)) return;
    setBusy(true);
    try {
      await removeManagedGuest(
        { organizationSlug: activeInvitation.organizationSlug, slug: activeInvitation.slug },
        guest.id,
      );
      setStatusMessage(`${guest.fullName} was removed; their QR code no longer works.`);
      await loadWorkspace(activeInvitation);
    } catch (err) {
      setStatusMessage(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The guest could not be removed.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadCsv() {
    if (!activeInvitation) return;
    setBusy(true);
    try {
      const csv = await fetchGuestListCsv({
        organizationSlug: activeInvitation.organizationSlug,
        slug: activeInvitation.slug,
      });
      triggerDownload(`guest-list-${activeInvitation.slug}.csv`, 'text/csv', csv);
    } catch (err) {
      setStatusMessage(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The file could not be prepared.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadReport() {
    if (!activeInvitation) return;
    setBusy(true);
    try {
      const report = await getWeddingReport({
        organizationSlug: activeInvitation.organizationSlug,
        slug: activeInvitation.slug,
      });
      triggerDownload(
        `report-${activeInvitation.slug}.json`,
        'application/json',
        JSON.stringify(report, null, 2),
      );
    } catch (err) {
      setStatusMessage(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The report could not be prepared.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 p-4 text-stone-900 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-purple-950">Guests &amp; QR codes</h1>
          <p className="text-xs text-stone-500">
            Invite guests one by one; every invitation carries its own QR code for the door.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-900">
            {user?.fullName ?? 'Signed in'}
          </span>
          <Link to="/dashboard" className="text-xs font-semibold text-purple-800">
            Dashboard
          </Link>
          {user ? (
            <button
              type="button"
              onClick={() => void logout().then(() => navigate('/login', { replace: true }))}
              className="text-xs font-semibold text-rose-700"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </header>

      {invitationsFailed ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Your invitations could not be loaded. Refresh the page or create one first from the{' '}
          <Link to="/create" className="font-semibold underline">
            create page
          </Link>
          .
        </p>
      ) : invitations.length === 0 ? (
        <p className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600">
          You have no wedding yet.{' '}
          <Link to="/create" className="font-semibold text-purple-800 underline">
            Create your invitation
          </Link>{' '}
          first; the guest workspace opens for it right after.
        </p>
      ) : (
        <>
          <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Wedding
            </span>
            {invitations.map((invitation) => (
              <button
                key={invitation.id}
                type="button"
                onClick={() => selectWedding(invitation)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  activeInvitation?.id === invitation.id
                    ? 'bg-purple-900 text-white'
                    : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {invitation.title}
              </button>
            ))}
          </section>

          {summary ? (
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Invited', value: summary.invited },
                { label: 'Attending', value: summary.attending },
                { label: 'Attending seats', value: summary.attendingHeads },
                { label: 'Declined', value: summary.declined },
                { label: 'Not answered', value: summary.pending },
                { label: 'Arrived', value: summary.checkedIn },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-stone-200 bg-white p-3 text-center shadow-sm"
                >
                  <p className="text-lg font-bold text-purple-950">{card.value}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                    {card.label}
                  </p>
                </div>
              ))}
            </section>
          ) : null}

          <section className="rounded-2xl border border-purple-100 bg-purple-50/50 p-4">
            <h2 className="text-sm font-bold text-purple-950">Add and invite a guest</h2>
            <form onSubmit={handleAddGuest} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-stone-700">
                Full name
                <input
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Phone (+251…)
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+251911223344"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Group
                <input
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="Bride Family"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Category
                <input
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="VIP"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Seats to reserve
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={partySizeAllowed}
                  onChange={(event) => setPartySizeAllowed(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-stone-700 sm:col-span-2">
                Note for yourselves
                <input
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-purple-900 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-800 disabled:opacity-60"
                >
                  Add &amp; invite
                </button>
              </div>
            </form>
            {formError ? (
              <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">
                {formError}
              </p>
            ) : null}
          </section>

          {statusMessage ? (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800"
            >
              {statusMessage}
            </p>
          ) : null}
          {loadFailed ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800"
            >
              {loadFailed}
            </p>
          ) : null}

          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 p-3">
              <h2 className="text-sm font-bold text-stone-900">
                Guest list ({guests?.length ?? 0})
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadCsv()}
                  className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60"
                >
                  Guest list (CSV)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadReport()}
                  className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60"
                >
                  Full report (JSON)
                </button>
              </div>
            </div>
            {guests === null ? (
              <p className="p-4 text-sm text-stone-500">Loading the guest list…</p>
            ) : guests.length === 0 ? (
              <p className="p-4 text-sm text-stone-500">
                No guests yet. Add the first one above; guests who reply on the invitation site join
                this list on their own.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 text-[10px] uppercase tracking-wider text-stone-400">
                    <tr>
                      <th className="px-3 py-2">Guest</th>
                      <th className="px-3 py-2">Group</th>
                      <th className="px-3 py-2">Seats</th>
                      <th className="px-3 py-2">Reply</th>
                      <th className="px-3 py-2">Message</th>
                      <th className="px-3 py-2">Arrived</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guests.map((guest) => (
                      <tr key={guest.id} className="border-t border-stone-100">
                        <td className="px-3 py-2">
                          <strong className="text-stone-900">{guest.fullName}</strong>
                          <div className="text-stone-500">
                            {guest.phone ?? guest.email ?? guest.category ?? '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2">{guest.groupName ?? '—'}</td>
                        <td className="px-3 py-2">
                          {guest.partySizeAllowed}
                          {guest.partySize !== null ? ` (reply ${guest.partySize})` : ''}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              guest.attendance === 'attending'
                                ? 'bg-emerald-50 text-emerald-700'
                                : guest.attendance === 'declined'
                                  ? 'bg-rose-50 text-rose-700'
                                  : guest.attendance === 'maybe'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {guest.attendance ?? 'pending'}
                          </span>
                        </td>
                        <td
                          className="max-w-[220px] truncate px-3 py-2"
                          title={guest.guestMessage ?? undefined}
                        >
                          {guest.guestMessage ?? '—'}
                        </td>
                        <td className="px-3 py-2">
                          {guest.checkedInAt
                            ? guest.checkedInAt.slice(0, 16).replace('T', ' ')
                            : '—'}
                        </td>
                        <td className="space-x-2 px-3 py-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleInvite(guest.id, guest.fullName)}
                            className="rounded-lg bg-purple-900 px-2.5 py-1 font-semibold text-white hover:bg-purple-800 disabled:opacity-60"
                          >
                            {guest.invitationCode ? 'QR code' : 'Invite'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemove(guest)}
                            className="rounded-lg border border-stone-200 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-stone-900">
              Messages from guests ({messages?.length ?? 0})
            </h2>
            {messages === null ? (
              <p className="mt-2 text-xs text-stone-500">Loading the messages…</p>
            ) : messages.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">
                No messages yet; guests write them on the invitation site.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {messages.map((message) => (
                  <li
                    key={message.id}
                    className="rounded-xl border border-stone-100 bg-stone-50/70 p-3 text-xs"
                  >
                    <strong className="text-stone-800">{message.guestName}</strong>
                    <span className="ml-2 text-stone-400">
                      {message.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                    <p className="mt-1 text-stone-700">{message.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {qrShown ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
            <h3 className="text-sm font-bold text-stone-900">QR code for {qrShown.guestName}</h3>
            <p className="mt-1 text-xs text-stone-500">
              Show it to the guest, or print it; a scan opens the door page for them.
            </p>
            <div
              className="mx-auto mt-3 max-w-[280px]"
              // The API drew this markup itself from the invitation code, so it is trusted.
              dangerouslySetInnerHTML={{ __html: qrShown.qr.svg }}
            />
            <p className="mt-2 break-all rounded-lg bg-stone-50 p-2 text-[10px] text-stone-500">
              {qrShown.qr.checkInUrl}
            </p>
            <button
              type="button"
              onClick={() => setQrShown(null)}
              className="mt-3 w-full rounded-lg bg-purple-900 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-800"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function triggerDownload(fileName: string, contentType: string, body: string): void {
  const blob = new Blob([body], { type: contentType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
