import type { CeremonyInvitation } from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { siteOf } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface IntroSectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

/**
 * The invitation in words: who is asking, the families asking with them, and what the couple
 * would like to say to their guests.
 */
export function IntroSection({ invitation, t }: IntroSectionProps) {
  const site = siteOf(invitation);
  const { groom, bride } = site;
  const parents = [
    groom.parents && { label: t.invitation.groomParents, names: groom.parents },
    bride.parents && { label: t.invitation.brideParents, names: bride.parents },
  ].filter((entry): entry is { label: string; names: string } => Boolean(entry));

  return (
    <SiteSection id="intro" tone="plain" className="site-intro">
      <p className="site-intro__couple">
        {invitation.groomName} &amp; {invitation.brideName}
      </p>
      <p className="site-intro__invite">{site.intro ?? t.invitation.inviteLine}</p>

      {parents.length > 0 && (
        <dl className="site-intro__parents">
          {parents.map((entry) => (
            <div key={entry.label} className="site-intro__parent">
              <dt>{entry.label}</dt>
              <dd>{entry.names}</dd>
            </div>
          ))}
        </dl>
      )}

      {invitation.message && (
        <blockquote className="site-quote">
          <p>{invitation.message}</p>
        </blockquote>
      )}

      {site.quote.text && (
        <blockquote className="site-quote site-quote--verse">
          <p>“{site.quote.text}”</p>
          {site.quote.source && <cite>{site.quote.source}</cite>}
        </blockquote>
      )}
    </SiteSection>
  );
}
