export const exerciseTypes = ['STRENGTH', 'CARDIO', 'FLEXIBILITY', 'MOBILITY', 'BALANCE', 'OTHER'] as const;
export const muscleGroups = ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'ABS', 'QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES', 'FULL_BODY'] as const;
export type Exercise = {
  id: string; name: string; type: string; primaryMuscleGroup: string;
  equipment: string[]; description: string | null; instructions: string[]; isCustom: boolean;
};
export type PlanEntry = {
  id: string; exercise: Exercise; notes: string | null; targetSets: number | null;
  targetRepsMin: number | null; targetRepsMax: number | null; restSeconds: number | null;
};
export type Plan = { id: string; name: string; description: string | null; exercises: PlanEntry[] };
export type LoggedSet = {
  id: string; setNumber: number; reps: number | null; weightKg: string | number | null;
  durationSeconds: number | null; distanceMeters: string | number | null; notes: string | null;
};
export type SessionEntry = { id: string; exerciseName: string; notes: string | null; sets: LoggedSet[] };
export type Workout = {
  id: string; name: string | null; startedAt: string; status: string; durationSeconds: number | null;
  exercises: SessionEntry[];
};
export type Performance = {
  workoutId: string; startedAt: string; exerciseId: string; exerciseName: string; completedSets: number;
  volumeKg: number | null; maxWeightKg: number | null; maxReps: number | null;
  durationSeconds: number | null; distanceMeters: number | null;
};
export type Progress = {
  completedWorkoutsWithSets: number; volumeKg: number | null;
  setsByPrimaryMuscle: Record<string, number>; performance: Performance[];
};

export const pretty = (value: string) => value.toLowerCase().replace(/_/g, ' ');
export const jsonBody = (method: string, body: object): RequestInit => ({ method, body: JSON.stringify(body) });
export const pageSize = 10;
export function pagePath(path: string, page: number, filters: Record<string, string> = {}) {
  const query = Object.entries(filters).filter(([, value]) => value.trim())
    .map(([key, value]) => `${key}=${encodeURIComponent(value.trim())}`);
  return `${path}?${[...query, `limit=${pageSize}`, `offset=${pageSize * page}`].join('&')}`;
}

export function numericInput(raw: string, label: string, min: number, max: number, decimal = false) {
  const value = raw.trim();
  if (!value) return undefined;
  if (!(decimal ? /^\d+(\.\d{1,2})?$/ : /^\d+$/).test(value) || +value < min || +value > max) {
    throw new Error(`${label}: enter ${decimal ? 'a number (up to two decimal places)' : 'a whole number'} from ${min} to ${max}.`);
  }
  return Number(value);
}
export type MetricDraft = { reps: string; weightKg: string; durationSeconds: string; distanceMeters: string; notes: string };
export function setPayload(sessionExerciseId: string, draft: MetricDraft) {
  const reps = numericInput(draft.reps, 'Reps', 1, 10000);
  const durationSeconds = numericInput(draft.durationSeconds, 'Seconds', 1, 604800);
  const distanceMeters = numericInput(draft.distanceMeters, 'Distance', 0.01, 99999999.99, true);
  const weightKg = numericInput(draft.weightKg, 'Weight', 0, 99999.99, true);
  if (!reps && !durationSeconds && !distanceMeters) throw new Error('Enter reps, duration or distance to log a set.');
  return { sessionExerciseId, reps, weightKg, durationSeconds, distanceMeters, notes: draft.notes.trim() || undefined };
}
export function summarizeSet(set: LoggedSet) {
  return [
    set.reps != null && `${set.reps} reps`, set.weightKg != null && `${set.weightKg} kg`,
    set.durationSeconds != null && `${set.durationSeconds} s`, set.distanceMeters != null && `${set.distanceMeters} m`,
    set.notes,
  ].filter(Boolean).join(' · ');
}
