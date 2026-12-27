import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { disposableDatabase } from '../../test/disposable-database.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  ActivityDto,
  BodyMetricDto,
  HydrationDto,
  RecoveryDto,
} from './wellness.dto.js';
import { WellnessService } from './wellness.service.js';
import { DailyQuestsService } from './daily-quests.service.js';

describe('wellness with disposable PostgreSQL', () => {
  let database: Awaited<ReturnType<typeof disposableDatabase>>;
  let service: WellnessService;
  let alice: string;
  let bob: string;
  const date = '2026-11-01';

  beforeAll(async () => {
    database = await disposableDatabase();
    service = new WellnessService(database.client as PrismaService);
    alice = (
      await database.client.user.create({
        data: {
          email: 'alice@example.invalid',
          settings: { create: { timezone: 'America/New_York' } },
        },
      })
    ).id;
    bob = (
      await database.client.user.create({
        data: { email: 'bob@example.invalid' },
      })
    ).id;
  }, 90000);
  afterAll(async () => {
    await database?.close();
  }, 30000);

  it('shares daily completions across sessions, awards once and rolls over at account midnight', async () => {
    const first = new DailyQuestsService(database.client as PrismaService);
    const second = new DailyQuestsService(database.client as PrismaService);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-02T04:59:00Z')); // Still Nov 1 in New York.
      const today = (await first.read(alice)).date;
      expect(today).toBe('2026-11-01');
      const claims = await Promise.all([first, second].map(device => device.complete(alice, today, 'log_water')));
      expect(claims.filter(r => r.awarded)).toHaveLength(1);
      expect(await second.read(alice)).toMatchObject({ xp: 25, coins: 10, quests: expect.arrayContaining([{ kind: 'log_water', title: 'Log hydration', xp: 25, coins: 10, done: true }]) });
      expect(await first.read(bob)).toMatchObject({ xp: 0, coins: 0, date: '2026-11-02' });
      vi.setSystemTime(new Date('2026-11-02T05:00:00Z'));
      const tomorrow = await second.read(alice);
      expect(tomorrow.quests.every(q => !q.done)).toBe(true);
      expect(tomorrow.xp).toBe(25);
      await expect(first.complete(alice, today, 'log_water')).rejects.toThrow('quest day changed');
      await expect(first.complete(alice, tomorrow.date, 'invented')).rejects.toThrow('Unknown daily quest');
      await second.complete(alice, tomorrow.date, 'log_water');
      expect(await first.read(alice)).toMatchObject({ xp: 50, coins: 20 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('bridges a rest day across sessions, resets after a missed day and retains the earned streak badge', async () => {
    const user = await database.client.user.create({ data: { email: 'streak@example.invalid' } });
    const quests = new DailyQuestsService(database.client as PrismaService);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      for (const day of ['01', '02', '03', '04', '05', '06']) {
        const date = `2026-11-${day}`;
        vi.setSystemTime(new Date(`${date}T12:00:00Z`));
        if (day === '03') {
          expect(await quests.setRestDay(user.id, date, true)).toMatchObject({ restDayActive: true, streakDays: 2, xp: 50 });
          expect(await quests.setRestDay(user.id, date, false)).toMatchObject({ restDayActive: false });
          await quests.setRestDay(user.id, date, true);
        } else await quests.complete(user.id, date, 'log_water');
      }
      expect(await quests.read(user.id)).toMatchObject({ streakDays: 5, longestStreak: 5, restDayActive: false, xp: 125 });
      vi.setSystemTime(new Date('2026-11-08T12:00Z'));
      expect(await quests.read(user.id)).toMatchObject({ streakDays: 0, longestStreak: 5 });
      await expect(quests.setRestDay(user.id, '2026-11-07', true)).rejects.toThrow('quest day changed');
    } finally { vi.useRealTimers(); }
  });

  it('commits quick water and its existing bonus together, paying the daily quest only once', async () => {
    const user = await database.client.user.create({ data: { email: 'quick@example.invalid' } });
    const quests = new DailyQuestsService(database.client as PrismaService);
    await service.logHydration(user.id, { amountMl: 250, quickAdd: true });
    await service.logHydration(user.id, { amountMl: 250, quickAdd: true });
    await expect(service.logHydration(user.id, { amountMl: 1, quickAdd: true })).rejects.toThrow('250 mL');
    const daily = await quests.read(user.id);
    expect(daily).toMatchObject({ xp: 45, coins: 20, streakDays: 1 });
    expect(daily.quests.find(quest => quest.kind === 'log_water')?.done).toBe(true);
    expect(await service.hydrationDaily(user.id)).toMatchObject({ totalMl: 500 });
  });

  it('replaces same-day activity without counting twice or transferring source to missing values', async () => {
    await service.syncActivity(bob, { date, steps: 1, source: 'manual' });
    expect(await service.activityDaily(alice, date)).toEqual({
      date,
      activity: null,
    });
    const first = await service.syncActivity(alice, {
      recordedAt: '2026-11-02T04:45:00Z',
      steps: 500,
      activeCalories: 32,
      source: 'healthkit',
    });
    const second = await service.syncActivity(alice, {
      date,
      steps: 0,
      source: 'pedometer',
    });
    expect(second).toMatchObject({
      id: first.id,
      date,
      steps: 0,
      activeCalories: null,
      source: 'pedometer',
    });
    expect((await service.activityDaily(bob, date)).activity).toMatchObject({
      steps: 1,
      source: 'manual',
    });
    await expect(
      service.syncActivity(alice, { date, source: 'manual' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('counts only owned water logs during the full 25-hour local day and pages matching records', async () => {
    const write = (userId: string, amountMl: number, recordedAt: string) =>
      service.logHydration(userId, { amountMl, recordedAt });
    await write(alice, 100, '2026-11-01T03:59:59Z');
    await write(alice, 250, '2026-11-01T04:00:00Z');
    await write(alice, 150, '2026-11-02T04:59:59Z');
    await write(alice, 100, '2026-11-02T05:00:00Z');
    await write(bob, 1000, '2026-11-01T04:00:00Z');
    expect(await service.hydrationDaily(alice, date)).toEqual({
      date,
      totalMl: 400,
      count: 2,
      sources: [{ source: 'manual', totalMl: 400, count: 2 }],
    });
    expect(
      await service.hydrationHistory(alice, {
        from: date,
        to: date,
        limit: 1,
        offset: 1,
      }),
    ).toMatchObject([{ amountMl: 250, source: 'manual' }]);
    expect(await service.hydrationDaily(alice, '2026-10-29')).toMatchObject({
      totalMl: null,
      count: 0,
    });
  });

  it('retrieves recorded sleep/check-ins by local date, not receipt time', async () => {
    await service.checkIn(alice, {
      date,
      sleepMinutes: 440,
      source: 'health-connect',
    });
    await service.checkIn(alice, { date, sleepMinutes: 420, soreness: 0 });
    await service.checkIn(bob, { date, soreness: 7 });
    await service.checkIn(alice, { date: '2026-11-02', soreness: 2 });
    expect(
      await service.recoveryHistory(alice, { from: date, to: date }),
    ).toMatchObject([
      { userId: alice, date, sleepMinutes: 420, soreness: 0, source: 'manual' },
    ]);
    await service.checkIn(alice, { date, soreness: 5 });
    await service.checkIn(alice, { date, sleepMinutes: 480, source: 'healthkit' });
    expect(await service.recoveryHistory(alice, { from: date, to: date }))
      .toMatchObject([{ sleepMinutes: 480, soreness: 5 }]);
    await expect(service.checkIn(alice, { date })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('subtracts across recent logs and resets only the owned local day', async () => {
    const day = '2026-11-04';
    const write = (user: string, at: string, amountMl: number) =>
      service.logHydration(user, { amountMl, recordedAt: at });
    await write(alice, '2026-11-04T04:59:59Z', 80);
    await write(alice, '2026-11-04T05:00:00Z', 400);
    await write(alice, '2026-11-05T04:59:59Z', 100);
    await write(bob, '2026-11-04T15:00:00Z', 500);
    await service.correctWater(alice, { date: day, action: 'subtract', amountMl: 250 });
    expect(await service.hydrationDaily(alice, day)).toMatchObject({ totalMl: 250, count: 1 });
    await service.correctWater(alice, { date: day, action: 'reset' });
    await service.correctWater(alice, { date: day, action: 'subtract', amountMl: 500 });
    expect(await service.hydrationDaily(alice, day)).toMatchObject({ totalMl: null });
    expect(await service.hydrationDaily(alice, '2026-11-03')).toMatchObject({ totalMl: 80 });
    expect(await service.hydrationDaily(bob, day)).toMatchObject({ totalMl: 500 });
  });

  it('preserves body measurements and unknown provenance on historical records', async () => {
    await database.client.bodyMetric.create({
      data: {
        userId: alice,
        waistCm: 80,
        recordedAt: new Date('2026-11-01T05:00:00Z'),
      },
    });
    await service.logBodyMetric(alice, {
      weightKg: 68.75,
      recordedAt: '2026-11-02T02:00:00Z',
    });
    await service.logBodyMetric(bob, {
      weightKg: 50,
      recordedAt: '2026-11-02T02:00:00Z',
    });
    expect(
      await service.bodyHistory(alice, { from: date, to: date }),
    ).toMatchObject([
      { weightKg: 68.75, source: 'manual' },
      { waistCm: 80, source: null },
    ]);
    await expect(
      service.logBodyMetric(alice, { notes: 'no observations' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.bodyHistory(alice, { from: '2026-11-03', to: date }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('wellness input boundaries', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  it.each([
    [HydrationDto, { userId: 'another-user', amountMl: 250 }],
    [HydrationDto, { amountMl: -10 }],
    [ActivityDto, { steps: 123, source: 'fixture' }],
    [ActivityDto, { steps: 0.5, source: 'manual' }],
    [RecoveryDto, { sleepMinutes: 1500 }],
    [BodyMetricDto, { weightKg: 60, recordedAt: '2026-11-01T03:00:00' }],
  ] as const)('rejects invalid %p payload %j', async (metatype, body) => {
    await expect(
      pipe.transform(body, { type: 'body', metatype }),
    ).rejects.toThrow(BadRequestException);
  });
});
