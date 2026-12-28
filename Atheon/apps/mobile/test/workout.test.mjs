import assert from 'node:assert/strict';
import test from 'node:test';
import { WorkoutStore } from '../src/services/workout-store.ts';
import { fromSession, summarizeWeek, muscleSplit } from '../src/services/workout.ts';
import { adjustWeight, weightInKg, weightInput } from '../src/services/display-units.ts';

test('edits and steps in the selected workout units but submits kilograms at API precision', () => {
  const field = weightInput(20.25, 'IMPERIAL');
  assert.equal(field.weight, '44.64');
  assert.equal(weightInKg(field), 20.25);
  assert.equal(weightInKg({ ...field, weight: '50' }), 22.68);
  assert.equal(weightInKg({ ...field, weight: '' }), null);
  assert.equal(weightInKg({ ...field, weight: '-2' }), null);
  assert.equal(adjustWeight(20, 2.5, 'IMPERIAL'), 21.13);
  assert.equal(adjustWeight(20, 2.5, 'METRIC'), 22.5);
});

test('rehydrates real set IDs and decimal targets; summaries use historical totals, not draft sets', () => {
  const exercises = fromSession({ exercises: [{ id: 'entry', exerciseName: 'Press', exercise: { primaryMuscleGroup: 'CHEST' }, nextWeightKg: '32.75',
    sets: [{ id: 'set', reps: 4, weightKg: '20.25', isCompleted: false }] }] });
  assert.equal(exercises[0].nextWeightKg, 32.75);
  assert.deepEqual(exercises[0].sets, [{ id: 'set', reps: 4, weightKg: 20.25, done: false, weighted: true }]);
  const report = { startDate: '2026-01-02', endDate: '2026-01-08', timezone: 'Asia/Kolkata',
    workouts: { completed: 2, completedSets: 3, volumeKg: 160, byMuscle: [{ muscle: 'CHEST', sets: 2, volume: 160 }, { muscle: 'ABS', sets: 1, volume: 0 }] },
    activity: { steps: 0 }, recovery: { averageSleepMinutes: null }, hydration: { amountMl: 500 }, nutrition: { calories: null } };
  assert.deepEqual(muscleSplit(report), [{ label: 'Chest', pct: 67 }, { label: 'Abs', pct: 33 }]);
  assert.equal(summarizeWeek(report), '2026-01-02 to 2026-01-08 (Asia/Kolkata): 2 completed workouts, 3 completed sets, 160 kg lifted, 0 recorded steps, 500 mL logged water.');
});

test('ambiguous finish failure requires reload, never claims success or repeats the write', async () => {
  let session = { id: 'active', status: 'IN_PROGRESS', exercises: [] };
  let writes = 0;
  const store = new WorkoutStore({
    current: async () => session,
    request: async () => { writes++; session = { ...session, status: 'COMPLETED' }; throw new Error('Lost connection'); },
  }, 'alice');
  await store.load();
  assert.equal(await store.finish(), false);
  assert.equal(store.snapshot().ready, false);
  assert.equal(await store.finish(), false);
  await store.load();
  assert.equal(await store.finish(), true);
  assert.equal(writes, 1);
});

test('rejects concurrent writes and isolates late completions after switching accounts', async () => {
  let resolve;
  const previous = new WorkoutStore({ current: async () => null, weekly: async () => null,
    request: () => new Promise(r => { resolve = r; }) }, 'alice');
  const close = previous.mount();
  await new Promise(r => setImmediate(r));
  const first = previous.startWorkout();
  assert.equal(await previous.startWorkout(), false);
  close();
  const next = new WorkoutStore({ current: async () => null }, 'bob');
  await next.load();
  resolve({ id: 'alice-private', status: 'IN_PROGRESS', exercises: [] });
  assert.equal(await first, false);
  assert.equal(next.snapshot().session, null);
});
