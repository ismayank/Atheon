import { BadRequestException } from '@nestjs/common';

const DAY = 86_400_000;

function dateFormatter(timezone: string | null) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone ?? 'UTC',
    calendar: 'iso8601',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function shiftDate(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY)
    .toISOString()
    .slice(0, 10);
}

export function dayWindow(input: string | undefined, timezone: string | null) {
  const format = dateFormatter(timezone);
  const date = input ?? format.format(new Date());
  const midnight = Date.parse(`${date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(midnight) ||
    new Date(midnight).toISOString().slice(0, 10) !== date ||
    date < '1900-01-01' ||
    date > '9998-12-31'
  ) {
    throw new BadRequestException(
      'date must be a valid calendar date (YYYY-MM-DD, year 1900–9998).',
    );
  }
  // Local days are not always 24 hours; find the first UTC instant of each date.
  function boundary(target: string, guess: number) {
    let lo = guess - DAY;
    let hi = guess + DAY;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (format.format(mid) < target) lo = mid + 1;
      else hi = mid;
    }
    return new Date(lo);
  }
  const start = boundary(date, midnight);
  if (format.format(start) !== date)
    throw new BadRequestException('Date does not exist in this timezone.');
  return { date, start, end: boundary(shiftDate(date, 1), midnight + DAY) };
}
