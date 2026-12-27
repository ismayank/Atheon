import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { trainingApi } from '@/services/api-hooks';
import { fromSession, muscleCode, muscleSplit, summarizeWeek, type NewExercise } from '@/services/workout';
import { WorkoutStore } from '@/services/workout-store';

export function useAccountWorkout(token?: string) {
  const store = useMemo(() => new WorkoutStore(trainingApi, token), [token]);
  const state = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  useEffect(() => store.mount(), [store]);
  const exercises = useMemo(() => fromSession(state.session), [state.session]);
  const addExercise: NewExercise = (name, muscle, initialSet) => store.addExercise(name, muscleCode[muscle], initialSet);
  return {
    exercises, workoutReady: state.ready, workoutBusy: state.busy, workoutError: state.error, reloadWorkout: store.load,
    workoutStartedAt: state.session?.startedAt ?? null, workoutCompletedAt: state.session?.completedAt ?? null,
    workoutDone: state.session?.status === 'COMPLETED', startWorkout: store.startWorkout,
    addExercise, addSet: store.addSet,
    toggleSetDone: (entry: string, id: string) => store.edit(entry, id),
    updateSet: (entry: string, id: string, weightKg: number, reps: number) => store.edit(entry, id, { weightKg, reps }),
    removeSet: store.removeSet, finishWorkout: store.finish, acceptOverload: store.acceptOverload,
    refreshReport: store.refreshReport, report: state.report, reportError: state.reportError,
    weeklySummary: state.report ? summarizeWeek(state.report) : null,
    totalWeeklyVolumeKg: state.report?.workouts.volumeKg ?? 0,
    todayVolumeKg: state.report?.workouts.endDateVolumeKg ?? 0,
    sessionsCount: state.report?.workouts.completed ?? 0,
    muscleSplit: muscleSplit(state.report),
  };
}
