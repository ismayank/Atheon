import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { dayWindow, shiftDate } from '../common/day-window.js';

@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService) {}

  daily(userId: string, date?: string) {
    return this.report(userId, date, 1);
  }

  weekly(userId: string, date?: string) {
    return this.report(userId, date, 7);
  }

  private async report(userId: string, date: string | undefined, days: number) {
    const settings = await this.db.userSettings.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const timezone = settings?.timezone ?? 'UTC';
    const last = dayWindow(date, timezone);
    const first =
      days === 1 ? last : dayWindow(shiftDate(last.date, 1 - days), timezone);
    const window = { gte: first.start, lt: last.end };
    const dates = {
      gte: new Date(`${first.date}T00:00:00Z`),
      lte: new Date(`${last.date}T00:00:00Z`),
    };
    const completed = {
      userId,
      completedAt: window,
      status: 'COMPLETED' as const,
    };
    const [
      nutrition,
      workouts,
      volume,
      activity,
      hydration,
      recovery,
      targets,
    ] = await this.db.$transaction([
      this.db.nutritionEntry.aggregate({
        where: { userId, consumedAt: window },
        _count: true,
        _sum: {
          calories: true,
          proteinGrams: true,
          carbsGrams: true,
          fatGrams: true,
        },
      }),
      this.db.workoutSession.aggregate({
        where: completed,
        _count: true,
        _sum: { durationSeconds: true },
      }),
      this.db.workoutSet.groupBy({
        by: ['weightKg'],
        where: {
          isCompleted: true,
          reps: { not: null },
          weightKg: { not: null },
          workoutSessionExercise: { workoutSession: completed },
        },
        _sum: { reps: true },
      }),
      this.db.activityDaily.aggregate({
        where: { userId, date: dates },
        _count: true,
        _sum: { steps: true, activeCalories: true, distanceMeters: true },
      }),
      this.db.hydrationLog.aggregate({
        where: { userId, recordedAt: window },
        _count: true,
        _sum: { amountMl: true },
      }),
      this.db.recoveryCheckIn.aggregate({
        where: { userId, date: dates },
        _count: true,
        _avg: { sleepMinutes: true, soreness: true },
      }),
      this.db.nutritionTargets.findUnique({
        where: { userId },
        select: {
          calorieTarget: true,
          proteinTarget: true,
          carbTarget: true,
          fatTarget: true,
          waterTargetMl: true,
          stepGoal: true,
        },
      }),
    ]);
    return {
      startDate: first.date,
      endDate: last.date,
      timezone,
      nutrition: {
        entries: nutrition._count,
        calories: nutrition._sum.calories?.toNumber() ?? null,
        proteinGrams: nutrition._sum.proteinGrams?.toNumber() ?? null,
        carbsGrams: nutrition._sum.carbsGrams?.toNumber() ?? null,
        fatGrams: nutrition._sum.fatGrams?.toNumber() ?? null,
      },
      workouts: {
        completed: workouts._count,
        durationSeconds: workouts._sum.durationSeconds,
        volumeKg:
          Math.round(
            volume.reduce(
              (sum, row) => sum + Number(row.weightKg) * (row._sum.reps ?? 0),
              0,
            ) * 100,
          ) / 100,
      },
      activity: { recordedDays: activity._count, ...activity._sum },
      hydration: {
        entries: hydration._count,
        amountMl: hydration._sum.amountMl,
      },
      recovery: {
        recordedDays: recovery._count,
        averageSleepMinutes: recovery._avg.sleepMinutes,
        averageSoreness: recovery._avg.soreness,
      },
      dailyTargets: targets
        ? {
            ...targets,
            proteinTarget: targets.proteinTarget?.toNumber() ?? null,
            carbTarget: targets.carbTarget?.toNumber() ?? null,
            fatTarget: targets.fatTarget?.toNumber() ?? null,
          }
        : null,
    };
  }
}
