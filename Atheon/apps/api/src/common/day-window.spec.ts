import { dayWindow } from './day-window.js';

describe('local calendar boundaries', () => {
  it.each([
    ['2026-03-08', 'America/New_York', '2026-03-08T05:00:00.000Z', 23],
    ['2026-11-01', 'America/New_York', '2026-11-01T04:00:00.000Z', 25],
    ['2026-12-01', 'Asia/Kolkata', '2026-11-30T18:30:00.000Z', 24],
  ] as const)('%s in %s', (date, tz, start, hours) => {
    const window = dayWindow(date, tz);
    expect(window.start.toISOString()).toBe(start);
    expect(+window.end - +window.start).toBe(hours * 3600000);
  });
  it('rejects normalized and skipped dates', () => {
    expect(() => dayWindow('2026-02-30', null)).toThrow();
    expect(() => dayWindow('2011-12-30', 'Pacific/Apia')).toThrow();
  });
});
