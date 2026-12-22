import { useState, type CSSProperties } from 'react';
import {
  googleMapsEmbedUrl,
  isGoogleMapsUrl,
  resolveInvitationPalette,
  resolveVenueMapsLink,
  type InvitationCardColors,
  type SupportedLocale,
} from '@wedora/shared';
import { dictionaryFor } from '../i18n/locale';
import { formatCeremonyDate, formatCeremonyTime } from '../lib/date-time';
import './InvitationCard.css';

export interface InvitationCardProps {
  title: string;
  groomName: string;
  brideName: string;
  photoUrl: string | null;
  message: string | null;
  language: SupportedLocale;
  timeZone: string;
  startsAt: string;
  venueName: string;
  venueAddress: string | null;
  mapsUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  autoMap?: boolean;
  mapVenueQuery?: string | null;
  showMapEmbed?: boolean;
  colors?: InvitationCardColors | null;
  headingLevel?: 1 | 2;
}

/** The couple's photo, dropped when it cannot be loaded rather than shown broken. */
function InvitationPhoto({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return null;
  }
  return <img className="invitation__photo" src={src} alt={alt} onError={() => setFailed(true)} />;
}

/**
 * The invitation as a postcard: one card with two sides. The front carries the couple's photo,
 * their names and the invitation line, held by two strips of tape and franked with a stamp; the
 * back carries the ceremony's writing side — when and where, the couple's message, the venue's
 * map — beside the addressing side a postcard is divided by. A small button turns the card
 * over, the way a guest turns a card in their hands.
 */
export function InvitationCard({
  title,
  groomName,
  brideName,
  photoUrl,
  message,
  language,
  timeZone,
  startsAt,
  venueName,
  venueAddress,
  mapsUrl,
  latitude,
  longitude,
  autoMap = true,
  mapVenueQuery,
  showMapEmbed = false,
  colors,
  headingLevel = 1,
}: InvitationCardProps) {
  const t = dictionaryFor(language);
  const palette = resolveInvitationPalette(colors);
  const cardStyle = {
    '--color-card': palette.cardColor,
    '--color-accent': palette.accentColor,
    '--color-ink': palette.textColor,
    '--color-muted': palette.mutedColor,
  } as CSSProperties;

  const [flipped, setFlipped] = useState(false);
  const CoupleHeading = headingLevel === 2 ? 'h2' : 'h1';
  const effectiveVenue = mapVenueQuery !== undefined ? mapVenueQuery : venueName;
  const safeMapsUrl = autoMap
    ? resolveVenueMapsLink({ mapsUrl, venueName: effectiveVenue, venueAddress })
    : mapsUrl && isGoogleMapsUrl(mapsUrl)
      ? mapsUrl
      : null;

  const embedUrl = showMapEmbed
    ? googleMapsEmbedUrl({
        mapsUrl: safeMapsUrl,
        latitude,
        longitude,
        venueName: effectiveVenue,
        venueAddress,
      })
    : null;

  const flipLabel = t.invitation.postcardFlip;
  const flipButton = (position: string) => (
    <button
      type="button"
      className={`invitation__flip invitation__flip--${position}`}
      aria-pressed={flipped ? 'true' : 'false'}
      onClick={() => setFlipped((current) => !current)}
    >
      {flipLabel}
    </button>
  );

  return (
    <article
      className={flipped ? 'invitation invitation--flipped' : 'invitation'}
      lang={language}
      style={cardStyle}
    >
      <div className="invitation__inner">
        {/* The picture side of the postcard. */}
        <div className="invitation__face invitation__face--front">
          <span className="invitation__tape invitation__tape--left" aria-hidden="true" />
          <span className="invitation__tape invitation__tape--right" aria-hidden="true" />
          <p className="invitation__brand">{t.brand}</p>
          {photoUrl && <InvitationPhoto src={photoUrl} alt={title} />}
          <CoupleHeading className="invitation__couple">
            <span>{groomName}</span>{' '}
            <span className="invitation__ampersand" aria-hidden="true">
              &amp;
            </span>{' '}
            <span>{brideName}</span>
          </CoupleHeading>
          <p className="invitation__line">{t.invitation.inviteLine}</p>
          {flipButton('front')}
        </div>

        {/* The writing side of the postcard: the details on the left, the addressing on the right. */}
        <div className="invitation__face invitation__face--back">
          <span className="invitation__postmark" aria-hidden="true">
            {t.brand}
          </span>
          <div className="invitation__writing">
            <dl className="invitation__details">
              <div className="invitation__detail">
                <dt>{t.invitation.ceremony}</dt>
                <dd>
                  <span>{formatCeremonyDate(startsAt, timeZone, language)}</span>
                  <span>{formatCeremonyTime(startsAt, timeZone, language)}</span>
                </dd>
              </div>
              <div className="invitation__detail">
                <dt>{t.invitation.venue}</dt>
                <dd>
                  <span>{venueName}</span>
                  {venueAddress && <span>{venueAddress}</span>}
                  {safeMapsUrl && (
                    <a
                      className="invitation__map-link"
                      href={safeMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t.invitation.openInMaps}
                    </a>
                  )}
                </dd>
              </div>
            </dl>

            {embedUrl && (
              <div className="invitation__map-frame">
                <iframe
                  className="invitation__map"
                  title={t.invitation.venueMap}
                  src={embedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}

            {message && <p className="invitation__message">{message}</p>}
          </div>

          {/* The addressing side: ruled lines to write on, the stamp, and the day it is franked for. */}
          <div className="invitation__addressing" aria-hidden="true">
            <span className="invitation__stamp">
              <span className="invitation__stamp-heart">♥</span>
              <span className="invitation__stamp-date">
                {formatCeremonyDate(startsAt, timeZone, language)}
              </span>
            </span>
            <i />
            <i />
            <i />
            <i />
          </div>
          {flipButton('back')}
        </div>
      </div>
    </article>
  );
}
