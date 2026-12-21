import type { ReactNode } from 'react';
import { cx, type SiteSectionId, type SectionTone } from './site-helpers';
import { SiteOrnament } from './Ornaments';

interface SiteSectionProps {
  id: SiteSectionId;
  tone?: SectionTone;
  /** The section's name. It is its heading, and what assistive technology calls the section. */
  title?: ReactNode;
  /** A few words in small capitals above the title. */
  kicker?: ReactNode;
  /** A sentence under the title. */
  intro?: ReactNode;
  /** Lets wide content, such as a gallery, use more of the page. */
  wide?: boolean;
  /** Extra classes for the section itself. */
  className?: string;
  children: ReactNode;
}

/**
 * One part of the invitation site: a block of the page with its own background, a heading above
 * it, and an ornament between the two. It appears as the guest scrolls to it.
 */
export function SiteSection({
  id,
  tone = 'plain',
  title,
  kicker,
  intro,
  wide = false,
  className,
  children,
}: SiteSectionProps) {
  return (
    <section
      id={id}
      className={cx('site-section', `site-section--${tone}`, className)}
      aria-labelledby={title ? `${id}-title` : undefined}
      data-reveal
    >
      <div className={cx('site-section__inner', wide && 'site-section__inner--wide')}>
        {(title || kicker) && (
          <header className="site-section__head">
            {kicker && <p className="site-kicker">{kicker}</p>}
            {title && (
              <h2 id={`${id}-title`} className="site-section__title">
                {title}
              </h2>
            )}
            {intro && <p className="site-section__intro">{intro}</p>}
            <SiteOrnament />
          </header>
        )}
        {children}
      </div>
    </section>
  );
}
