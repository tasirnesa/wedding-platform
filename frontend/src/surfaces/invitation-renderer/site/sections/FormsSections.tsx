import { CheckCircle2, Minus, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  MAX_RSVP_GUESTS,
  type CeremonyGuestMessage,
  type CeremonyInvitation,
  type CeremonyRsvpAttendance,
  type CeremonyRsvpInput,
  type CeremonyRsvpReceipt,
  type CreateGuestMessageInput,
} from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { useSitePreview } from '../site-context';
import { buttonClass, cx, formatLongDate, initialsOf, isPastDay, siteOf } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface SectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

type Attendance = CeremonyRsvpAttendance | '';

const ATTENDANCES: CeremonyRsvpAttendance[] = ['attending', 'declined', 'maybe'];

const ATTENDANCE_LABELS = {
  attending: 'rsvpAttending',
  declined: 'rsvpDeclined',
  maybe: 'rsvpMaybe',
} as const satisfies Record<CeremonyRsvpAttendance, keyof Dictionary['invitation']>;

interface RsvpSectionProps extends SectionProps {
  /** Sends the reply. Left out in the studio, where the form is shown but sends nothing. */
  onSend?: (input: CeremonyRsvpInput) => Promise<CeremonyRsvpReceipt>;
}

/** The form a guest answers to say whether they are coming, and with how many. */
export function RsvpSection({ invitation, t, onSend }: RsvpSectionProps) {
  const { rsvp } = siteOf(invitation);
  const preview = useSitePreview();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [attendance, setAttendance] = useState<Attendance>('');
  const [partySize, setPartySize] = useState(1);
  const [eventIds, setEventIds] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);

  // More than one event lets a guest say which parts they will come to.
  const chooseEvents = invitation.events.length > 1;
  const wantsSeats = attendance === 'attending' || attendance === 'maybe';
  const intro = rsvp.note ?? t.invitation.rsvpIntro;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onSend || attendance === '') {
      return;
    }
    setSending(true);
    setFailed(false);
    try {
      await onSend({
        guestName: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        attendance,
        partySize,
        eventIds,
        message: message.trim() || undefined,
      });
      setDone(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  }

  function toggleEvent(id: string, chosen: boolean) {
    setEventIds((current) => (chosen ? [...current, id] : current.filter((event) => event !== id)));
  }

  return (
    <SiteSection
      id="rsvp"
      tone="band"
      title={t.invitation.sections.rsvp}
      intro={
        <>
          {intro}
          {rsvp.deadline && (
            <>
              {' '}
              {t.invitation.rsvpReplyBy}{' '}
              {formatLongDate(`${rsvp.deadline}T12:00:00Z`, 'UTC', invitation.language)}.
            </>
          )}
        </>
      }
    >
      {isPastDay(rsvp.deadline, Date.now(), invitation.timeZone) && !preview ? (
        <p className="site-rsvp__closed">{t.invitation.rsvpClosed}</p>
      ) : done ? (
        <p className="site-rsvp__done" role="status">
          <CheckCircle2 size={22} aria-hidden="true" />
          {t.invitation.rsvpThanks}
        </p>
      ) : (
        <form className="site-form site-rsvp" onSubmit={submit} noValidate>
          <div className="site-field">
            <label htmlFor="rsvp-name">{t.invitation.rsvpName}</label>
            <input
              id="rsvp-name"
              name="guestName"
              autoComplete="name"
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="site-form__row">
            <div className="site-field">
              <label htmlFor="rsvp-email">{t.invitation.rsvpEmail}</label>
              <input
                id="rsvp-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={200}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="site-field">
              <label htmlFor="rsvp-phone">{t.invitation.rsvpPhone}</label>
              <input
                id="rsvp-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>
          </div>

          <fieldset className="site-field site-field--choices">
            <legend>{t.invitation.rsvpAttendance}</legend>
            <div className="site-choices">
              {ATTENDANCES.map((choice) => (
                <label
                  key={choice}
                  className={cx('site-choice', attendance === choice && 'site-choice--checked')}
                >
                  <input
                    type="radio"
                    name="rsvp-attendance"
                    value={choice}
                    checked={attendance === choice}
                    onChange={() => setAttendance(choice)}
                  />
                  <span>{t.invitation[ATTENDANCE_LABELS[choice]]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {wantsSeats && (
            <div className="site-field">
              <label htmlFor="rsvp-party">{t.invitation.rsvpPartySize}</label>
              <div className="site-stepper">
                <button
                  type="button"
                  onClick={() => setPartySize((count) => Math.max(1, count - 1))}
                  disabled={partySize <= 1}
                  aria-label={t.invitation.fewerGuests}
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <output id="rsvp-party" aria-live="polite">
                  {partySize}
                </output>
                <button
                  type="button"
                  onClick={() => setPartySize((count) => Math.min(MAX_RSVP_GUESTS, count + 1))}
                  disabled={partySize >= MAX_RSVP_GUESTS}
                  aria-label={t.invitation.moreGuests}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {chooseEvents && wantsSeats && (
            <fieldset className="site-field site-field--choices">
              <legend>{t.invitation.rsvpEvents}</legend>
              <div className="site-checks">
                {invitation.events.map((event) => (
                  <label key={event.id} className="site-check">
                    <input
                      type="checkbox"
                      checked={eventIds.includes(event.id)}
                      onChange={(change) => toggleEvent(event.id, change.target.checked)}
                    />
                    <span>{event.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="site-field">
            <label htmlFor="rsvp-message">{t.invitation.rsvpMessage}</label>
            <textarea
              id="rsvp-message"
              name="message"
              rows={3}
              maxLength={1000}
              placeholder={t.invitation.rsvpMessagePlaceholder}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>

          {failed && (
            <p className="site-form__error" role="alert">
              {t.invitation.rsvpFailed}
            </p>
          )}

          <button
            type="submit"
            className={buttonClass('solid')}
            disabled={sending || attendance === '' || !onSend}
          >
            {sending ? t.invitation.rsvpSending : t.invitation.rsvpSubmit}
          </button>
        </form>
      )}
    </SiteSection>
  );
}

interface WishesSectionProps {
  t: Dictionary;
  messages: CeremonyGuestMessage[];
  /** Adds the wish to the ceremony book. Left out in the studio. */
  onSend?: (input: CreateGuestMessageInput) => Promise<CeremonyGuestMessage>;
}

/** The ceremony book: the wishes guests have left, and a way to add one's own. */
export function WishesSection({ t, messages, onSend }: WishesSectionProps) {
  const [guestName, setGuestName] = useState('');
  const [guestMessage, setGuestMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onSend || !guestName.trim() || !guestMessage.trim()) {
      return;
    }
    setSending(true);
    setFailed(false);
    setSent(false);
    try {
      const created = await onSend({ guestName: guestName.trim(), message: guestMessage.trim() });
      // The page adds the wish to its list; here the form only clears itself.
      void created;
      setGuestName('');
      setGuestMessage('');
      setSent(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <SiteSection
      id="wishes"
      tone="plain"
      title={t.invitation.guestBoxTitle}
      intro={t.invitation.guestBoxSubtitle}
      wide
    >
      <div className="site-wishes">
        <form className="site-form site-wishes__form" onSubmit={submit} noValidate>
          <div className="site-field">
            <label htmlFor="guest-wish-name">{t.invitation.guestName}</label>
            <input
              id="guest-wish-name"
              type="text"
              required
              maxLength={120}
              value={guestName}
              onChange={(event) => {
                setGuestName(event.target.value);
                // Another message is being written, so the thanks for the last one steps aside.
                setSent(false);
              }}
              placeholder={t.invitation.guestNamePlaceholder}
            />
          </div>
          <div className="site-field">
            <label htmlFor="guest-wish-message">{t.invitation.guestMessage}</label>
            <textarea
              id="guest-wish-message"
              required
              rows={3}
              maxLength={1000}
              value={guestMessage}
              onChange={(event) => {
                setGuestMessage(event.target.value);
                setSent(false);
              }}
              placeholder={t.invitation.guestMessagePlaceholder}
            />
          </div>

          {failed && (
            <p className="site-form__error" role="alert">
              {t.invitation.wishSendFailed}
            </p>
          )}
          {sent && (
            <p className="site-form__success" role="status">
              {t.invitation.wishSentSuccess}
            </p>
          )}

          <button type="submit" className={buttonClass('solid')} disabled={sending || !onSend}>
            {sending ? t.invitation.sendingWish : t.invitation.sendWish}
          </button>
        </form>

        <div className="site-wishes__book" aria-live="polite">
          <h3 className="site-wishes__heading">
            {t.invitation.wishesHeading} ({messages.length})
          </h3>
          {messages.length === 0 ? (
            <p className="site-wishes__empty">{t.invitation.wishesEmpty}</p>
          ) : (
            <ul className="site-wishes__list">
              {messages.map((item) => (
                <li key={item.id} className="site-wish">
                  <span className="site-wish__initials" aria-hidden="true">
                    {initialsOf(item.guestName)}
                  </span>
                  <div>
                    <strong className="site-wish__name">{item.guestName}</strong>
                    <p className="site-wish__text">{item.message}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SiteSection>
  );
}
