import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { type CeremonyInvitation, type SupportedLocale } from '@wedora/shared';
import { SiteHeader } from '../../components/SiteHeader';
import { Field } from '../../components/ui/Field';
import { useLocale } from '../../i18n/locale';
import {
  createInvitation,
  invitationPath,
  listInvitations,
} from '../../lib/api/ceremony-invitations';
import { formatCeremonyDate, formatCeremonyTime } from '../../lib/date-time';
import { emptyForm, errorsFromApi, type FormValues, validate } from './create-invitation-form';
import './CreateInvitationPage.css';

type ListState =
  | { status: 'loading' }
  | { status: 'loaded'; invitations: CeremonyInvitation[] }
  | { status: 'failed' };

export function CreateInvitationPage() {
  const { locale, t } = useLocale();
  const [form, setForm] = useState<FormValues>(() => emptyForm(locale));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const [created, setCreated] = useState<CeremonyInvitation | null>(null);
  const [copied, setCopied] = useState(false);
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    listInvitations().then(
      (invitations) => {
        if (!cancelled) {
          setList({ status: 'loaded', invitations });
        }
      },
      () => {
        if (!cancelled) {
          setList({ status: 'failed' });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Move the reader's attention to the link as soon as an invitation exists.
  useEffect(() => {
    if (created) {
      resultHeading.current?.focus();
    }
  }, [created]);

  function update<K extends keyof FormValues>(name: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      if (!current[name]) {
        return current;
      }
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validate(form, t);
    if (!validation.ok) {
      setFieldErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    setSubmitFailed(false);
    try {
      const invitation = await createInvitation(validation.values);
      setCreated(invitation);
      setCopied(false);
      setFieldErrors({});
      setForm(emptyForm(form.language));
      setList((current) =>
        current.status === 'loaded'
          ? { status: 'loaded', invitations: [invitation, ...current.invitations] }
          : current,
      );
    } catch (error) {
      setFieldErrors(errorsFromApi(error, t));
      setSubmitFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function copyLink() {
    if (!created) {
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${invitationPath(created)}`);
      setCopied(true);
    } catch {
      // Clipboard access can be refused. The link stays on screen so it can be copied by hand.
    }
  }

  return (
    <div className="page">
      <SiteHeader />
      <main className="create">
        <form className="card" noValidate onSubmit={handleSubmit}>
          <h1 className="create__title">{t.create.title}</h1>
          <p className="create__subtitle">{t.create.subtitle}</p>

          <Field id="language" label={t.create.language}>
            <select
              id="language"
              name="language"
              value={form.language}
              onChange={(event) => update('language', event.target.value as SupportedLocale)}
            >
              <option value="en">{t.create.languageEnglish}</option>
              <option value="am" lang="am">
                {t.create.languageAmharic}
              </option>
            </select>
          </Field>
          <Field id="groomName" label={t.create.groomName} error={fieldErrors.groomName}>
            <input
              id="groomName"
              name="groomName"
              value={form.groomName}
              maxLength={150}
              autoComplete="off"
              onChange={(event) => update('groomName', event.target.value)}
            />
          </Field>
          <Field id="brideName" label={t.create.brideName} error={fieldErrors.brideName}>
            <input
              id="brideName"
              name="brideName"
              value={form.brideName}
              maxLength={150}
              autoComplete="off"
              onChange={(event) => update('brideName', event.target.value)}
            />
          </Field>
          <div className="create__row">
            <Field id="ceremonyDate" label={t.create.ceremonyDate} error={fieldErrors.ceremonyDate}>
              <input
                id="ceremonyDate"
                name="ceremonyDate"
                type="date"
                value={form.ceremonyDate}
                onChange={(event) => update('ceremonyDate', event.target.value)}
              />
            </Field>
            <Field id="ceremonyTime" label={t.create.ceremonyTime} error={fieldErrors.ceremonyTime}>
              <input
                id="ceremonyTime"
                name="ceremonyTime"
                type="time"
                value={form.ceremonyTime}
                onChange={(event) => update('ceremonyTime', event.target.value)}
              />
            </Field>
          </div>
          <Field id="venueName" label={t.create.venueName} error={fieldErrors.venueName}>
            <input
              id="venueName"
              name="venueName"
              value={form.venueName}
              maxLength={200}
              onChange={(event) => update('venueName', event.target.value)}
            />
          </Field>
          <Field id="venueAddress" label={t.create.venueAddress} error={fieldErrors.venueAddress}>
            <input
              id="venueAddress"
              name="venueAddress"
              value={form.venueAddress}
              maxLength={500}
              onChange={(event) => update('venueAddress', event.target.value)}
            />
          </Field>
          <Field id="message" label={t.create.message} error={fieldErrors.message}>
            <textarea
              id="message"
              name="message"
              rows={4}
              value={form.message}
              maxLength={1000}
              onChange={(event) => update('message', event.target.value)}
            />
          </Field>

          {submitFailed && (
            <p className="create__failure" role="alert">
              {t.create.createFailed}
            </p>
          )}
          <button type="submit" className="button" disabled={submitting}>
            {t.create.submit}
          </button>
        </form>

        {created && (
          <section className="card card--success">
            <h2 ref={resultHeading} className="create__result-title" tabIndex={-1}>
              {t.create.created}
            </h2>
            <p className="create__result-help">{t.create.createdHelp}</p>
            <div className="create__link">
              <input
                className="create__link-text"
                readOnly
                aria-label={t.create.copyLink}
                value={`${window.location.origin}${invitationPath(created)}`}
                onFocus={(event) => event.currentTarget.select()}
              />
              <button type="button" className="button" onClick={copyLink}>
                {copied ? t.create.copied : t.create.copyLink}
              </button>
            </div>
            <Link className="link-button" to={invitationPath(created)}>
              {t.create.openInvitation}
            </Link>
          </section>
        )}

        <section className="create__list" aria-labelledby="create-invitations-title">
          <h2 id="create-invitations-title" className="create__list-title">
            {t.create.yourInvitations}
          </h2>
          {list.status === 'failed' && (
            <p className="create__list-note" role="alert">
              {t.create.listFailed}
            </p>
          )}
          {list.status === 'loaded' && list.invitations.length === 0 && (
            <p className="create__list-note">{t.create.yourInvitationsEmpty}</p>
          )}
          {list.status === 'loaded' && list.invitations.length > 0 && (
            <ul className="create__items">
              {list.invitations.map((invitation) => (
                <li key={invitation.id} className="create__item">
                  <Link to={invitationPath(invitation)}>{invitation.title}</Link>
                  <span className="create__item-when">
                    {formatCeremonyDate(invitation.ceremony.startsAt, invitation.timeZone, locale)}
                    {' · '}
                    {formatCeremonyTime(invitation.ceremony.startsAt, invitation.timeZone, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
