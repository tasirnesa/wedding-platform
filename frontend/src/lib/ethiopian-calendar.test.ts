import { describe, expect, it } from 'vitest';
import {
  formatCalendarDate,
  formatEthiopianDate,
  formatGregorianDate,
  gregorianToEthiopian,
} from './ethiopian-calendar';

describe('ethiopian-calendar', () => {
  it('converts known Gregorian dates to exact Ethiopian calendar dates', () => {
    expect(gregorianToEthiopian(2026, 9, 11)).toEqual({ year: 2019, month: 1, day: 1 });
    expect(gregorianToEthiopian(2026, 12, 28)).toEqual({ year: 2019, month: 4, day: 19 });
    expect(gregorianToEthiopian(2027, 1, 9)).toEqual({ year: 2019, month: 5, day: 1 });
  });

  it('formats dates in Ethiopian and Gregorian calendars in English and Amharic', () => {
    const iso = '2026-12-28T06:30:00.000Z';
    expect(formatGregorianDate(iso, 'en')).toContain('2026');
    expect(formatEthiopianDate(iso, 'en')).toBe('Tahsas 19, 2019 EC');
    expect(formatEthiopianDate(iso, 'am')).toBe('ታኅሣሥ 19፣ 2019 ዓ.ም');
    expect(formatCalendarDate(iso, 'ethiopian', 'en')).toBe('Tahsas 19, 2019 EC');
  });
});
