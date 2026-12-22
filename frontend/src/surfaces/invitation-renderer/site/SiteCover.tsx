import { Fragment } from 'react';
import { MailOpen } from 'lucide-react';
import { SiteOrnament } from './Ornaments';
import { formatNumericDate, siteOf } from './site-helpers';
import type { Dictionary } from '../../../i18n/locale';
import type { CeremonyInvitation } from '@wedora/shared';

interface SiteCoverProps {
  invitation: CeremonyInvitation;
  /** Says whether the opening screen's photo is shown behind the cover. */
  photoUrl: string | null;
  t: Dictionary;
  onOpen: () => void;
}

/**
 * The front of the invitation. A guest sees it first and opens it with a tap, the way an envelope
 * is opened; the site then appears underneath.
 */
export function SiteCover({ invitation, photoUrl, t, onOpen }: SiteCoverProps) {
  const site = siteOf(invitation);
  const { cover } = site;
  const { ceremony, timeZone } = invitation;
  // The couple's own portraits, when they set them, so the front of the invitation already
  // shows who is getting married.
  const portraits = (
    [
      { src: site.groom.photoUrl, name: invitation.groomName },
      { src: site.bride.photoUrl, name: invitation.brideName },
    ] as const
  ).filter((portrait): portrait is { src: string; name: string } => Boolean(portrait.src));

  return (
    <div className="site-cover" role="dialog" aria-modal="true" aria-label={t.invitation.openCover}>
      {photoUrl && <img className="site-cover__photo" src={photoUrl} alt="" aria-hidden="true" />}
      <div className="site-cover__veil" aria-hidden="true" />
      {/* Petals settling over the front of the invitation while the guest reads it. */}
      <span className="site-cover__ornaments" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <i key={index} />
        ))}
      </span>
      <div className="site-cover__card">
        {portraits.length > 0 && (
          <div className="site-cover__portraits">
            {portraits.map((portrait, index) => (
              <Fragment key={portrait.src}>
                <span className="site-cover__portrait">
                  <img src={portrait.src} alt={portrait.name} />
                </span>
                {portraits.length === 2 && index === 0 && (
                  <span className="site-cover__portrait-amp" aria-hidden="true">
                    &amp;
                  </span>
                )}
              </Fragment>
            ))}
          </div>
        )}
        <p className="site-cover__to">
          {t.invitation.coverTo}
          {cover.guestName ? ` ${cover.guestName}` : ` ${t.invitation.coverGuests}`}
        </p>
        <p className="site-cover__kicker">{t.invitation.weddingOf}</p>
        <p className="site-cover__names">
          {invitation.groomName} &amp; {invitation.brideName}
        </p>
        <SiteOrnament />
        <p className="site-cover__date">
          <time dateTime={ceremony.startsAt}>{formatNumericDate(ceremony.startsAt, timeZone)}</time>
          {ceremony.venueName && <span>{ceremony.venueName}</span>}
        </p>
        <button
          type="button"
          className="site-btn site-btn--solid site-cover__open"
          onClick={onOpen}
          autoFocus
        >
          <MailOpen size={18} aria-hidden="true" />
          {t.invitation.openCover}
        </button>
        <p className="site-cover__hint">{t.invitation.coverHint}</p>
      </div>
    </div>
  );
}
