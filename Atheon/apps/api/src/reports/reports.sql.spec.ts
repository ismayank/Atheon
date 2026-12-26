import 'reflect-metadata';
import { disposableDatabase } from '../../test/disposable-database.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService } from './reports.service.js';

describe('daily and weekly reports', () => {
  let db: Awaited<ReturnType<typeof disposableDatabase>>;
  beforeAll(async () => {
    db = await disposableDatabase();
  }, 90000);
  afterAll(async () => {
    await db?.close();
  }, 20000);

  it('aggregates only owned records and includes both ends of a seven-date local calendar window', async () => {
    const a = await db.client.user.create({
      data: {
        email: 'a@example.invalid',
        settings: { create: { timezone: 'Asia/Kolkata' } },
      },
    });
    const b = await db.client.user.create({
      data: { email: 'b@example.invalid' },
    });
    const logs = [
      [a.id, '2026-01-01T18:29:59Z', 100],
      [a.id, '2026-01-01T18:30:00Z', 200],
      [a.id, '2026-01-08T18:29:59Z', 300],
      [a.id, '2026-01-08T18:30:00Z', 400],
      [b.id, '2026-01-08T18:29:59Z', 500],
    ] as const;
    await db.client.hydrationLog.createMany({
      data: logs.map(([userId, at, amountMl]) => ({
        userId,
        recordedAt: new Date(at),
        source: 'manual',
        amountMl,
      })),
    });
    const reports = new ReportsService(db.client as PrismaService);
    expect(await reports.weekly(a.id, '2026-01-08')).toMatchObject({
      startDate: '2026-01-02',
      endDate: '2026-01-08',
      hydration: { entries: 2, amountMl: 500 },
      recovery: { recordedDays: 0, averageSleepMinutes: null },
      dailyTargets: null,
    });
    expect(await reports.daily(a.id, '2026-01-08')).toMatchObject({
      hydration: { entries: 1, amountMl: 300 },
    });
  });
});
