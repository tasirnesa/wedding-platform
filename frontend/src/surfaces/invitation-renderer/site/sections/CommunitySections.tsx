import { Mail, Phone } from 'lucide-react';
import type { CeremonyInvitation } from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { siteOf } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface SectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

/** The questions guests tend to ask, each with its answer a tap away. */
export function FaqSection({ invitation, t }: SectionProps) {
  const { faq } = siteOf(invitation);

  return (
    <SiteSection id="faq" tone="plain" title={t.invitation.sections.faq}>
      <div className="site-faq">
        {faq.map((item, index) => (
          <details key={`${item.question}-${index}`} className="site-faq__item">
            <summary className="site-faq__question">{item.question}</summary>
            <p className="site-faq__answer">{item.answer}</p>
          </details>
        ))}
      </div>
    </SiteSection>
  );
}

/** The people a guest can ask about the day, and how to reach each of them. */
export function ContactSection({ invitation, t }: SectionProps) {
  const { contacts } = siteOf(invitation);

  return (
    <SiteSection
      id="contact"
      tone="surface"
      title={t.invitation.sections.contact}
      intro={t.invitation.contactIntro}
      wide
    >
      <ul className="site-contacts">
        {contacts.map((person, index) => (
          <li key={`${person.name}-${index}`} className="site-contact">
            <h3 className="site-contact__name">{person.name}</h3>
            {person.role && <p className="site-contact__role">{person.role}</p>}
            {(person.phone || person.email) && (
              <div className="site-contact__ways">
                {person.phone && (
                  <a href={`tel:${person.phone.replace(/[\s()-]/g, '')}`}>
                    <Phone size={14} aria-hidden="true" />
                    {person.phone}
                  </a>
                )}
                {person.email && (
                  <a href={`mailto:${person.email}`}>
                    <Mail size={14} aria-hidden="true" />
                    {person.email}
                  </a>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </SiteSection>
  );
}
