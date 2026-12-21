import { describe, expect, it } from 'vitest';
import {
  formatCeremonyDate,
  formatCeremonyTime,
  formatDateInputValue,
  formatTimeInputValue,
} from './date-time';

// 07:00Z is 10:00 in Addis Ababa.
const startsAt = '2027-01-09T07:00:00.000Z';

describe('ceremony date and time', () => {
  it('shows the moment in the couple’s time zone', () => {
    expect(formatCeremonyDate(startsAt, 'Africa/Addis_Ababa', 'en')).toBe(
      'Saturday, 9 January 2027',
    );
    expect(formatCeremonyTime(startsAt, 'Africa/Addis_Ababa', 'en')).toBe('10:00');
  });

  it('follows the time zone it is given', () => {
    expect(formatCeremonyTime(startsAt, 'America/New_York', 'en')).toBe('2:00');
  });

  it('writes them in Amharic for an Amharic invitation', () => {
    expect(formatCeremonyDate(startsAt, 'Africa/Addis_Ababa', 'am')).toBe('ቅዳሜ 9 ጃንዋሪ 2027');
    expect(formatCeremonyTime(startsAt, 'Africa/Addis_Ababa', 'am')).toBe('10:00 ጥዋት');
  });

  it('formats ISO instants for date and time form inputs in the given time zone', () => {
    expect(formatDateInputValue(startsAt, 'Africa/Addis_Ababa')).toBe('2027-01-09');
    expect(formatTimeInputValue(startsAt, 'Africa/Addis_Ababa')).toBe('10:00');
    expect(formatTimeInputValue('2027-01-09T21:15:00.000Z', 'Africa/Addis_Ababa')).toBe('00:15');
    expect(formatDateInputValue('2027-01-09T21:15:00.000Z', 'Africa/Addis_Ababa')).toBe(
      '2027-01-10',
    );
  });
});
