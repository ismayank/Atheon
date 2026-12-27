import assert from 'node:assert/strict';
import test from 'node:test';
import { wellnessDay } from '../src/services/wellness-day.ts';
import { accountDate, nextAccountDay } from '../src/services/account-day.ts';
import { displayValue, formatMeasure, measurementField, metricValue } from '../src/services/display-units.ts';
import { sleepMinutesForDay } from '../src/services/sensor-sleep.ts';
import { deviceConsent, captureGate } from '../src/services/device-consent.ts';

test('account midnight follows DST rather than a 24-hour timer or the device date', () => {
  const start = Date.parse('2026-11-01T04:00:00Z');
  const midnight = nextAccountDay('America/New_York', start);
  assert.equal(midnight - start, 25 * 3600000);
  assert.equal(accountDate('America/New_York', midnight - 1), '2026-11-01');
  assert.equal(accountDate('America/New_York', midnight), '2026-11-02');
  assert.equal(accountDate(null, midnight - 1), '2026-11-02');
});

test('confirmed device steps are the baseline for sequential manual edits; missing sensor fields are not invented', async () => {
  const calls = [], day = '2026-12-27';
  const api = {
    getDailyActivity: async () => ({ activity: null }), getDailyHydration: async () => ({ totalMl: 0 }),
    getRecoveryHistory: async (_token, date) => { assert.equal(date, day); return []; },
    syncActivity: async (_token, data) => { calls.push(data); }, logRecovery: async (_token, data) => { calls.push(data); },
  };
  const store = wellnessDay(api, 'alice', day, () => true);
  await store.reloadWellness();
  await store.setHealthSummary({ source: 'healthkit', steps: 2250, activeCalories: null, sleepMinutes: 450 });
  await Promise.all([store.addSteps(500), store.addSteps(-100)]);
  assert.deepEqual(calls, [
    { date: day, source: 'healthkit', steps: 2250, activeCalories: null },
    { date: day, source: 'healthkit', sleepMinutes: 450 },
    { date: day, source: 'manual', steps: 2750 }, { date: day, source: 'manual', steps: 2650 },
  ]);
  assert.equal(store.get().steps, 2650);
  assert.equal(store.get().sleepHours, 7.5);
});

test('hydration corrections survive reload, and failed or expired-day writes do not change totals', async () => {
  let total = 350, current = true, fail = false;
  const api = {
    getDailyActivity: async () => ({ activity: null }), getDailyHydration: async () => ({ totalMl: total }),
    getRecoveryHistory: async () => [], correctWater: async (_token, date, ml) => {
      assert.equal(date, '2026-01-01'); total = ml === undefined ? 0 : Math.max(0, total - ml);
      return { totalMl: total };
    }, logHydration: async (_token, ml) => { if (fail) throw Error('Offline'); total += ml; },
  };
  const create = () => wellnessDay(api, 'alice', '2026-01-01', () => current);
  const first = create(); await first.reloadWellness(); await first.addWaterMl(-250);
  const next = create(); await next.reloadWellness(); assert.equal(next.get().waterL, 0.1);
  await next.resetWater(); assert.equal(total, 0);
  fail = true; assert.equal(await next.addWaterMl(250), false); assert.equal(next.get().wellnessError, 'Offline');
  assert.equal(next.get().waterL, 0);
  current = false; fail = false; assert.equal(await next.addWaterMl(250), false); assert.equal(total, 0);
});

test('microphone off survives relaunch, and revocation invalidates an in-flight recording permission prompt', async () => {
  const db = new Map();
  const storage = { getItem: async (k, fallback) => db.get(k) ?? fallback, setItemStrict: async (k,v) => db.set(k,v) };
  const prefs = deviceConsent('alice', storage), gate = captureGate();
  assert.equal(gate.begin(), null);
  await prefs.set('micEnabled', true);
  gate.allow(prefs.get().micEnabled);
  const pending = gate.begin();
  await prefs.set('micEnabled', false);
  gate.allow(prefs.get().micEnabled);
  assert.equal(gate.begin(), null);
  gate.allow(true); assert.equal(pending(), false);
  const reopened = deviceConsent('alice', storage);
  await reopened.load(); assert.equal(reopened.get().micEnabled, false);
  await reopened.set('micEnabled', true);
  const bob = deviceConsent('bob', storage); await bob.load(); assert.equal(bob.get().micEnabled, false);
});

test('imperial conversions use canonical measurements without relabeling metric values', () => {
  assert.equal(formatMeasure(1609.344, 'distance', 'IMPERIAL'), '1 mi');
  assert.equal(formatMeasure(2.54, 'length', 'IMPERIAL'), '1 in');
  assert.equal(formatMeasure(0.45359237, 'weight', 'IMPERIAL'), '1 lb');
  assert.equal(formatMeasure(250, 'water', 'IMPERIAL'), '8.45 fl oz');
  assert.equal(formatMeasure(3250, 'water', 'METRIC'), '3.25 L');
  for (const kind of ['weight', 'length', 'water', 'distance']) {
    for (const units of ['METRIC', 'IMPERIAL']) {
      assert.ok(Math.abs(metricValue(displayValue(122.45, kind, units), kind, units) - 122.45) < 1e-9);
    }
  }
});

test('sensor sleep excludes yesterday and never double-counts overlapping samples', () => {
  const h = 3600000;
  assert.equal(sleepMinutesForDay([[-2*h,h], [0,h], [1.5*h,2*h]], 0, 3*h), 90);
  assert.equal(sleepMinutesForDay([[-2*h,-h]], 0, h), null);
});

test('profile editing converts inches and pounds back to API precision without drifting unedited values', () => {
  const h = measurementField('178.25', undefined, 'length', 'IMPERIAL');
  assert.equal(h.unit, 'in'); assert.equal(h.text, '70.18'); assert.equal(h.canonical, 178.25);
  assert.equal(measurementField('178.25', h.text, 'length', 'IMPERIAL').canonical, 178.25);
  assert.equal(measurementField('178.25', '72', 'length', 'IMPERIAL').canonical, 182.88);
  assert.equal(measurementField('80', '170', 'weight', 'IMPERIAL').canonical, 77.11);
  assert.equal(measurementField('77.11', undefined, 'weight', 'METRIC').text, '77.11');
  assert.ok(Number.isNaN(measurementField('', '', 'length', 'IMPERIAL').canonical));
});
