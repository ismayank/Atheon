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
    const bench = await db.client.exercise.findFirstOrThrow({
      where: { name: 'Bench press' },
    });
    for (const [userId, at] of logs) {
      await db.client.workoutSession.create({
        data: {
          userId,
          completedAt: new Date(at),
          status: 'COMPLETED',
          exercises: {
            create: {
              exerciseId: bench.id,
              exerciseName: bench.name,
              order: 1,
              sets: {
                create: [
                  { setNumber: 1, weightKg: 12.25, reps: 2, isCompleted: true },
                  { setNumber: 2, reps: 8, isCompleted: true },
                  { setNumber: 3, weightKg: 888, reps: 10, isCompleted: false },
                ],
              },
            },
          },
        },
      });
    }
    expect(await reports.weekly(a.id, '2026-01-08')).toMatchObject({
      startDate: '2026-01-02',
      endDate: '2026-01-08',
      hydration: { entries: 2, amountMl: 500 },
      recovery: { recordedDays: 0, averageSleepMinutes: null },
      dailyTargets: null,
      workouts: {
        completed: 2,
        completedSets: 4,
        volumeKg: 49,
        endDateVolumeKg: 24.5,
        byMuscle: [{ muscle: 'CHEST', sets: 4, volume: 49 }],
      },
    });
    expect(await reports.daily(a.id, '2026-01-08')).toMatchObject({
      hydration: { entries: 1, amountMl: 300 },
      workouts: { completed: 1, completedSets: 2, volumeKg: 24.5 },
    });
  });
});
