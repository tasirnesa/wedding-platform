import { scrollToSection } from './site-hooks';
import { coupleInitials, type SiteSectionDef } from './site-helpers';
import type { Dictionary } from '../../../i18n/locale';

interface SiteNavProps {
  /** The sections with a place in the bar, in reading order. */
  sections: SiteSectionDef[];
  /** The section a guest is reading now, if any. */
  active: string | null;
  /** Whether the opening screen has been scrolled past, which is when the bar is shown. */
  shown: boolean;
  names: { groomName: string; brideName: string };
  t: Dictionary;
}

/**
 * The bar at the top. It appears once the opening screen has been read and stays within reach,
 * pointing at the section being read and taking a guest to any other with one tap.
 */
export function SiteNav({ sections, active, shown, names, t }: SiteNavProps) {
  return (
    <header className={`site-nav${shown ? ' site-nav--shown' : ''}`}>
      <nav className="site-nav__inner" aria-label={t.invitation.sectionNav}>
        <a
          className="site-nav__brand"
          href="#top"
          aria-label={t.invitation.home}
          onClick={(event) => {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span aria-hidden="true">{coupleInitials(names.groomName, names.brideName)}</span>
          <span className="site-sr-only">{t.invitation.home}</span>
        </a>
        <ul className="site-nav__links">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={active === section.id ? 'true' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection(section.id);
                }}
              >
                {t.invitation.sections[section.label]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
