import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CheckInVerification } from '@wedora/shared';
import { ApiError } from '../../lib/api/client';
import { markGuestArrived, verifyCheckIn } from '../../lib/api/guests';

/**
 * The door page: the people facilitating the programme scan a guest's QR code (or type the
 * code), see at once whether the person is invited, and mark them arrived.
 */
export function ScanPage() {
  const { code: routeCode } = useParams();
  const navigate = useNavigate();

  const [typedCode, setTypedCode] = useState('');
  const [verification, setVerification] = useState<CheckInVerification | null>(null);
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (code: string) => {
    setLoading(true);
    setError(null);
    setVerification(null);
    try {
      setVerification(await verifyCheckIn(code));
    } catch (err) {
      setError(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The invitation could not be checked. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeCode) {
      void load(routeCode);
    }
  }, [routeCode, load]);

  async function handleMarkArrived() {
    if (!routeCode) return;
    setMarking(true);
    setError(null);
    try {
      await markGuestArrived(routeCode);
      await load(routeCode);
    } catch (err) {
      setError(
        err instanceof ApiError && err.errorMessage()
          ? err.errorMessage()!
          : 'The arrival could not be recorded. Please try again.',
      );
    } finally {
      setMarking(false);
    }
  }

  function handleTypedSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = typedCode.trim().toLowerCase();
    if (!trimmed) return;
    navigate(`/scan/${encodeURIComponent(trimmed)}`);
    setTypedCode('');
  }

  const guest = verification?.guest ?? null;
  const wedding = verification?.wedding ?? null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 bg-[#faf7f2] p-4 text-stone-900 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold tracking-wide text-purple-950">
            Guest check-in
          </h1>
          <p className="text-xs text-stone-500">
            Scan the guest&apos;s QR code, or type the code under it, to see whether they are
            invited.
          </p>
        </div>
        <Link to="/" className="text-xs font-semibold text-purple-800 hover:text-purple-950">
          ← WEDORA home
        </Link>
      </header>

      <form
        onSubmit={handleTypedSubmit}
        className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row"
      >
        <input
          type="text"
          value={typedCode}
          onChange={(event) => setTypedCode(event.target.value)}
          placeholder="Invitation code, for example 4f9c…"
          aria-label="Invitation code"
          className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-purple-900 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-800"
        >
          Check code
        </button>
      </form>

      {routeCode ? (
        <p className="break-all rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600">
          Code: {routeCode}
        </p>
      ) : null}

      {loading ? (
        <p className="rounded-2xl border border-stone-200 bg-white p-4 text-sm text-stone-500">
          Checking the invitation…
        </p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}

      {verification ? (
        verification.recognized ? (
          <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3 text-emerald-900">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-lg font-bold text-white">
                ✓
              </span>
              <div>
                <p className="text-sm font-bold">Invited guest</p>
                <p className="text-xs text-emerald-800">
                  This code belongs to an active invitation.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Guest
                </p>
                <p className="text-base font-semibold text-stone-900">{guest?.fullName}</p>
                <p className="text-xs text-stone-600">{guest?.category ?? 'No category'}</p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Wedding
                </p>
                <p className="text-base font-semibold text-stone-900">{wedding?.title}</p>
                <p className="text-xs text-stone-600">
                  {[wedding?.groomName, wedding?.brideName].filter(Boolean).join(' & ') ||
                    'Couple names not set'}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Seats reserved
                </p>
                <p className="text-base font-semibold text-stone-900">
                  {guest?.partySizeAllowed ?? 1}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Their reply
                </p>
                <p className="text-base font-semibold text-stone-900">
                  {guest?.attendance
                    ? guest.attendance.replace(/^\w/, (c) => c.toUpperCase())
                    : 'Not answered yet'}
                </p>
                {guest?.respondedAt ? (
                  <p className="text-xs text-stone-600">
                    Answered {guest.respondedAt.slice(0, 16).replace('T', ' ')}
                  </p>
                ) : null}
              </div>
            </div>

            {guest?.guestMessage ? (
              <div className="rounded-xl border border-purple-100 bg-purple-50/60 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
                  Message from the guest
                </p>
                <p className="mt-1 text-sm text-stone-800">{guest.guestMessage}</p>
              </div>
            ) : null}

            {verification.contact ? (
              <p className="text-xs text-stone-600">
                Contact: {verification.contact.phone ?? verification.contact.email ?? '—'}
              </p>
            ) : null}

            {verification.checkedInAt ? (
              <div
                role="status"
                className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900"
              >
                Already marked arrived at {verification.checkedInAt.slice(0, 16).replace('T', ' ')}.
              </div>
            ) : (
              <button
                type="button"
                disabled={marking}
                onClick={() => void handleMarkArrived()}
                className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                {marking ? 'Recording…' : 'Mark arrived'}
              </button>
            )}
          </section>
        ) : (
          <section className="space-y-3 rounded-2xl border border-rose-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3 rounded-xl bg-rose-50 p-3 text-rose-900">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 text-lg font-bold text-white">
                ✕
              </span>
              <div>
                <p className="text-sm font-bold">Not recognized</p>
                <p className="text-xs text-rose-800">
                  No active invitation carries this code. The guest may have been removed from the
                  list, or the code was mistyped.
                </p>
              </div>
            </div>
          </section>
        )
      ) : null}
    </main>
  );
}
