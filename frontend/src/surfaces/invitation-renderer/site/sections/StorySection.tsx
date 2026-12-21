import type { CeremonyInvitation, CeremonyPersonProfile } from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { siteOf } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface SectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

/** The couple's story, as the moments that brought them to their wedding day. */
export function StorySection({ invitation, t }: SectionProps) {
  const { story } = siteOf(invitation);

  return (
    <SiteSection
      id="story"
      tone="plain"
      title={story.title ?? t.invitation.sections.story}
      intro={story.intro ?? t.invitation.storyIntro}
      wide
    >
      <ol className="site-timeline">
        {story.milestones.map((milestone, index) => (
          <li key={`${milestone.title}-${index}`} className="site-timeline__item" data-reveal>
            <span className="site-timeline__dot" aria-hidden="true" />
            {milestone.date && <p className="site-timeline__date">{milestone.date}</p>}
            <h3 className="site-timeline__title">{milestone.title}</h3>
            {milestone.text && <p className="site-timeline__text">{milestone.text}</p>}
          </li>
        ))}
      </ol>
    </SiteSection>
  );
}

function PersonProfile({
  name,
  role,
  profile,
}: {
  name: string;
  role: string;
  profile: CeremonyPersonProfile;
}) {
  return (
    <article className="site-person">
      {profile.photoUrl && (
        <div className="site-person__portrait">
          <img src={profile.photoUrl} alt={name} loading="lazy" />
        </div>
      )}
      <h3 className="site-person__name">{name}</h3>
      <p className="site-person__role">{role}</p>
      {profile.parents && <p className="site-person__parents">{profile.parents}</p>}
      {profile.about && <p className="site-person__about">{profile.about}</p>}
    </article>
  );
}

/** The two people getting married, each introduced in their own words. */
export function CoupleSection({ invitation, t }: SectionProps) {
  const { groom, bride } = siteOf(invitation);

  return (
    <SiteSection id="couple" tone="surface" title={t.invitation.sections.couple} wide>
      <div className="site-couple">
        <PersonProfile name={invitation.groomName} role={t.invitation.groom} profile={groom} />
        <span className="site-couple__amp" aria-hidden="true">
          &amp;
        </span>
        <PersonProfile name={invitation.brideName} role={t.invitation.bride} profile={bride} />
      </div>
    </SiteSection>
  );
}
