import type { MuscleGroup, WorkoutExerciseItem } from '../data/mock-data';

export interface TrainingSession {
  id: string;
  name: string | null;
  startedAt: string;
  completedAt: string | null;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  exercises: {
    id: string; exerciseName: string; exercise: { primaryMuscleGroup: string }; nextWeightKg: string | null;
    sets: { id: string; weightKg: string | null; reps: number | null; isCompleted: boolean }[];
  }[];
}

export interface WeeklyReport {
  startDate: string; endDate: string; timezone: string;
  workouts: { completed: number; completedSets: number; volumeKg: number; endDateVolumeKg: number; durationSeconds: number | null;
    byMuscle: { muscle: string; volume: number; sets: number }[] };
  activity: { steps: number | null };
  recovery: { averageSleepMinutes: number | null };
  hydration: { amountMl: number | null };
  nutrition: { calories: number | null };
}

export const muscleCode = { Chest: 'CHEST', Back: 'BACK', Shoulders: 'SHOULDERS', Arms: 'BICEPS', Legs: 'QUADRICEPS' } as const;
const labels: Record<string, string> = {
  CHEST: 'Chest', BACK: 'Back', SHOULDERS: 'Shoulders', BICEPS: 'Biceps', TRICEPS: 'Triceps', FOREARMS: 'Forearms',
  ABS: 'Abs', QUADRICEPS: 'Quadriceps', HAMSTRINGS: 'Hamstrings', GLUTES: 'Glutes', CALVES: 'Calves', FULL_BODY: 'Full body',
};

export function fromSession(session: TrainingSession | null): WorkoutExerciseItem[] {
  return session?.exercises.map(ex => ({
    id: ex.id, name: ex.exerciseName, muscle: (labels[ex.exercise.primaryMuscleGroup] ?? ex.exercise.primaryMuscleGroup),
    targetSets: ex.sets.length, nextWeightKg: ex.nextWeightKg === null ? null : Number(ex.nextWeightKg),
    sets: ex.sets.filter(s => s.reps !== null).map(s => ({ id: s.id, weightKg: Number(s.weightKg ?? 0), reps: s.reps!, done: s.isCompleted, weighted: s.weightKg !== null })),
  })) ?? [];
}

export function summarizeWeek(r: WeeklyReport) {
  const w = r.workouts;
  const metrics = [`${w.completed} completed workouts`, `${w.completedSets} completed sets`, `${w.volumeKg} kg lifted`];
  if (r.activity.steps !== null) metrics.push(`${r.activity.steps} recorded steps`);
  if (r.nutrition.calories !== null) metrics.push(`${r.nutrition.calories} logged kcal`);
  if (r.hydration.amountMl !== null) metrics.push(`${r.hydration.amountMl} mL logged water`);
  if (r.recovery.averageSleepMinutes !== null) metrics.push(`${Math.round(r.recovery.averageSleepMinutes)} min average recorded sleep`);
  return `${r.startDate} to ${r.endDate} (${r.timezone}): ${metrics.join(', ')}.`;
}

export function muscleSplit(report: WeeklyReport | null) {
  const workouts = report?.workouts;
  return workouts?.byMuscle.map(m => ({ label: labels[m.muscle] ?? m.muscle, pct: Math.round(100 * m.sets / workouts.completedSets) })) ?? [];
}

export type NewExercise = (name: string, muscle: MuscleGroup, initialSet?: { weightKg: number; reps: number; done?: boolean }) => Promise<boolean>;
