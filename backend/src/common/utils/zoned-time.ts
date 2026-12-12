/**
 * Converts a wall-clock date and time in a time zone into the UTC instant they refer to.
 * For example, 10:00 on 2027-01-09 in Africa/Addis_Ababa is 07:00Z.
 *
 * @throws RangeError when the date is not a real calendar date or the time zone is unknown.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute);

  // Date.UTC quietly rolls impossible dates forward (31 April becomes 1 May), so check.
  const check = new Date(wallClockAsUtc);
  const isRealDate =
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day;
  if (!isRealDate) {
    throw new RangeError(`${date} is not a real calendar date`);
  }

  // Shift the wall clock by the zone's offset, then measure the offset again at the answer,
  // because it can differ on either side of a daylight-saving change.
  const firstGuess = wallClockAsUtc - zoneOffsetMs(wallClockAsUtc, timeZone);
  return new Date(wallClockAsUtc - zoneOffsetMs(firstGuess, timeZone));
}

/** How many milliseconds the zone's wall clock is ahead of UTC at the given instant. */
function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(utcMs));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  const wallClockAsUtc = Date.UTC(
    read('year'),
    read('month') - 1,
    read('day'),
    read('hour'),
    read('minute'),
  );
  return wallClockAsUtc - utcMs;
}
