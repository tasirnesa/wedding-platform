import {
  createCeremonyInvitationSchema,
  PLATFORM_DEFAULTS,
  type CreateCeremonyInvitationInput,
  type SupportedLocale,
} from '@wedora/shared';
import { type Dictionary } from '../../i18n/locale';
import { ApiError } from '../../lib/api/client';

/** What the form holds. The time zone is always the platform default and is not asked for. */
export type FormValues = Omit<CreateCeremonyInvitationInput, 'timeZone'>;

export type Validation =
  | { ok: true; values: CreateCeremonyInvitationInput }
  | { ok: false; errors: Record<string, string> };

export function emptyForm(language: SupportedLocale): FormValues {
  return {
    groomName: '',
    brideName: '',
    ceremonyDate: '',
    ceremonyTime: '',
    venueName: '',
    venueAddress: '',
    message: '',
    language,
  };
}

function messageFor(path: string, empty: boolean, tooLong: boolean, t: Dictionary): string {
  if (empty) {
    return t.create.required;
  }
  if (tooLong) {
    return t.create.tooLong;
  }
  if (path === 'ceremonyDate') {
    return t.create.invalidDate;
  }
  if (path === 'ceremonyTime') {
    return t.create.invalidTime;
  }
  return t.create.required;
}

/** Runs the same schema the API uses, and turns its findings into messages the reader can act on. */
export function validate(form: FormValues, t: Dictionary): Validation {
  const parsed = createCeremonyInvitationSchema.safeParse({
    ...form,
    timeZone: PLATFORM_DEFAULTS.TIMEZONE,
  });
  if (parsed.success) {
    return { ok: true, values: parsed.data };
  }

  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const path = issue.path.join('.');
    const value = form[path as keyof FormValues];
    errors[path] = messageFor(path, value === '', issue.code === 'too_big', t);
  }
  return { ok: false, errors };
}

/** Messages for the per-field errors the API reports, should anything get past the form. */
export function errorsFromApi(error: unknown, t: Dictionary): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error instanceof ApiError ? (error.fieldErrors() ?? []) : []) {
    errors[issue.path] = issue.path === 'ceremonyDate' ? t.create.invalidDate : t.create.required;
  }
  return errors;
}
