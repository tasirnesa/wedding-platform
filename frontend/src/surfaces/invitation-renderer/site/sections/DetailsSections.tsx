import { BedDouble, ExternalLink, Gift, Phone, Shirt } from 'lucide-react';
import type { CeremonyInvitation } from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { siteOf } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface SectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

/** What the couple would like their guests to wear, with the colors of the day. */
export function DressCodeSection({ invitation, t }: SectionProps) {
  const { dressCode } = siteOf(invitation);
  const { colors, note } = dressCode;

  return (
    <SiteSection
      id="dress-code"
      tone="accent"
      title={t.invitation.sections.dressCode}
      intro={note ?? t.invitation.dressCodeIntro}
    >
      {colors.length > 0 && (
        <ul className="site-palette" aria-label={t.invitation.sections.dressCode}>
          {colors.map((color, index) => (
            <li
              key={`${color}-${index}`}
              className="site-palette__swatch"
              style={{ backgroundColor: color }}
              // The color is named for anyone who cannot see it.
              aria-label={color}
              title={color}
            >
              <Shirt size={18} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
    </SiteSection>
  );
}

/** Where guests from out of town can stay, each place with how to reach it. */
export function StaySection({ invitation, t }: SectionProps) {
  const { accommodations } = siteOf(invitation).travel;

  return (
    <SiteSection
      id="stay"
      tone="plain"
      title={t.invitation.sections.stay}
      intro={t.invitation.stayIntro}
      wide
    >
      <ul className="site-stay">
        {accommodations.map((place, index) => (
          <li key={`${place.name}-${index}`} className="site-stay__place">
            <BedDouble size={22} aria-hidden="true" />
            <h3 className="site-stay__name">{place.name}</h3>
            {place.address && <p className="site-stay__address">{place.address}</p>}
            {place.note && <p className="site-stay__note">{place.note}</p>}
            {place.phone && (
              <a className="site-stay__phone" href={`tel:${place.phone.replace(/[\s()-]/g, '')}`}>
                <Phone size={14} aria-hidden="true" />
                {place.phone}
              </a>
            )}
          </li>
        ))}
      </ul>
    </SiteSection>
  );
}

/** How a guest who wishes to give a gift can, when the couple has said so. */
export function GiftsSection({ invitation, t }: SectionProps) {
  const { gifts } = siteOf(invitation);

  return (
    <SiteSection
      id="gifts"
      tone="surface"
      title={t.invitation.sections.gifts}
      intro={gifts.intro ?? undefined}
    >
      <div className="site-gifts">
        <span className="site-gifts__icon" aria-hidden="true">
          <Gift size={26} />
        </span>
        <p className="site-gifts__note">{gifts.note ?? t.invitation.giftsNote}</p>
        {gifts.links.length > 0 && (
          <>
            <h3 className="site-gifts__heading">{t.invitation.giftRegistry}</h3>
            <ul className="site-gifts__links">
              {gifts.links.map((link) => (
                <li key={link.url}>
                  <a
                    className="site-btn site-btn--outline"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.label}
                    <ExternalLink size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </SiteSection>
  );
}
