import { CEREMONY_EVENT_TYPES, type CeremonyEventType, type SupportedLocale } from '@wedora/shared';
import { Field } from '../../../components/ui/Field';
import { dictionaryFor } from '../../../i18n/locale';
import {
  blankEvent,
  blankMilestone,
  EVENTS_LIMIT,
  patchAt,
  removeAt,
  type EventFormValues,
  type SiteFormValues,
} from '../create-invitation-form';
import { rowError, siteError, type FieldsetProps, type SiteFieldsetProps } from './fieldsets';
import { StudioAddButton, StudioFieldset, StudioRow } from './StudioParts';

const MILESTONES_LIMIT = 12;

/** Families, the wording of the invitation and the couple's story. */
export function StoryFieldset({ site, onChange, errors, t }: SiteFieldsetProps) {
  const set = (patch: Partial<SiteFormValues>) => onChange((current) => ({ ...current, ...patch }));

  return (
    <StudioFieldset id="studio-family" title={t.create.siteSectionFamily}>
      <Field
        id="site-intro"
        label={t.create.invitationLine}
        help={t.create.invitationLineHelp}
        error={errors['site.intro']}
      >
        <textarea
          id="site-intro"
          rows={2}
          maxLength={400}
          value={site.intro}
          onChange={(event) => set({ intro: event.target.value })}
        />
      </Field>
      <div className="studio-grid">
        <Field
          id="site-groom-parents"
          label={t.create.groomParents}
          error={siteError(errors, 'groomParents')}
        >
          <input
            id="site-groom-parents"
            maxLength={200}
            value={site.groomParents}
            onChange={(event) => set({ groomParents: event.target.value })}
          />
        </Field>
        <Field
          id="site-bride-parents"
          label={t.create.brideParents}
          error={siteError(errors, 'brideParents')}
        >
          <input
            id="site-bride-parents"
            maxLength={200}
            value={site.brideParents}
            onChange={(event) => set({ brideParents: event.target.value })}
          />
        </Field>
      </div>
      <div className="studio-grid">
        <Field
          id="site-groom-about"
          label={t.create.groomAbout}
          error={siteError(errors, 'groomAbout')}
        >
          <textarea
            id="site-groom-about"
            rows={3}
            maxLength={800}
            value={site.groomAbout}
            onChange={(event) => set({ groomAbout: event.target.value })}
          />
        </Field>
        <Field
          id="site-bride-about"
          label={t.create.brideAbout}
          error={siteError(errors, 'brideAbout')}
        >
          <textarea
            id="site-bride-about"
            rows={3}
            maxLength={800}
            value={site.brideAbout}
            onChange={(event) => set({ brideAbout: event.target.value })}
          />
        </Field>
      </div>
      <div className="studio-grid">
        <Field
          id="site-quote-text"
          label={t.create.quoteText}
          error={siteError(errors, 'quoteText')}
        >
          <textarea
            id="site-quote-text"
            rows={3}
            maxLength={500}
            value={site.quoteText}
            onChange={(event) => set({ quoteText: event.target.value })}
          />
        </Field>
        <Field
          id="site-quote-source"
          label={t.create.quoteSource}
          error={siteError(errors, 'quoteSource')}
        >
          <input
            id="site-quote-source"
            maxLength={120}
            value={site.quoteSource}
            onChange={(event) => set({ quoteSource: event.target.value })}
          />
        </Field>
      </div>

      <p className="create__group-heading">{t.create.siteSectionStory}</p>
      <div className="studio-grid">
        <Field
          id="site-story-title"
          label={t.create.storyTitle}
          error={siteError(errors, 'storyTitle')}
        >
          <input
            id="site-story-title"
            maxLength={120}
            value={site.storyTitle}
            onChange={(event) => set({ storyTitle: event.target.value })}
          />
        </Field>
        <Field
          id="site-story-intro"
          label={t.create.storyIntro}
          error={siteError(errors, 'storyIntro')}
        >
          <textarea
            id="site-story-intro"
            rows={2}
            maxLength={600}
            value={site.storyIntro}
            onChange={(event) => set({ storyIntro: event.target.value })}
          />
        </Field>
      </div>

      <p className="create__group-heading">{t.create.storyMilestones}</p>
      <ol className="studio-list">
        {site.milestones.map((milestone, index) => (
          <StudioRow
            key={index}
            number={index + 1}
            removeLabel={t.create.removeItem}
            onRemove={() => set({ milestones: removeAt(site.milestones, index) })}
          >
            <div className="studio-grid studio-grid--three">
              <Field
                id={`site-milestone-${index}-date`}
                label={t.create.storyMilestoneDate}
                error={rowError(errors, 'site.milestones', index, 'date')}
              >
                <input
                  id={`site-milestone-${index}-date`}
                  maxLength={40}
                  value={milestone.date}
                  onChange={(event) =>
                    set({
                      milestones: patchAt(site.milestones, index, { date: event.target.value }),
                    })
                  }
                />
              </Field>
              <Field
                id={`site-milestone-${index}-title`}
                label={t.create.storyMilestoneTitle}
                error={rowError(errors, 'site.milestones', index, 'title')}
              >
                <input
                  id={`site-milestone-${index}-title`}
                  maxLength={120}
                  value={milestone.title}
                  onChange={(event) =>
                    set({
                      milestones: patchAt(site.milestones, index, { title: event.target.value }),
                    })
                  }
                />
              </Field>
            </div>
            <Field
              id={`site-milestone-${index}-text`}
              label={t.create.storyMilestoneText}
              error={rowError(errors, 'site.milestones', index, 'text')}
            >
              <textarea
                id={`site-milestone-${index}-text`}
                rows={2}
                maxLength={600}
                value={milestone.text}
                onChange={(event) =>
                  set({ milestones: patchAt(site.milestones, index, { text: event.target.value }) })
                }
              />
            </Field>
          </StudioRow>
        ))}
      </ol>
      <StudioAddButton
        label={t.create.addMilestone}
        disabled={site.milestones.length >= MILESTONES_LIMIT}
        onAdd={() => set({ milestones: [...site.milestones, blankMilestone()] })}
      />
    </StudioFieldset>
  );
}

export interface EventsFieldsetProps extends FieldsetProps {
  events: EventFormValues[];
  onChange: (next: EventFormValues[]) => void;
  language: SupportedLocale;
  ceremonyDate: string;
}

const NEW_EVENT_TYPE = 'other';

/** The celebrations besides the ceremony, such as the melse and the reception. */
export function EventsFieldset({
  events,
  onChange,
  language,
  ceremonyDate,
  errors,
  t,
}: EventsFieldsetProps) {
  const text = dictionaryFor(language).invitation.eventTypes;

  function add(kind: CeremonyEventType) {
    onChange([...events, blankEvent(kind, language, ceremonyDate)]);
  }

  return (
    <StudioFieldset
      id="studio-events"
      title={t.create.siteSectionEvents}
      help={t.create.extraEventsHelp}
    >
      <p className="create__group-heading">{t.create.extraEvents}</p>
      <ol className="studio-list">
        {events.map((event, index) => {
          const patch = (changes: Partial<EventFormValues>) =>
            onChange(patchAt(events, index, changes));
          const error = (field: keyof EventFormValues) => rowError(errors, 'events', index, field);
          return (
            <StudioRow
              key={event.id ?? `new-${index}`}
              number={index + 1}
              removeLabel={t.create.removeItem}
              onRemove={() => onChange(removeAt(events, index))}
            >
              <div className="studio-grid">
                <Field id={`event-${index}-type`} label={t.create.eventType} error={error('type')}>
                  <select
                    id={`event-${index}-type`}
                    value={event.type}
                    onChange={(change) => {
                      const type = change.target.value as CeremonyEventType;
                      // The name follows the kind until the couple writes one of their own.
                      const rename = !event.name || event.name === text[event.type];
                      patch({ type, ...(rename ? { name: text[type] } : {}) });
                    }}
                  >
                    {CEREMONY_EVENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {text[type]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  id={`event-${index}-name`}
                  label={t.create.eventTypeName}
                  error={error('name')}
                >
                  <input
                    id={`event-${index}-name`}
                    maxLength={120}
                    value={event.name}
                    onChange={(change) => patch({ name: change.target.value })}
                  />
                </Field>
              </div>
              <div className="studio-grid studio-grid--three">
                <Field id={`event-${index}-date`} label={t.create.eventDate} error={error('date')}>
                  <input
                    id={`event-${index}-date`}
                    type="date"
                    value={event.date}
                    onChange={(change) => patch({ date: change.target.value })}
                  />
                </Field>
                <Field
                  id={`event-${index}-start`}
                  label={t.create.eventStartTime}
                  error={error('startTime')}
                >
                  <input
                    id={`event-${index}-start`}
                    type="time"
                    value={event.startTime}
                    onChange={(change) => patch({ startTime: change.target.value })}
                  />
                </Field>
                <Field id={`event-${index}-end`} label={t.create.endTime} error={error('endTime')}>
                  <input
                    id={`event-${index}-end`}
                    type="time"
                    value={event.endTime}
                    onChange={(change) => patch({ endTime: change.target.value })}
                  />
                </Field>
              </div>
              <div className="studio-grid">
                <Field
                  id={`event-${index}-venue`}
                  label={t.create.eventVenue}
                  error={error('venueName')}
                >
                  <input
                    id={`event-${index}-venue`}
                    maxLength={200}
                    value={event.venueName}
                    onChange={(change) => patch({ venueName: change.target.value })}
                  />
                </Field>
                <Field
                  id={`event-${index}-address`}
                  label={t.create.eventAddress}
                  error={error('venueAddress')}
                >
                  <input
                    id={`event-${index}-address`}
                    maxLength={500}
                    value={event.venueAddress}
                    onChange={(change) => patch({ venueAddress: change.target.value })}
                  />
                </Field>
              </div>
              <div className="studio-grid">
                <Field
                  id={`event-${index}-maps`}
                  label={t.create.eventMapsUrl}
                  help={t.create.venueMapsUrlHelp}
                  error={error('venueMapsUrl')}
                >
                  <input
                    id={`event-${index}-maps`}
                    type="url"
                    placeholder="https://maps.google.com/..."
                    maxLength={1000}
                    value={event.venueMapsUrl}
                    onChange={(change) => patch({ venueMapsUrl: change.target.value })}
                  />
                </Field>
                <Field
                  id={`event-${index}-dress`}
                  label={t.create.eventDressCode}
                  error={error('dressCode')}
                >
                  <input
                    id={`event-${index}-dress`}
                    maxLength={150}
                    value={event.dressCode}
                    onChange={(change) => patch({ dressCode: change.target.value })}
                  />
                </Field>
              </div>
              <Field id={`event-${index}-note`} label={t.create.eventNote} error={error('note')}>
                <textarea
                  id={`event-${index}-note`}
                  rows={2}
                  maxLength={600}
                  value={event.note}
                  onChange={(change) => patch({ note: change.target.value })}
                />
              </Field>
            </StudioRow>
          );
        })}
      </ol>
      {events.length < EVENTS_LIMIT && (
        <div className="studio-add-event">
          <Field id="event-kind" label={t.create.eventType}>
            <select
              id="event-kind"
              value={NEW_EVENT_TYPE}
              onChange={(change) => add(change.target.value as CeremonyEventType)}
            >
              <option value={NEW_EVENT_TYPE} disabled>
                {t.create.addEvent}…
              </option>
              {CEREMONY_EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {text[type]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
    </StudioFieldset>
  );
}
