import { zonedTimeToUtc } from '../../../../src/common/utils/zoned-time';

describe('zonedTimeToUtc', () => {
  it('converts a wall-clock time into the UTC instant it names', () => {
    expect(zonedTimeToUtc('2027-01-09', '10:00', 'Africa/Addis_Ababa').toISOString()).toBe(
      '2027-01-09T07:00:00.000Z',
    );
    expect(zonedTimeToUtc('2027-01-09', '12:00', 'Europe/London').toISOString()).toBe(
      '2027-01-09T12:00:00.000Z',
    );
    expect(zonedTimeToUtc('2027-01-09', '12:00', 'America/New_York').toISOString()).toBe(
      '2027-01-09T17:00:00.000Z',
    );
  });

  it('follows daylight saving in zones that use it', () => {
    expect(zonedTimeToUtc('2027-07-01', '12:00', 'Europe/London').toISOString()).toBe(
      '2027-07-01T11:00:00.000Z',
    );
    expect(zonedTimeToUtc('2027-07-01', '12:00', 'America/New_York').toISOString()).toBe(
      '2027-07-01T16:00:00.000Z',
    );
  });

  it('handles midnight, including when it falls on the previous day in UTC', () => {
    expect(zonedTimeToUtc('2027-01-09', '00:00', 'Africa/Addis_Ababa').toISOString()).toBe(
      '2027-01-08T21:00:00.000Z',
    );
  });

  it('accepts a real leap day', () => {
    expect(zonedTimeToUtc('2028-02-29', '10:00', 'UTC').toISOString()).toBe(
      '2028-02-29T10:00:00.000Z',
    );
  });

  it('rejects calendar dates that do not exist', () => {
    expect(() => zonedTimeToUtc('2027-02-29', '10:00', 'UTC')).toThrow(/not a real calendar date/);
    expect(() => zonedTimeToUtc('2027-04-31', '10:00', 'UTC')).toThrow(/not a real calendar date/);
    expect(() => zonedTimeToUtc('2027-13-01', '10:00', 'UTC')).toThrow(/not a real calendar date/);
    expect(() => zonedTimeToUtc('2027-00-10', '10:00', 'UTC')).toThrow(/not a real calendar date/);
  });

  it('rejects an unknown time zone', () => {
    expect(() => zonedTimeToUtc('2027-01-09', '10:00', 'Mars/Olympus')).toThrow(RangeError);
  });
});
