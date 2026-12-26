import assert from 'node:assert/strict';
import test from 'node:test';
import { pagePath, setPayload, summarizeSet } from '../src/services/training.ts';

const blank = { reps: '', weightKg: '', durationSeconds: '', distanceMeters: '', notes: '' };
test('target the session entry (even for repeated exercises) and preserve zero load', () => {
  const data = setPayload('second-entry', { ...blank, reps: '8', weightKg: '0', notes: ' steady ' });
  assert.deepEqual(JSON.parse(JSON.stringify(data)), { sessionExerciseId: 'second-entry', reps: 8, weightKg: 0, notes: 'steady' });
});
test('allow cardio without reps or weight, reject empty, imprecise and invalid measurements', () => {
  const cardio = setPayload('run', { ...blank, durationSeconds: '60', distanceMeters: '240.25' });
  assert.equal(cardio.durationSeconds, 60);
  assert.equal(cardio.distanceMeters, 240.25);
  for (const invalid of [{ weightKg: '50' }, { reps: '2.5' }, { reps: '2', weightKg: '-1' }, { distanceMeters: '0.001' }, { durationSeconds: '0' }]) {
    assert.throws(() => setPayload('entry', { ...blank, ...invalid }));
  }
});
test('catalog pages encode search and filters; session summaries retain mixed recorded units', () => {
  assert.equal(pagePath('/exercises', 1, { q: ' A&B ', type: 'CARDIO', equipment: '' }), '/exercises?q=A%26B&type=CARDIO&limit=10&offset=10');
  assert.equal(summarizeSet({ reps: null, weightKg: null, durationSeconds: 30, distanceMeters: '20.25', notes: 'cooldown' }), '30 s · 20.25 m · cooldown');
});
