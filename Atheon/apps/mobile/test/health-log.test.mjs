import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyEntry, catalogMeal, deviceActivity, manualMeal, recoveryEntry, shiftDay, syncMeasuredSteps } from '../src/services/health-log.ts';

const json = (value) => JSON.parse(JSON.stringify(value));
test('manual food sends whole-entry totals and omits unmeasured nutrients', () => {
  assert.deepEqual(json(manualMeal({ name: '  Lassi ', calories: '90.50', proteinGrams: '0' }, 'SNACK')),
    { mealType: 'SNACK', name: 'Lassi', calories: 90.5, proteinGrams: 0 });
  for (const calories of ['', '-5', 'NaN', '1e4', '1.999', '1000000']) {
    assert.throws(() => manualMeal({ name: 'Lassi', calories }, 'SNACK'));
  }
});
test('catalog selections send serving counts rather than manual totals', () => {
  assert.deepEqual(catalogMeal('roti', '.5', 'DINNER'), { mealType: 'DINNER', foodId: 'roti', quantity: 0.5 });
  assert.throws(() => catalogMeal('roti', '0', 'DINNER'));
});
test('missing permission, unavailable readings or invalid steps never become a syncable zero', () => {
  for (const result of [
    { state: 'denied', summary: { source: 'healthkit', steps: 123 } }, { state: 'unavailable' },
    { state: 'granted', summary: { source: 'none', steps: 123 } },
    { state: 'granted', summary: { source: 'healthkit', steps: null, activeCalories: 10 } },
    { state: 'granted', summary: { source: 'health-connect', steps: -1 } },
  ]) assert.throws(() => deviceActivity(result));
  assert.deepEqual(json(deviceActivity({ state: 'granted', summary: {
    source: 'health-connect', date: '2026-01-01', steps: 0, activeCalories: null,
  } })), { source: 'health-connect', date: '2026-01-01', steps: 0 });
});
test('one real recovery or body measurement is sufficient, including a measured zero', () => {
  assert.deepEqual(json(bodyEntry({ bodyFatPct: '0', notes: ' measured ' })), { bodyFatPct: 0, notes: 'measured' });
  assert.deepEqual(json(recoveryEntry('', '0', '')), { soreness: 0 });
  assert.throws(() => bodyEntry({ notes: 'note alone' }));
  assert.throws(() => bodyEntry({ weightKg: '0' }));
  assert.throws(() => recoveryEntry('1441', '', ''));
  assert.throws(() => recoveryEntry('450', '', '2026-02-30'));
  assert.throws(() => recoveryEntry('', '', '2026-02-28'));
});
test('sync gates the authenticated activity write on readable steps and surfaces failed writes', async () => {
  const calls = [];
  const reading = async () => ({ state: 'granted', summary: {
    date: '2026-07-31', source: 'healthkit', steps: 421, activeCalories: null,
  } });
  const save = async (path, options) => {
    calls.push([path, options.method, JSON.parse(options.body)]);
    return { date: '2026-07-31', steps: 421 };
  };
  await assert.rejects(syncMeasuredSteps(async () => ({ state: 'denied' }), save));
  assert.equal(calls.length, 0);
  assert.deepEqual(await syncMeasuredSteps(reading, save), { date: '2026-07-31', steps: 421 });
  assert.deepEqual(calls, [['/activity/sync', 'POST', { date: '2026-07-31', source: 'healthkit', steps: 421 }]]);
  await assert.rejects(syncMeasuredSteps(reading, async () => { throw new Error('Server offline'); }), /Server offline/);
});
test('browsing a local calendar day crosses month and year boundaries', () => {
  assert.equal(shiftDay('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDay('2025-12-31', 1), '2026-01-01');
});
