import { X } from 'lucide-react';
import {
  MAX_ACCOMMODATIONS,
  MAX_DRESS_CODE_COLORS,
  MAX_GIFT_LINKS,
  normalizeHexColor,
} from '@wedora/shared';
import { Field } from '../../../components/ui/Field';
import type { Dictionary } from '../../../i18n/locale';
import {
  blankAccommodation,
  blankRegistryLink,
  patchAt,
  patchColorAt,
  removeAt,
  type SiteFormValues,
} from '../create-invitation-form';
import { colorError, rowError, siteError, type SiteFieldsetProps } from './fieldsets';
import { StudioAddButton, StudioFieldset, StudioRow } from './StudioParts';

/** The colour a new entry of the dress code palette starts as, until the couple picks one. */
const FIRST_COLOR = '#8a5a3b';

/** One colour of the dress code: a well to pick it with, its code, and the way to take it out. */
function ColorRow({
  color,
  index,
  error,
  onChange,
  onRemove,
  t,
}: {
  color: string;
  index: number;
  error?: string;
  onChange: (color: string) => void;
  onRemove: () => void;
  t: Dictionary;
}) {
  // The well shows the last complete colour while the code is still being typed.
  const well = normalizeHexColor(color) ?? FIRST_COLOR;
  const name = `${t.create.dressCodeColor} ${index + 1}`;

  return (
    <li className="studio-color">
      <input
        type="color"
        className="studio-color__well"
        aria-label={name}
        value={well}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="studio-color__code">
        <input
          id={`site-color-${index}`}
          type="text"
          className="studio-color__hex"
          aria-label={`${t.create.colorCode} ${index + 1}`}
          value={color}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `site-color-${index}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {error && (
          <p className="field__error" id={`site-color-${index}-error`} role="alert">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        className="studio-color__remove"
        onClick={onRemove}
        aria-label={`${t.create.removeColor} ${index + 1}`}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </li>
  );
}

/** What to wear, how to get there and where to stay, and how to give a gift. */
export function DetailsFieldset({ site, onChange, errors, t }: SiteFieldsetProps) {
  const set = (patch: Partial<SiteFormValues>) => onChange((current) => ({ ...current, ...patch }));

  return (
    <StudioFieldset id="studio-details" title={t.create.siteSectionDetails}>
      <p className="create__group-heading">{t.create.dressCodeSection}</p>
      <Field
        id="site-dress-code-note"
        label={t.create.dressCodeNote}
        error={siteError(errors, 'dressCodeNote')}
      >
        <textarea
          id="site-dress-code-note"
          rows={3}
          maxLength={600}
          value={site.dressCodeNote}
          onChange={(event) => set({ dressCodeNote: event.target.value })}
        />
      </Field>
      <p className="create__group-help">{t.create.dressCodeColors}</p>
      {site.dressCodeColors.length > 0 && (
        <ul className="studio-colors" aria-label={t.create.dressCodeColors}>
          {site.dressCodeColors.map((color, index) => (
            <ColorRow
              key={index}
              color={color}
              index={index}
              error={colorError(errors, index)}
              t={t}
              onChange={(next) =>
                set({ dressCodeColors: patchColorAt(site.dressCodeColors, index, next) })
              }
              onRemove={() => set({ dressCodeColors: removeAt(site.dressCodeColors, index) })}
            />
          ))}
        </ul>
      )}
      <StudioAddButton
        label={t.create.addColor}
        disabled={site.dressCodeColors.length >= MAX_DRESS_CODE_COLORS}
        onAdd={() => set({ dressCodeColors: [...site.dressCodeColors, FIRST_COLOR] })}
      />

      <p className="create__group-heading">{t.create.travelSection}</p>
      <Field
        id="site-directions"
        label={t.create.directions}
        error={siteError(errors, 'directions')}
      >
        <textarea
          id="site-directions"
          rows={3}
          maxLength={800}
          value={site.directions}
          onChange={(event) => set({ directions: event.target.value })}
        />
      </Field>
      <Field id="site-parking" label={t.create.parking} error={siteError(errors, 'parking')}>
        <textarea
          id="site-parking"
          rows={2}
          maxLength={400}
          value={site.parking}
          onChange={(event) => set({ parking: event.target.value })}
        />
      </Field>
      <p className="create__group-help">{t.create.accommodations}</p>
      <ol className="studio-list">
        {site.accommodations.map((place, index) => (
          <StudioRow
            key={index}
            number={index + 1}
            removeLabel={t.create.removeItem}
            onRemove={() => set({ accommodations: removeAt(site.accommodations, index) })}
          >
            <Field
              id={`stay-${index}-name`}
              label={t.create.accommodationName}
              error={rowError(errors, 'site.accommodations', index, 'name')}
            >
              <input
                id={`stay-${index}-name`}
                maxLength={120}
                value={place.name}
                onChange={(event) =>
                  set({
                    accommodations: patchAt(site.accommodations, index, {
                      name: event.target.value,
                    }),
                  })
                }
              />
            </Field>
            <div className="studio-grid studio-grid--three">
              <Field
                id={`stay-${index}-address`}
                label={t.create.accommodationAddress}
                error={rowError(errors, 'site.accommodations', index, 'address')}
              >
                <input
                  id={`stay-${index}-address`}
                  maxLength={300}
                  value={place.address}
                  onChange={(event) =>
                    set({
                      accommodations: patchAt(site.accommodations, index, {
                        address: event.target.value,
                      }),
                    })
                  }
                />
              </Field>
              <Field
                id={`stay-${index}-phone`}
                label={t.create.accommodationPhone}
                error={rowError(errors, 'site.accommodations', index, 'phone')}
              >
                <input
                  id={`stay-${index}-phone`}
                  type="tel"
                  maxLength={40}
                  value={place.phone}
                  onChange={(event) =>
                    set({
                      accommodations: patchAt(site.accommodations, index, {
                        phone: event.target.value,
                      }),
                    })
                  }
                />
              </Field>
              <Field
                id={`stay-${index}-note`}
                label={t.create.accommodationNote}
                error={rowError(errors, 'site.accommodations', index, 'note')}
              >
                <input
                  id={`stay-${index}-note`}
                  maxLength={300}
                  value={place.note}
                  onChange={(event) =>
                    set({
                      accommodations: patchAt(site.accommodations, index, {
                        note: event.target.value,
                      }),
                    })
                  }
                />
              </Field>
            </div>
          </StudioRow>
        ))}
      </ol>
      <StudioAddButton
        label={t.create.addAccommodation}
        disabled={site.accommodations.length >= MAX_ACCOMMODATIONS}
        onAdd={() => set({ accommodations: [...site.accommodations, blankAccommodation()] })}
      />

      <p className="create__group-heading">{t.create.giftsSection}</p>
      <Field
        id="site-gifts-intro"
        label={t.create.giftsIntro}
        error={siteError(errors, 'giftsIntro')}
      >
        <textarea
          id="site-gifts-intro"
          rows={2}
          maxLength={600}
          value={site.giftsIntro}
          onChange={(event) => set({ giftsIntro: event.target.value })}
        />
      </Field>
      <Field
        id="site-gifts-note"
        label={t.create.giftsNote}
        help={t.create.giftsNoteHelp}
        error={siteError(errors, 'giftsNote')}
      >
        <textarea
          id="site-gifts-note"
          rows={3}
          maxLength={800}
          value={site.giftsNote}
          onChange={(event) => set({ giftsNote: event.target.value })}
        />
      </Field>
      <p className="create__group-help">{t.create.giftLinks}</p>
      <ol className="studio-list">
        {site.registryLinks.map((link, index) => (
          <StudioRow
            key={index}
            number={index + 1}
            removeLabel={t.create.removeItem}
            onRemove={() => set({ registryLinks: removeAt(site.registryLinks, index) })}
          >
            <div className="studio-grid">
              <Field
                id={`gift-${index}-label`}
                label={t.create.giftLinkLabel}
                error={rowError(errors, 'site.registryLinks', index, 'label')}
              >
                <input
                  id={`gift-${index}-label`}
                  maxLength={80}
                  value={link.label}
                  onChange={(event) =>
                    set({
                      registryLinks: patchAt(site.registryLinks, index, {
                        label: event.target.value,
                      }),
                    })
                  }
                />
              </Field>
              <Field
                id={`gift-${index}-url`}
                label={t.create.giftLinkUrl}
                error={rowError(errors, 'site.registryLinks', index, 'url')}
              >
                <input
                  id={`gift-${index}-url`}
                  type="url"
                  placeholder="https://…"
                  maxLength={1000}
                  value={link.url}
                  onChange={(event) =>
                    set({
                      registryLinks: patchAt(site.registryLinks, index, {
                        url: event.target.value,
                      }),
                    })
                  }
                />
              </Field>
            </div>
          </StudioRow>
        ))}
      </ol>
      <StudioAddButton
        label={t.create.addGiftLink}
        disabled={site.registryLinks.length >= MAX_GIFT_LINKS}
        onAdd={() => set({ registryLinks: [...site.registryLinks, blankRegistryLink()] })}
      />
    </StudioFieldset>
  );
}
