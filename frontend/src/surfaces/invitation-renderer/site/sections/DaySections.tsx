import {
  Church,
  ExternalLink,
  MapPin,
  Navigation,
  PartyPopper,
  Shirt,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import {
  googleMapsEmbedUrl,
  resolveVenueMapsLink,
  type CeremonyEvent,
  type CeremonyInvitation,
} from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { useSitePreview } from '../site-context';
import {
  buttonClass,
  eventTypeName,
  formatLongDate,
  formatShortTime,
  siteOf,
} from '../site-helpers';
import { directionsUrl } from '../../../../lib/calendar-links';
import type { Dictionary } from '../../../../i18n/locale';

interface SectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

const EVENT_ICONS: Record<CeremonyEvent['type'], LucideIcon> = {
  ceremony: Church,
  melse: UtensilsCrossed,
  reception: Sparkles,
  party: PartyPopper,
  other: Sparkles,
};

/** The day of an instant in a time zone, written as YYYY-MM-DD, to tell days apart by. */
function dayKey(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function ScheduleRow({
  event,
  timeZone,
  language,
  t,
}: {
  event: CeremonyEvent;
  timeZone: string;
  language: string;
  t: Dictionary;
}) {
  const Icon = EVENT_ICONS[event.type] ?? Sparkles;
  const venue = [event.venueName, event.venueAddress].filter(Boolean).join(', ');

  return (
    <li className="site-schedule__row">
      <p className="site-schedule__time">
        <time dateTime={event.startsAt}>{formatShortTime(event.startsAt, timeZone, language)}</time>
        {event.endsAt && (
          <span className="site-schedule__end">
            {' – '}
            <time dateTime={event.endsAt}>{formatShortTime(event.endsAt, timeZone, language)}</time>
          </span>
        )}
      </p>
      <span className="site-schedule__icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="site-schedule__body">
        <h3 className="site-schedule__name">{event.name}</h3>
        <p className="site-schedule__type">{eventTypeName(event.type, t)}</p>
        {venue && (
          <p className="site-schedule__venue">
            <MapPin size={15} aria-hidden="true" />
            {venue}
          </p>
        )}
        {event.note && <p className="site-schedule__note">{event.note}</p>}
        {(event.dressCode || event.mapsUrl) && (
          <div className="site-schedule__tags">
            {event.dressCode && (
              <span className="site-chip">
                <Shirt size={14} aria-hidden="true" />
                {event.dressCode}
              </span>
            )}
            {event.mapsUrl && (
              <a
                className="site-chip site-chip--link"
                href={event.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.invitation.openMap}
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/** Every part of the celebration in the order it happens, with where and how to come to it. */
export function ScheduleSection({ invitation, t }: SectionProps) {
  const { events, timeZone, language } = invitation;

  const days: { key: string; label: string; events: CeremonyEvent[] }[] = [];
  for (const event of events) {
    const key = dayKey(event.startsAt, timeZone);
    const day = days[days.length - 1];
    if (day && day.key === key) {
      day.events.push(event);
    } else {
      days.push({
        key,
        label: formatLongDate(event.startsAt, timeZone, language),
        events: [event],
      });
    }
  }
  // The date is written above a day only when there is more than one, so a single day reads cleanly.
  const severalDays = days.length > 1;

  return (
    <SiteSection
      id="schedule"
      tone="accent"
      title={t.invitation.sections.schedule}
      intro={t.invitation.scheduleIntro}
      wide
    >
      <ol className="site-schedule">
        {days.map((day) => (
          <li key={day.key} className="site-schedule__day">
            {severalDays && <p className="site-schedule__date">{day.label}</p>}
            <ul className="site-schedule__events">
              {day.events.map((event) => (
                <ScheduleRow
                  key={event.id}
                  event={event}
                  timeZone={timeZone}
                  language={language}
                  t={t}
                />
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </SiteSection>
  );
}

/** Where the ceremony is, on a map, with the way there and anything that makes it easier. */
export function VenueSection({ invitation, t }: SectionProps) {
  const { ceremony } = invitation;
  const { features, travel } = siteOf(invitation);
  const preview = useSitePreview();
  const where = [ceremony.venueName, ceremony.venueAddress].filter(Boolean).join(', ');
  // A venue without a saved link still gets one: a search for the place the couple named.
  const mapsLink = resolveVenueMapsLink({
    mapsUrl: ceremony.mapsUrl,
    venueName: ceremony.venueName,
    venueAddress: ceremony.venueAddress,
  });
  const embedUrl = googleMapsEmbedUrl({
    mapsUrl: mapsLink,
    latitude: ceremony.latitude,
    longitude: ceremony.longitude,
    venueName: ceremony.venueName,
    venueAddress: ceremony.venueAddress,
  });
  const directions = directionsUrl(invitation);

  return (
    <SiteSection id="venue" tone="surface" title={t.invitation.venueTitle} wide>
      <div className="site-venue">
        {features.map && embedUrl && (
          <div className="site-venue__map">
            {preview ? (
              // The studio redraws as the couple types; a map would flicker with every change.
              <p className="site-venue__map-placeholder">
                <MapPin size={26} aria-hidden="true" />
                {where}
              </p>
            ) : (
              <iframe
                title={t.invitation.venueMap}
                src={embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            )}
          </div>
        )}

        <div className="site-venue__info">
          {ceremony.venueName && <h3 className="site-venue__name">{ceremony.venueName}</h3>}
          {ceremony.venueAddress && <p className="site-venue__address">{ceremony.venueAddress}</p>}

          {(mapsLink || directions) && (
            <div className="site-venue__actions">
              {mapsLink && (
                <a
                  className={buttonClass('solid')}
                  href={mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.invitation.openInMaps}
                </a>
              )}
              {directions && (
                <a
                  className={buttonClass('outline')}
                  href={directions}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Navigation size={16} aria-hidden="true" />
                  {t.invitation.directions}
                </a>
              )}
            </div>
          )}

          {(travel.directions || travel.parking) && (
            <dl className="site-venue__notes">
              {travel.directions && (
                <div>
                  <dt>{t.invitation.directionsNote}</dt>
                  <dd>{travel.directions}</dd>
                </div>
              )}
              {travel.parking && (
                <div>
                  <dt>{t.invitation.parking}</dt>
                  <dd>{travel.parking}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>
    </SiteSection>
  );
}
