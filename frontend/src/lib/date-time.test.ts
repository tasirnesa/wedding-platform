import { describe, expect, it } from 'vitest';
import { formatCeremonyDate, formatCeremonyTime } from './date-time';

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
});
