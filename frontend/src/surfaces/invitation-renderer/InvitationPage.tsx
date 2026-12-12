import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { CeremonyInvitation } from '@wedora/shared';
import { dictionaryFor, useLocale } from '../../i18n/locale';
import { ApiError } from '../../lib/api/client';
import { getInvitation } from '../../lib/api/ceremony-invitations';
import { formatCeremonyDate, formatCeremonyTime } from '../../lib/date-time';
import './InvitationPage.css';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; invitation: CeremonyInvitation }
  | { status: 'not-found' }
  | { status: 'failed' };

const LOADING: LoadState = { status: 'loading' };

/** The public ceremony invitation a guest opens from the link the couple shared. */
export function InvitationPage() {
  const { organizationSlug = '', weddingSlug = '' } = useParams();
  const { t: appText } = useLocale();
  // Each result remembers the link and the attempt it belongs to, so a new one shows "loading" at once.
  const [result, setResult] = useState<{ link: string; attempt: number; state: LoadState } | null>(
    null,
  );
  // "Try again" bumps this to repeat the request.
  const [attempt, setAttempt] = useState(0);

  const link = `${organizationSlug}/${weddingSlug}`;
  const state: LoadState =
    result?.link === link && result.attempt === attempt ? result.state : LOADING;

  useEffect(() => {
    let cancelled = false;
    getInvitation(organizationSlug, weddingSlug).then(
      (invitation) => {
        if (!cancelled) {
          setResult({ link, attempt, state: { status: 'loaded', invitation } });
        }
      },
      (error: unknown) => {
        if (cancelled) {
          return;
        }
        const failed = error instanceof ApiError && error.status === 404 ? 'not-found' : 'failed';
        setResult({ link, attempt, state: { status: failed } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [link, organizationSlug, weddingSlug, attempt]);

  useEffect(() => {
    if (state.status === 'loaded') {
      document.title = `${state.invitation.title} · ${dictionaryFor(state.invitation.language).brand}`;
    }
  }, [state]);

  function retry() {
    setAttempt((current) => current + 1);
  }

  if (state.status !== 'loaded') {
    return (
      <main className="invitation-page">
        <div className="invitation-state" role={state.status === 'loading' ? 'status' : undefined}>
          {state.status === 'loading' && <p>{appText.invitation.loading}</p>}
          {state.status === 'not-found' && (
            <>
              <h1 className="invitation-state__title">{appText.invitation.notFound}</h1>
              <Link to="/create" className="button">
                {appText.home.createInvitation}
              </Link>
            </>
          )}
          {state.status === 'failed' && (
            <>
              <h1 className="invitation-state__title">{appText.invitation.loadFailed}</h1>
              <button type="button" className="button" onClick={retry}>
                {appText.invitation.tryAgain}
              </button>
            </>
          )}
        </div>
      </main>
    );
  }

  const { invitation } = state;
  const t = dictionaryFor(invitation.language);
  const { ceremony } = invitation;

  return (
    <main className="invitation-page">
      <article className="invitation" lang={invitation.language}>
        <p className="invitation__brand">{t.brand}</p>
        <h1 className="invitation__couple">
          <span>{invitation.groomName}</span>{' '}
          <span className="invitation__ampersand" aria-hidden="true">
            &amp;
          </span>{' '}
          <span>{invitation.brideName}</span>
        </h1>
        <p className="invitation__line">{t.invitation.inviteLine}</p>

        <dl className="invitation__details">
          <div className="invitation__detail">
            <dt>{t.invitation.ceremony}</dt>
            <dd>
              <span>
                {formatCeremonyDate(ceremony.startsAt, invitation.timeZone, invitation.language)}
              </span>
              <span>
                {formatCeremonyTime(ceremony.startsAt, invitation.timeZone, invitation.language)}
              </span>
            </dd>
          </div>
          <div className="invitation__detail">
            <dt>{t.invitation.venue}</dt>
            <dd>
              <span>{ceremony.venueName}</span>
              {ceremony.venueAddress && <span>{ceremony.venueAddress}</span>}
            </dd>
          </div>
        </dl>

        {invitation.message && <p className="invitation__message">{invitation.message}</p>}
      </article>
    </main>
  );
}
