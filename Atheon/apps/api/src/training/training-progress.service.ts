import { Injectable } from '@nestjs/common';
import type { MuscleGroup } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface ExercisePerformance {
  workoutId: string;
  startedAt: Date;
  exerciseId: string;
  exerciseName: string;
  primaryMuscleGroup: MuscleGroup;
  completedSets: number;
  volumeKg: number | null;
  maxWeightKg: number | null;
  maxReps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

@Injectable()
export class TrainingProgressService {
  constructor(private readonly db: PrismaService) {}

  async progress(userId: string, days: number) {
    const asOf = new Date();
    const since = new Date(asOf);
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - days + 1);
    const performance = await this.db.$queryRaw<ExercisePerformance[]>`
      SELECT s.id AS "workoutId", s."startedAt", e."exerciseId", e."exerciseName", x."primaryMuscleGroup",
             COUNT(*)::int AS "completedSets", SUM(t.reps * t."weightKg")::float8 AS "volumeKg",
             MAX(t."weightKg")::float8 AS "maxWeightKg", MAX(t.reps) AS "maxReps",
             SUM(t."durationSeconds")::float8 AS "durationSeconds", SUM(t."distanceMeters")::float8 AS "distanceMeters"
      FROM workout_sessions s
      JOIN workout_session_exercises e ON e."workoutSessionId" = s.id
      JOIN exercises x ON x.id = e."exerciseId"
      JOIN workout_sets t ON t."workoutSessionExerciseId" = e.id AND t."isCompleted"
      WHERE s."userId" = ${userId}::uuid AND s.status = 'COMPLETED'
        AND s."startedAt" >= ${since} AND s."startedAt" <= ${asOf}
      GROUP BY s.id, e."exerciseId", e."exerciseName", x."primaryMuscleGroup"
      ORDER BY s."startedAt", s.id, e."exerciseId"`;
    const workouts = new Map<string, string>();
    const setsByPrimaryMuscle: Partial<Record<MuscleGroup, number>> = {};
    let volumeKg: number | null = null;
    for (const row of performance) {
      workouts.set(row.workoutId, row.startedAt.toISOString().slice(0, 10));
      setsByPrimaryMuscle[row.primaryMuscleGroup] =
        (setsByPrimaryMuscle[row.primaryMuscleGroup] ?? 0) + row.completedSets;
      if (row.volumeKg !== null) volumeKg = (volumeKg ?? 0) + row.volumeKg;
    }
    const sessionsByUtcDate: Record<string, number> = {};
    for (const day of workouts.values())
      sessionsByUtcDate[day] = (sessionsByUtcDate[day] ?? 0) + 1;
    return {
      since,
      asOf,
      completedWorkoutsWithSets: workouts.size,
      sessionsByUtcDate,
      setsByPrimaryMuscle,
      volumeKg: volumeKg === null ? null : Math.round(volumeKg * 100) / 100,
      performance,
    };
  }
}
