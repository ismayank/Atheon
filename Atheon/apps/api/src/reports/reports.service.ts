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
    ] = await this.db.$transaction(
      [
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
        this.db.$queryRaw<
          { muscle: string; volume: number; dayVolume: number; sets: number }[]
        >`
        SELECT x."primaryMuscleGroup" AS muscle,
               COALESCE(SUM(t.reps * t."weightKg"), 0)::float8 AS volume,
               COALESCE(SUM(t.reps * t."weightKg") FILTER (WHERE s."completedAt" >= ${last.start}), 0)::float8 AS "dayVolume",
               COUNT(*)::int AS sets
        FROM workout_sessions s
        JOIN workout_session_exercises e ON e."workoutSessionId" = s.id
        JOIN exercises x ON x.id = e."exerciseId"
        JOIN workout_sets t ON t."workoutSessionExerciseId" = e.id AND t."isCompleted"
        WHERE s."userId" = ${userId}::uuid AND s.status = 'COMPLETED'
          AND s."completedAt" >= ${first.start} AND s."completedAt" < ${last.end}
        GROUP BY x."primaryMuscleGroup" ORDER BY x."primaryMuscleGroup"`,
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
      ],
      { isolationLevel: 'RepeatableRead' },
    );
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
        endDateVolumeKg:
          Math.round(
            volume.reduce((sum, row) => sum + row.dayVolume, 0) * 100,
          ) / 100,
        completedSets: volume.reduce((sum, row) => sum + row.sets, 0),
        byMuscle: volume,
        durationSeconds: workouts._sum.durationSeconds,
        volumeKg:
          Math.round(volume.reduce((sum, row) => sum + row.volume, 0) * 100) /
          100,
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
