import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api/client';
import en from '../../i18n/en/common.json';
import { emptyForm, errorsFromApi, validate } from './create-invitation-form';

const completeForm = {
  ...emptyForm('en'),
  groomName: '  Abebe  ',
  brideName: 'Aster',
  ceremonyDate: '2027-01-09',
  ceremonyTime: '10:00',
  venueName: 'St. Mary Church',
};

describe('validate', () => {
  it('accepts complete details, cleaned up and with the default time zone', () => {
    expect(validate(completeForm, en)).toEqual({
      ok: true,
      values: {
        groomName: 'Abebe',
        brideName: 'Aster',
        ceremonyDate: '2027-01-09',
        ceremonyTime: '10:00',
        venueName: 'St. Mary Church',
        venueAddress: '',
        message: '',
        language: 'en',
        timeZone: 'Africa/Addis_Ababa',
      },
    });
  });

  it('names every field that is missing a value', () => {
    expect(validate(emptyForm('en'), en)).toEqual({
      ok: false,
      errors: {
        groomName: 'This field is required.',
        brideName: 'This field is required.',
        ceremonyDate: 'This field is required.',
        ceremonyTime: 'This field is required.',
        venueName: 'This field is required.',
      },
    });
  });

  it('refuses a date that has the right shape but is not on the calendar', () => {
    expect(validate({ ...completeForm, ceremonyDate: '2027-02-30' }, en)).toEqual({
      ok: false,
      errors: { ceremonyDate: 'Enter a real date.' },
    });
  });

  it('refuses a date or time in the wrong shape', () => {
    const errors = validate(
      { ...completeForm, ceremonyDate: '09/01/2027', ceremonyTime: '10am' },
      en,
    );

    expect(errors).toEqual({
      ok: false,
      errors: { ceremonyDate: 'Enter a real date.', ceremonyTime: 'Enter a time.' },
    });
  });

  it('says when a name is too long for the invitation', () => {
    const errors = validate({ ...completeForm, groomName: 'A'.repeat(151) }, en);

    expect(errors).toEqual({ ok: false, errors: { groomName: 'This is too long.' } });
  });
});

describe('errorsFromApi', () => {
  it('puts the API’s message for the date under the date field', () => {
    const error = new ApiError(400, {
      message: 'Validation failed',
      errors: [{ path: 'ceremonyDate', message: 'Enter a real calendar date' }],
    });

    expect(errorsFromApi(error, en)).toEqual({ ceremonyDate: 'Enter a real date.' });
  });

  it('has nothing to show for a failure that is not about a field', () => {
    expect(errorsFromApi(new ApiError(500, null), en)).toEqual({});
    expect(errorsFromApi(new ApiError(0, null), en)).toEqual({});
    expect(errorsFromApi(new Error('offline'), en)).toEqual({});
  });
});
