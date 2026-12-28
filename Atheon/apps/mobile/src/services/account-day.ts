const formatters = new Map<string, Intl.DateTimeFormat>();

export function accountDate(timezone: string | null, now = Date.now()) {
  const zone = timezone || 'UTC';
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone, calendar: 'iso8601', numberingSystem: 'latn',
      year: 'numeric', month: '2-digit', day: '2-digit',
    });
    formatters.set(zone, formatter);
  }
  return formatter.format(now);
}

/** Find the next account midnight even across DST and non-hour offset changes. */
export function nextAccountDay(timezone: string | null, now = Date.now()) {
  const date = accountDate(timezone, now);
  let lo = now + 1, hi = now + 48 * 3600000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (accountDate(timezone, mid) === date) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
