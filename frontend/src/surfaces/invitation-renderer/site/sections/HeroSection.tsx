import { Fragment, useState } from 'react';
import { CalendarPlus, ChevronDown } from 'lucide-react';
import type { CeremonyInvitation } from '@wedora/shared';
import { scrollToSection } from '../site-hooks';
import { useSitePreview } from '../site-context';
import { buttonClass, cx, formatLongDate, siteOf } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface HeroSectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
  /** Saves the invitation's moments as a calendar file. Left out in the studio, where it is disabled. */
  onAddToCalendar?: () => void;
}

/**
 * The opening screen: the couple's names over their photo, with the day and the place, and the
 * two things a guest is most likely to want to do.
 */
export function HeroSection({ invitation, t, onAddToCalendar }: HeroSectionProps) {
  const { ceremony, language, timeZone } = invitation;
  const site = siteOf(invitation);
  const preview = useSitePreview();
  // In the studio the page already has a title of its own, so the names come one level down.
  const Names = preview ? 'h2' : 'h1';
  // A photo that cannot be loaded is left out, rather than shown broken.
  const [photoFailed, setPhotoFailed] = useState(false);
  const photoUrl = invitation.photoUrl && !photoFailed ? invitation.photoUrl : null;

  // The portraits the couple set of themselves, so the guest is greeted by their faces as the
  // invitation opens. One that cannot be loaded is left out, the same way as the photo above.
  const [failedPortraits, setFailedPortraits] = useState<string[]>([]);
  const portraits = (
    [
      { src: site.groom.photoUrl, name: invitation.groomName },
      { src: site.bride.photoUrl, name: invitation.brideName },
    ] as const
  ).filter((portrait): portrait is { src: string; name: string } =>
    Boolean(portrait.src && !failedPortraits.includes(portrait.src)),
  );
  const showAmp = portraits.length === 2 && portraits[0]!.src !== portraits[1]!.src;

  return (
    <header
      className={cx('site-hero', photoUrl ? 'site-hero--photo' : 'site-hero--plain')}
      id="top"
    >
      {photoUrl && (
        <img
          className="site-hero__photo"
          src={photoUrl}
          alt={invitation.title}
          onError={() => setPhotoFailed(true)}
        />
      )}
      <div className="site-hero__veil" aria-hidden="true" />
      <div className="site-hero__frame" aria-hidden="true" />
      {/* Six drifting petals, shown only by the botanical design. */}
      <span className="site-hero__petals" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>

      <div className="site-hero__content">
        {portraits.length > 0 && (
          <div className="site-hero__portraits">
            {portraits.map((portrait, index) => (
              <Fragment key={portrait.src}>
                <span className="site-hero__portrait">
                  <img
                    src={portrait.src}
                    alt={portrait.name}
                    loading="eager"
                    onError={() => setFailedPortraits((current) => [...current, portrait.src])}
                  />
                </span>
                {showAmp && index === 0 && (
                  <span className="site-hero__portrait-amp" aria-hidden="true">
                    &amp;
                  </span>
                )}
              </Fragment>
            ))}
          </div>
        )}
        <p className="site-hero__kicker">{t.invitation.weddingOf}</p>
        <Names className="site-hero__names">
          <span className="site-hero__name">{invitation.groomName}</span>{' '}
          <span className="site-hero__amp">&amp;</span>{' '}
          <span className="site-hero__name">{invitation.brideName}</span>
        </Names>
        <p className="site-hero__when">
          <time dateTime={ceremony.startsAt}>
            {formatLongDate(ceremony.startsAt, timeZone, language)}
          </time>
          {ceremony.venueName && (
            <>
              <span className="site-hero__dot" aria-hidden="true">
                ·
              </span>
              <span>{ceremony.venueName}</span>
            </>
          )}
        </p>
        <div className="site-hero__actions">
          {site.rsvp.enabled && (
            <a
              className={buttonClass('solid')}
              href="#rsvp"
              onClick={(event) => {
                event.preventDefault();
                if (!preview) {
                  scrollToSection('rsvp');
                }
              }}
            >
              {t.invitation.rsvpCta}
            </a>
          )}
          <button
            type="button"
            className={buttonClass('ghost')}
            onClick={onAddToCalendar}
            disabled={!onAddToCalendar}
          >
            <CalendarPlus size={17} aria-hidden="true" />
            {t.invitation.addToCalendar}
          </button>
        </div>
      </div>

      <a
        className="site-hero__scroll"
        href="#intro"
        aria-label={t.invitation.scrollHint}
        onClick={(event) => {
          event.preventDefault();
          scrollToSection('intro');
        }}
      >
        <ChevronDown size={22} aria-hidden="true" />
      </a>
    </header>
  );
}
