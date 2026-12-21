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

/**
 * Renders the ceremony invitation card in the couple's language and chosen color palette.
 * Shared between the public invitation page, dashboard gallery, and live editor preview.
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

  return (
    <article className="invitation" lang={language} style={cardStyle}>
      <p className="invitation__brand">{t.brand}</p>
      {photoUrl && <InvitationPhoto key={photoUrl} src={photoUrl} alt={title} />}
      <CoupleHeading className="invitation__couple">
        <span>{groomName}</span>{' '}
        <span className="invitation__ampersand" aria-hidden="true">
          &amp;
        </span>{' '}
        <span>{brideName}</span>
      </CoupleHeading>
      <p className="invitation__line">{t.invitation.inviteLine}</p>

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
    </article>
  );
}

/** The couple's photo. One that cannot be loaded is left out, rather than shown broken. */
function InvitationPhoto({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return null;
  }
  return <img className="invitation__photo" src={src} alt={alt} onError={() => setFailed(true)} />;
}
