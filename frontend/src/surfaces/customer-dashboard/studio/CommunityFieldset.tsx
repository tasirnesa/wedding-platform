import { MAX_CONTACTS, MAX_FAQ_ITEMS } from '@wedora/shared';
import { Field } from '../../../components/ui/Field';
import {
  blankContact,
  blankFaq,
  patchAt,
  removeAt,
  type SiteFormValues,
} from '../create-invitation-form';
import { rowError, siteError, type SiteFieldsetProps } from './fieldsets';
import { StudioAddButton, StudioFieldset, StudioRow } from './StudioParts';

/** The questions guests tend to ask, the people who can answer them, and the couple's hashtag. */
export function CommunityFieldset({ site, onChange, errors, t }: SiteFieldsetProps) {
  const set = (patch: Partial<SiteFormValues>) => onChange((current) => ({ ...current, ...patch }));

  return (
    <StudioFieldset id="studio-community" title={t.create.siteSectionMore}>
      <p className="create__group-heading">{t.create.faqSection}</p>
      <ol className="studio-list">
        {site.faq.map((item, index) => (
          <StudioRow
            key={index}
            number={index + 1}
            removeLabel={t.create.removeItem}
            onRemove={() => set({ faq: removeAt(site.faq, index) })}
          >
            <Field
              id={`faq-${index}-question`}
              label={t.create.faqQuestion}
              error={rowError(errors, 'site.faq', index, 'question')}
            >
              <input
                id={`faq-${index}-question`}
                maxLength={200}
                value={item.question}
                onChange={(event) =>
                  set({ faq: patchAt(site.faq, index, { question: event.target.value }) })
                }
              />
            </Field>
            <Field
              id={`faq-${index}-answer`}
              label={t.create.faqAnswer}
              error={rowError(errors, 'site.faq', index, 'answer')}
            >
              <textarea
                id={`faq-${index}-answer`}
                rows={3}
                maxLength={1000}
                value={item.answer}
                onChange={(event) =>
                  set({ faq: patchAt(site.faq, index, { answer: event.target.value }) })
                }
              />
            </Field>
          </StudioRow>
        ))}
      </ol>
      <StudioAddButton
        label={t.create.addFaq}
        disabled={site.faq.length >= MAX_FAQ_ITEMS}
        onAdd={() => set({ faq: [...site.faq, blankFaq()] })}
      />

      <p className="create__group-heading">{t.create.contactsSection}</p>
      <ol className="studio-list">
        {site.contacts.map((person, index) => (
          <StudioRow
            key={index}
            number={index + 1}
            removeLabel={t.create.removeItem}
            onRemove={() => set({ contacts: removeAt(site.contacts, index) })}
          >
            <div className="studio-grid">
              <Field
                id={`contact-${index}-name`}
                label={t.create.contactName}
                error={rowError(errors, 'site.contacts', index, 'name')}
              >
                <input
                  id={`contact-${index}-name`}
                  maxLength={120}
                  value={person.name}
                  onChange={(event) =>
                    set({ contacts: patchAt(site.contacts, index, { name: event.target.value }) })
                  }
                />
              </Field>
              <Field
                id={`contact-${index}-role`}
                label={t.create.contactRole}
                error={rowError(errors, 'site.contacts', index, 'role')}
              >
                <input
                  id={`contact-${index}-role`}
                  maxLength={60}
                  value={person.role}
                  onChange={(event) =>
                    set({ contacts: patchAt(site.contacts, index, { role: event.target.value }) })
                  }
                />
              </Field>
            </div>
            <div className="studio-grid">
              <Field
                id={`contact-${index}-phone`}
                label={t.create.contactPhone}
                error={rowError(errors, 'site.contacts', index, 'phone')}
              >
                <input
                  id={`contact-${index}-phone`}
                  type="tel"
                  maxLength={40}
                  value={person.phone}
                  onChange={(event) =>
                    set({ contacts: patchAt(site.contacts, index, { phone: event.target.value }) })
                  }
                />
              </Field>
              <Field
                id={`contact-${index}-email`}
                label={t.create.contactEmail}
                error={rowError(errors, 'site.contacts', index, 'email')}
              >
                <input
                  id={`contact-${index}-email`}
                  type="email"
                  maxLength={200}
                  value={person.email}
                  onChange={(event) =>
                    set({ contacts: patchAt(site.contacts, index, { email: event.target.value }) })
                  }
                />
              </Field>
            </div>
          </StudioRow>
        ))}
      </ol>
      <StudioAddButton
        label={t.create.addContact}
        disabled={site.contacts.length >= MAX_CONTACTS}
        onAdd={() => set({ contacts: [...site.contacts, blankContact()] })}
      />

      <Field
        id="site-hashtag"
        label={t.create.hashtag}
        help={t.create.hashtagHelp}
        error={siteError(errors, 'hashtag')}
      >
        <input
          id="site-hashtag"
          maxLength={40}
          value={site.hashtag}
          onChange={(event) => set({ hashtag: event.target.value })}
        />
      </Field>
    </StudioFieldset>
  );
}
