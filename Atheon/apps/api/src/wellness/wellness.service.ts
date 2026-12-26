import { BadRequestException, Injectable } from '@nestjs/common';
import { dayWindow, shiftDate } from '../common/day-window.js';
import type { BodyMetric } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  ActivityDto,
  BodyMetricDto,
  HistoryQuery,
  HydrationDto,
  RecoveryDto,
} from './wellness.dto.js';

function requireMeasurement(...fields: (number | null | undefined)[]) {
  if (!fields.some((value) => value != null)) {
    throw new BadRequestException('Provide at least one measured value.');
  }
}

const sqlDate = (date: string) => new Date(`${date}T00:00:00Z`);
const withDate = <T extends { date: Date }>(row: T) => ({
  ...row,
  date: row.date.toISOString().slice(0, 10),
});
const page = ({ limit, offset }: HistoryQuery) => ({
  take: limit ?? 30,
  skip: offset ?? 0,
});
function bodyResult(row: BodyMetric) {
  const num = (v: BodyMetric['weightKg']) => v?.toNumber() ?? null;
  return {
    ...row,
    weightKg: num(row.weightKg),
    bodyFatPct: num(row.bodyFatPct),
    waistCm: num(row.waistCm),
    chestCm: num(row.chestCm),
    hipsCm: num(row.hipsCm),
  };
}

@Injectable()
export class WellnessService {
  constructor(private readonly db: PrismaService) {}

  private async timezone(userId: string) {
    const settings = await this.db.userSettings.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    return settings?.timezone ?? null;
  }

  private async snapshotKey(userId: string, date?: string, timestamp?: string) {
    const zone = await this.timezone(userId);
    const recordedAt = timestamp ? new Date(timestamp) : new Date();
    const localDate =
      date ??
      new Intl.DateTimeFormat('en-CA', {
        timeZone: zone ?? 'UTC',
        calendar: 'iso8601',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(recordedAt);
    return { date: sqlDate(dayWindow(localDate, zone).date), recordedAt };
  }

  async syncActivity(userId: string, dto: ActivityDto) {
    requireMeasurement(dto.steps, dto.activeCalories, dto.distanceMeters);
    const { date, recordedAt } = await this.snapshotKey(
      userId,
      dto.date,
      dto.recordedAt,
    );
    // Replace the whole observation so unavailable measurements never inherit another source.
    const data = {
      steps: dto.steps ?? null,
      activeCalories: dto.activeCalories ?? null,
      distanceMeters: dto.distanceMeters ?? null,
      source: dto.source,
      recordedAt,
    };
    return withDate(
      await this.db.activityDaily.upsert({
        where: { userId_date: { userId, date } },
        create: { userId, date, ...data },
        update: data,
      }),
    );
  }

  async activityDaily(userId: string, input?: string) {
    const { date } = dayWindow(input, await this.timezone(userId));
    const row = await this.db.activityDaily.findUnique({
      where: { userId_date: { userId, date: sqlDate(date) } },
    });
    return { date, activity: row && withDate(row) };
  }

  logHydration(userId: string, dto: HydrationDto) {
    return this.db.hydrationLog.create({
      data: {
        userId,
        amountMl: dto.amountMl,
        source: dto.source ?? 'manual',
        recordedAt: dto.recordedAt ? new Date(dto.recordedAt) : new Date(),
      },
    });
  }

  async hydrationDaily(userId: string, input?: string) {
    const { date, start, end } = dayWindow(input, await this.timezone(userId));
    const groups = await this.db.hydrationLog.groupBy({
      by: ['source'],
      where: { userId, recordedAt: { gte: start, lt: end } },
      orderBy: { source: 'asc' },
      _sum: { amountMl: true },
      _count: true,
    });
    const sources = groups.map((row) => ({
      source: row.source,
      totalMl: row._sum.amountMl!,
      count: row._count,
    }));
    return {
      date,
      sources,
      totalMl: sources.length
        ? sources.reduce((n, row) => n + row.totalMl, 0)
        : null,
      count: sources.reduce((n, row) => n + row.count, 0),
    };
  }

  private async range(userId: string, query: HistoryQuery, calendar: boolean) {
    if (!query.from && !query.to) return undefined;
    const zone = await this.timezone(userId);
    const from = query.from && dayWindow(query.from, zone);
    const to = query.to && dayWindow(query.to, zone);
    if (from && to && from.date > to.date)
      throw new BadRequestException('from must not follow to.');
    return {
      ...(from && { gte: calendar ? sqlDate(from.date) : from.start }),
      ...(to && { lt: calendar ? sqlDate(shiftDate(to.date, 1)) : to.end }),
    };
  }

  async hydrationHistory(userId: string, query: HistoryQuery) {
    return this.db.hydrationLog.findMany({
      where: { userId, recordedAt: await this.range(userId, query, false) },
      orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
      ...page(query),
    });
  }

  async checkIn(userId: string, dto: RecoveryDto) {
    requireMeasurement(dto.sleepMinutes, dto.soreness);
    const { date, recordedAt } = await this.snapshotKey(
      userId,
      dto.date,
      dto.recordedAt,
    );
    const data = {
      sleepMinutes: dto.sleepMinutes ?? null,
      soreness: dto.soreness ?? null,
      source: dto.source ?? 'manual',
      recordedAt,
    };
    return withDate(
      await this.db.recoveryCheckIn.upsert({
        where: { userId_date: { userId, date } },
        create: { userId, date, ...data },
        update: data,
      }),
    );
  }

  async recoveryHistory(userId: string, query: HistoryQuery) {
    const rows = await this.db.recoveryCheckIn.findMany({
      where: { userId, date: await this.range(userId, query, true) },
      orderBy: { date: 'desc' },
      ...page(query),
    });
    return rows.map(withDate);
  }

  async logBodyMetric(userId: string, dto: BodyMetricDto) {
    const { weightKg, bodyFatPct, chestCm, waistCm, hipsCm, notes } = dto;
    requireMeasurement(weightKg, bodyFatPct, chestCm, waistCm, hipsCm);
    return bodyResult(
      await this.db.bodyMetric.create({
        data: {
          userId,
          weightKg,
          bodyFatPct,
          chestCm,
          waistCm,
          hipsCm,
          notes,
          source: dto.source ?? 'manual',
          recordedAt: dto.recordedAt ? new Date(dto.recordedAt) : new Date(),
        },
      }),
    );
  }

  async bodyHistory(userId: string, query: HistoryQuery) {
    const rows = await this.db.bodyMetric.findMany({
      where: { userId, recordedAt: await this.range(userId, query, false) },
      orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
      ...page(query),
    });
    return rows.map(bodyResult);
  }
}
