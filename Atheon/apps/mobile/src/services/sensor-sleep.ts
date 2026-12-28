/** Sum the union of measured asleep intervals intersecting this account day. */
export function sleepMinutesForDay(intervals: [number, number][], start: number, end: number) {
  const spans = intervals.map(([a, b]) => [Math.max(a, start), Math.min(b, end)])
    .filter(([a, b]) => b > a).sort(([a], [b]) => a - b);
  if (!spans.length) return null;
  let total = 0, through = start;
  for (const [a, b] of spans) {
    total += Math.max(0, b - Math.max(through, a));
    through = Math.max(through, b);
  }
  return Math.min(1440, Math.round(total / 60000));
}
