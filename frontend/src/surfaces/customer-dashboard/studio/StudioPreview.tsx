import { useMemo } from 'react';
import type { MouseEvent } from 'react';
import { InvitationSite } from '../../invitation-renderer/site/InvitationSite';
import { prefersReducedMotion } from '../../invitation-renderer/site/site-hooks';
import type { Dictionary } from '../../../i18n/locale';
import { previewInvitation, type FormValues } from '../create-invitation-form';

export interface StudioPreviewProps {
  form: FormValues;
  /** The couple's photo as it will be shown: the one just chosen, the saved one, or none. */
  photoUrl: string | null;
  startsAt: string;
  timeZone: string;
  t: Dictionary;
}

/**
 * The invitation as a phone shows it, kept up to date while the couple types: the same page the
 * guests open, inside the frame of a phone. Nothing is sent from it.
 */
export function StudioPreview({ form, photoUrl, startsAt, timeZone, t }: StudioPreviewProps) {
  // Built again when the form changes, not on every render of the page around it.
  const invitation = useMemo(
    () =>
      previewInvitation(
        {
          ...form,
          // A name or venue not written yet reads as it will once it is.
          groomName: form.groomName.trim() || t.create.previewGroom,
          brideName: form.brideName.trim() || t.create.previewBride,
          venueName: form.venueName.trim() || t.create.previewVenue,
        },
        { photoUrl, startsAt, timeZone },
      ),
    [form, photoUrl, startsAt, timeZone, t],
  );

  return (
    <section className="studio-phone" aria-label={t.create.preview}>
      {/* The screen is laid out on its own, which is what keeps the site's full-screen parts,
          such as the photo viewer, inside the phone instead of over the whole studio. */}
      <div className="studio-phone__screen">
        <InvitationSite invitation={invitation} preview />
      </div>
    </section>
  );
}

/** One group of the form further down, for the list that leads to it. */
export interface StudioSectionLink {
  id: string;
  title: string;
}

/**
 * The list of the groups the form is made of. The form has grown long enough that finding
 * "Design" at the bottom of it should not mean scrolling through everything else.
 */
export function StudioJumpNav({
  sections,
  label,
}: {
  sections: StudioSectionLink[];
  label: string;
}) {
  /** Brings a group to the top of the window and moves the keyboard there with it. */
  function jump(event: MouseEvent<HTMLAnchorElement>, id: string) {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) {
      return;
    }
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    }
    target.focus({ preventScroll: true });
  }

  return (
    <nav className="studio-jump" aria-label={label}>
      <ul>
        {sections.map((section) => (
          <li key={section.id}>
            <a href={`#${section.id}`} onClick={(event) => jump(event, section.id)}>
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
