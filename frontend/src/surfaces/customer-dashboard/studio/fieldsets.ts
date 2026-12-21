import type { Dictionary } from '../../../i18n/locale';
import type { SiteFormValues } from '../create-invitation-form';

/** What every fieldset of the studio is told: the messages under the fields, and the words. */
export interface FieldsetProps {
  errors: Record<string, string>;
  t: Dictionary;
}

/** A fieldset that changes the rest of the invitation site. */
export interface SiteFieldsetProps extends FieldsetProps {
  site: SiteFormValues;
  /** Changes the site, from the site as it is now, so nothing typed meanwhile is lost. */
  onChange: (change: (current: SiteFormValues) => SiteFormValues) => void;
}

/** The error under a field of the site, by its name in the form. */
export function siteError(errors: Record<string, string>, field: keyof SiteFormValues & string) {
  return errors[`site.${field}`];
}

/** The error under one field of one row of a list, by the list's name in the form. */
export function rowError(
  errors: Record<string, string>,
  list: string,
  index: number,
  field: string,
) {
  return errors[`${list}.${index}.${field}`];
}

/** The error under one colour of the dress code, counted from zero. */
export function colorError(errors: Record<string, string>, index: number) {
  return errors[`site.dressCodeColors.${index}`];
}
