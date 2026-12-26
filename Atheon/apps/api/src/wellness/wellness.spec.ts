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
    await expect(service.checkIn(alice, { date })).rejects.toThrow(
      BadRequestException,
    );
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
