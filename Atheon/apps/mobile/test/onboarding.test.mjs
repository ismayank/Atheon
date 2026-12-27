import assert from 'node:assert/strict';
import test from 'node:test';
import { GOAL_PRESETS } from '../src/data/mock-data.ts';
import { cleanSettings, defaultSettings, draftKey, gatedScreen, onboardingClient, restoreDraft, setupRoute, targetsFrom } from '../src/services/onboarding.ts';
import { onboardingSession } from '../src/services/onboarding-session.ts';

const fresh = { goal: null, completed: false, settings: defaultSettings, targets: null };
const presets = Object.fromEntries(Object.entries(GOAL_PRESETS).map(([k, v]) => [k, targetsFrom(v)]));
const restore = (snapshot, saved) => restoreDraft(snapshot, saved, presets);
function fixture() {
  const drafts = new Map(), accounts = new Map(), calls = [];
  let fail = '', unconfirmed = false;
  const api = onboardingClient(async (path, { method, headers, body }) => {
    const id = headers.Authorization.replace('Bearer ', '');
    calls.push({ path, method, headers, body });
    if (method === fail) throw new Error('Test transport unavailable');
    if (method === 'PUT' && !unconfirmed) accounts.set(id, { ...JSON.parse(body), completed: true });
    if (method === 'PATCH') accounts.set(id, { ...accounts.get(id), targets: { ...accounts.get(id).targets, ...JSON.parse(body) } });
    return accounts.get(id) ?? fresh;
  });
  const start = (id) => onboardingSession({
    initial: restore(fresh, null), presets, restore,
    read: () => api.read(id), save: (input) => api.save(id, input),
    updateWaterGoal: litres => api.updateWaterGoal(id, litres),
    readDraft: async () => drafts.get(draftKey(id)) ?? null,
    writeDraft: async (draft) => { drafts.set(draftKey(id), structuredClone(draft)); },
    clearDraft: async () => { drafts.delete(draftKey(id)); },
  });
  return { start, calls, accounts, drafts, fail: (value) => { fail = value; }, unconfirmed: (value) => { unconfirmed = value; } };
}

test('hydration edits persist only the water goal and do not publish a failed save', async () => {
  const f = fixture(), first = f.start('alice');
  await first.load(); await first.finish();
  const previous = first.get().draft.targets.waterGoalL;
  f.fail('PATCH'); assert.equal(await first.saveWaterGoal(3.25), false);
  assert.equal(first.get().draft.targets.waterGoalL, previous);
  f.fail(''); assert.equal(await first.saveWaterGoal(3.25), true);
  assert.deepEqual(JSON.parse(f.calls.at(-1).body), { waterGoalL: 3.25 });
  const next = f.start('alice'); await next.load(); assert.equal(next.get().draft.targets.waterGoalL, 3.25);
});

test('resume an incomplete wizard by account, atomically save all fields, then skip on another installation', async () => {
  const f = fixture(), first = f.start('alice');
  await first.load();
  first.setGoal('cutting');
  first.edit({ step: 'preferences', settings: { ...defaultSettings, timezone: 'Asia/Kolkata', dietaryPreferences: [' Vegan ', 'Vegan'], availableEquipment: ['DUMBBELL'], unitSystem: 'IMPERIAL', allergies: ['Peanuts'] } });
  first.edit({ step: 'targets', targets: { ...first.get().draft.targets, kcal: 2175, waterGoalL: 2.75 } });
  await new Promise(setImmediate);
  const bob = f.start('bob'), relaunched = f.start('alice');
  await Promise.all([bob.load(), relaunched.load()]);
  assert.equal(bob.get().draft.step, 'goal');
  assert.deepEqual(relaunched.get().draft, first.get().draft);
  assert.equal(await relaunched.finish(), true);
  assert.deepEqual(f.calls.at(-1), {
    method: 'PUT', path: '/onboarding', headers: { Authorization: 'Bearer alice' },
    body: JSON.stringify({ goal: 'cutting', settings: { ...defaultSettings, timezone: 'Asia/Kolkata', dietaryPreferences: ['Vegan'], availableEquipment: ['DUMBBELL'], unitSystem: 'IMPERIAL', allergies: ['Peanuts'] }, targets: { ...presets.cutting, kcal: 2175, waterGoalL: 2.75 } }),
  });
  assert.equal(f.drafts.has(draftKey('alice')), false);
  f.drafts.set(draftKey('alice'), bob.get().draft); // Stale installation must defer to server completion.
  const otherDevice = f.start('alice');
  await otherDevice.load();
  assert.equal(otherDevice.get().phase, 'complete');
  assert.equal(otherDevice.get().draft.goal, 'cutting');
  assert.equal(otherDevice.get().draft.targets.waterGoalL, 2.75);
  assert.equal(setupRoute('complete', false, 'Profile offline', true, 'goal'), null);
});

test('GET failure blocks setup; rejected or unconfirmed PUT retains the draft for retry', async () => {
  const f = fixture(), s = f.start('alice');
  f.fail('GET');
  await s.load();
  assert.equal(s.get().phase, 'failed');
  assert.match(s.get().error, /transport/);
  f.fail('PUT');
  await s.load();
  s.edit({ step: 'targets' });
  const draft = s.get().draft;
  assert.equal(await s.finish(), false);
  assert.equal(s.get().draft, draft);
  assert.equal(s.get().phase, 'setup');
  f.fail('');
  f.unconfirmed(true);
  assert.equal(await s.finish(), false);
  assert.match(s.get().error, /did not confirm/);
  f.unconfirmed(false);
  const [firstSave, repeatedTap] = await Promise.all([s.finish(), s.finish()]);
  assert.equal(firstSave, true);
  assert.equal(repeatedTap, false);
  assert.equal(s.get().phase, 'complete');
});

test('do not show a missing profile before profile readiness, or accept invalid preferences', () => {
  assert.equal(setupRoute('loading', true, '', true, 'goal'), 'onboarding');
  assert.equal(setupRoute('setup', false, '', true, 'goal'), 'onboarding');
  assert.equal(setupRoute('setup', true, 'Offline', true, 'goal'), 'onboarding');
  assert.equal(setupRoute('setup', true, '', true, 'goal'), 'setup-profile');
  assert.equal(setupRoute('setup', true, '', false, 'preferences'), 'preferences');
  assert.throws(() => cleanSettings({ ...defaultSettings, timezone: 'not/a/zone' }), /timezone/);
  assert.throws(() => cleanSettings({ ...defaultSettings, allergies: ['a'.repeat(61)] }), /Allergies/);
  assert.throws(() => restore({ ...fresh, completed: true }, null), /Invalid onboarding/);
});

test('hold a requested deep link until both session and onboarding resolve; never substitute another app screen', () => {
  assert.equal(gatedScreen('nutrition', false, false, null), 'wait');
  assert.equal(gatedScreen('nutrition', true, true, 'onboarding'), 'wait');
  assert.equal(gatedScreen('nutrition', true, true, null), 'show');
  assert.equal(gatedScreen('nutrition', true, false, null), '/');
  assert.equal(gatedScreen('nutrition', true, true, 'targets'), '/targets');
  assert.equal(gatedScreen('index', true, true, null), '/home');
  assert.equal(gatedScreen('verify-code', true, true, 'goal'), '/goal');
});
