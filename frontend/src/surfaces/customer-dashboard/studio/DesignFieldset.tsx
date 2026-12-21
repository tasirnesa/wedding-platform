import { INVITATION_CALENDARS, INVITATION_STYLES, type InvitationCalendar } from '@wedora/shared';
import { Field } from '../../../components/ui/Field';
import type { SiteFormValues } from '../create-invitation-form';
import { siteError, type SiteFieldsetProps } from './fieldsets';
import { StudioFieldset, StudioToggle } from './StudioParts';

export function DesignFieldset({ site, onChange, errors, t }: SiteFieldsetProps) {
  const set = (patch: Partial<SiteFormValues>) => onChange((current) => ({ ...current, ...patch }));
  const calendars: Record<InvitationCalendar, string> = {
    both: t.create.calendarBoth,
    gregorian: t.create.calendarGregorian,
    ethiopian: t.create.calendarEthiopian,
  };

  return (
    <StudioFieldset id="studio-design" title={t.create.designSection} help={t.create.designHelp}>
      <fieldset className="studio-radios">
        <legend>{t.create.designStyle}</legend>
        <div className="studio-styles">
          {INVITATION_STYLES.map((style) => (
            <label key={style} className="studio-style">
              <input
                type="radio"
                name="siteStyle"
                value={style}
                checked={site.style === style}
                onChange={() => set({ style })}
              />
              {/* A glimpse of the design's lettering, so the names can be told apart at a glance. */}
              <span className="studio-style__sample" data-style={style} aria-hidden="true">
                Aa
              </span>
              <span>{t.create.styles[style]}</span>
            </label>
          ))}
        </div>
        <p className="create__group-help">{t.create.designStyleHelp}</p>
      </fieldset>

      <Field id="site-calendar" label={t.create.calendarSection}>
        <select
          id="site-calendar"
          value={site.calendar}
          onChange={(event) => set({ calendar: event.target.value as InvitationCalendar })}
        >
          {INVITATION_CALENDARS.map((calendar) => (
            <option key={calendar} value={calendar}>
              {calendars[calendar]}
            </option>
          ))}
        </select>
      </Field>

      <StudioToggle
        checked={site.coverEnabled}
        onChange={(coverEnabled) => set({ coverEnabled })}
        label={t.create.coverToggle}
      />
      {site.coverEnabled && (
        <Field
          id="site-cover-guest"
          label={t.create.coverGuestName}
          help={t.create.coverHelp}
          error={siteError(errors, 'coverGuestName')}
        >
          <input
            id="site-cover-guest"
            maxLength={120}
            value={site.coverGuestName}
            onChange={(event) => set({ coverGuestName: event.target.value })}
          />
        </Field>
      )}

      <p className="create__group-heading">{t.create.showSection}</p>
      <StudioToggle
        checked={site.showCountdown}
        onChange={(showCountdown) => set({ showCountdown })}
        label={t.create.showCountdown}
      />
      <StudioToggle
        checked={site.showWishes}
        onChange={(showWishes) => set({ showWishes })}
        label={t.create.showWishes}
      />
      <StudioToggle
        checked={site.showMap}
        onChange={(showMap) => set({ showMap })}
        label={t.create.showMap}
      />
      <StudioToggle
        checked={site.showShare}
        onChange={(showShare) => set({ showShare })}
        label={t.create.showShare}
      />

      <StudioToggle
        checked={site.rsvpEnabled}
        onChange={(rsvpEnabled) => set({ rsvpEnabled })}
        label={t.create.rsvpToggle}
      />
      {site.rsvpEnabled && (
        <div className="studio-indent">
          <Field
            id="site-rsvp-deadline"
            label={t.create.rsvpDeadline}
            error={siteError(errors, 'rsvpDeadline')}
          >
            <input
              id="site-rsvp-deadline"
              type="date"
              value={site.rsvpDeadline}
              onChange={(event) => set({ rsvpDeadline: event.target.value })}
            />
          </Field>
          <Field
            id="site-rsvp-note"
            label={t.create.rsvpNote}
            error={siteError(errors, 'rsvpNote')}
          >
            <textarea
              id="site-rsvp-note"
              rows={2}
              maxLength={400}
              value={site.rsvpNote}
              onChange={(event) => set({ rsvpNote: event.target.value })}
            />
          </Field>
        </div>
      )}
    </StudioFieldset>
  );
}
