import { CalendarDays, Download } from 'lucide-react';
import type { CeremonyInvitation } from '@wedora/shared';
import { SiteCorners, SiteOrnament } from '../Ornaments';
import { SiteSection } from '../SiteSection';
import { useCountdown } from '../site-hooks';
import { buttonClass, ceremonyDateParts, cx, siteOf } from '../site-helpers';
import {
  calendarEvents,
  googleCalendarUrl,
  outlookCalendarUrl,
} from '../../../../lib/calendar-links';
import { formatEthiopianDate } from '../../../../lib/ethiopian-calendar';
import type { Dictionary } from '../../../../i18n/locale';

interface WhenSectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
  /**
   * Saves every moment of the invitation as a calendar file any calendar app can open. Left
   * out in the studio, where the button is disabled.
   */
  onAddToCalendar?: () => void;
}

/** The time left until a moment, in four tiles that change every second. */
export function Countdown({ targetIso, t }: { targetIso: string; t: Dictionary }) {
  const { passed, days, hours, minutes, seconds } = useCountdown(targetIso);

  if (passed) {
    return <p className="site-countdown site-countdown--passed">{t.invitation.married}</p>;
  }

  const tiles: [number, string][] = [
    [days, t.invitation.days],
    [hours, t.invitation.hours],
    [minutes, t.invitation.minutes],
    [seconds, t.invitation.seconds],
  ];
  return (
    <div className="site-countdown">
      <p className="site-countdown__title">{t.invitation.countdown}</p>
      {/* The tiles change every second, so they are kept from screen readers, which would keep
          announcing them; a plain sentence with the days and hours stands in for them. */}
      <div className="site-countdown__tiles" aria-hidden="true">
        {tiles.map(([value, label]) => (
          <div key={label} className="site-countdown__tile">
            <span className="site-countdown__value">{String(value).padStart(2, '0')}</span>
            <span className="site-countdown__label">{label}</span>
          </div>
        ))}
      </div>
      <span className="site-sr-only">
        {days} {t.invitation.days}, {hours} {t.invitation.hours}
      </span>
    </div>
  );
}

/**
 * Ways to keep the day: the two calendar services guests use most, and a file that opens in
 * every calendar app and holds every moment of the celebration.
 */
export function CalendarLinks({ invitation, t, onAddToCalendar }: WhenSectionProps) {
  // A service's link can only hold one moment: the first, which is the ceremony's own day.
  const [first] = calendarEvents(invitation);

  return (
    <div className="site-calendar-links">
      <a
        className={buttonClass('outline')}
        href={googleCalendarUrl(first)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <CalendarDays size={16} aria-hidden="true" />
        {t.invitation.googleCalendar}
      </a>
      <a
        className={buttonClass('outline')}
        href={outlookCalendarUrl(first)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <CalendarDays size={16} aria-hidden="true" />
        {t.invitation.outlookCalendar}
      </a>
      <button
        type="button"
        className={buttonClass('outline')}
        onClick={onAddToCalendar}
        disabled={!onAddToCalendar}
      >
        <Download size={16} aria-hidden="true" />
        {t.invitation.calendarFile}
      </button>
    </div>
  );
}

/**
 * The day itself, in the calendars the couple asked for, with the time and the place. Under it
 * the time left until then, and ways to keep the day.
 */
export function WhenSection({ invitation, t, onAddToCalendar }: WhenSectionProps) {
  const { ceremony, language, timeZone } = invitation;
  const site = siteOf(invitation);
  const parts = ceremonyDateParts(ceremony.startsAt, timeZone, language);
  const { calendar } = site;

  return (
    <SiteSection id="when" tone="band" title={t.invitation.saveTheDate}>
      <div className={cx('site-date-card', `site-date-card--${calendar}`)}>
        <SiteCorners />
        <div className="site-date-card__grid">
          {calendar !== 'ethiopian' && (
            <div className="site-date-card__date">
              <p className="site-date-card__calendar">{t.invitation.gregorian}</p>
              <p className="site-date-card__day">{parts.day}</p>
              <p className="site-date-card__month">{parts.month}</p>
              <p className="site-date-card__year">{parts.year}</p>
            </div>
          )}
          {calendar === 'both' && (
            <div className="site-date-card__middle">
              <SiteOrnament className="site-ornament--upright" />
            </div>
          )}
          {calendar !== 'gregorian' && (
            <div className="site-date-card__date">
              <p className="site-date-card__calendar">{t.invitation.ethiopian}</p>
              <p className="site-date-card__ethiopian">
                {formatEthiopianDate(ceremony.startsAt, language, timeZone)}
              </p>
            </div>
          )}
        </div>

        <dl className="site-date-card__meta">
          <div>
            <dt>{t.invitation.ceremony}</dt>
            <dd>
              <time dateTime={ceremony.startsAt}>{parts.time}</time>
            </dd>
          </div>
          {ceremony.venueName && (
            <div>
              <dt>{t.invitation.venue}</dt>
              <dd>
                {ceremony.venueName}
                {ceremony.venueAddress && <span>{ceremony.venueAddress}</span>}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {site.features.countdown && <Countdown targetIso={ceremony.startsAt} t={t} />}

      <CalendarLinks invitation={invitation} t={t} onAddToCalendar={onAddToCalendar} />
    </SiteSection>
  );
}
