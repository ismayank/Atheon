import assert from 'node:assert/strict';
import test from 'node:test';
import { createReminderSchedules } from '../src/services/reminder-schedules.ts';

function fixture() {
  const ids = new Set(['another-feature']);
  const state = { owner: 'a', consent: true };
  const os = {
    list: async () => [...ids], allow: async () => state.consent,
    schedule: async id => ids.add(id), cancel: async id => ids.delete(id),
  };
  return { os, ids, state, service: createReminderSchedules(os, () => state.owner) };
}
test('consent is required; repeated enables do not duplicate; disable cancels only that reminder', async () => {
  const { service, state, ids, os } = fixture();
  state.consent = false;
  await assert.rejects(service.set('a', 'water', true), /disabled/);
  assert.deepEqual([...ids], ['another-feature']);
  state.consent = true;
  let calls = 0;
  os.schedule = async id => { calls++; ids.add(id); };
  await Promise.all([service.set('a', 'water', true), service.set('a', 'water', true)]);
  assert.equal(calls, 1);
  await service.set('a', 'bedtime', true);
  await service.set('a', 'water', false);
  assert.deepEqual(await service.list('a'), ['bedtime']);
});
test('switch, restore and logout remove stale OS schedules without touching unrelated notifications', async () => {
  const { service, state, ids } = fixture();
  await service.set('a', 'workout', true);
  state.owner = 'b';
  await service.set('b', 'water', true);
  await service.keepOnly('b');
  await assert.rejects(service.set('a', 'workout', true), /changed/);
  assert.deepEqual(await service.list('b'), ['water']);
  assert.equal(ids.size, 2);
  await service.keepOnly();
  assert.deepEqual([...ids], ['another-feature']);
});
test('account change during native permission or scheduling cannot leave an orphan', async () => {
  const { service, os, ids, state } = fixture();
  os.allow = async () => { state.owner = 'b'; return true; };
  await assert.rejects(service.set('a', 'water', true), /changed/);
  os.allow = async () => true;
  os.schedule = async id => { ids.add(id); state.owner = undefined; };
  await assert.rejects(service.set('b', 'water', true), /changed/);
  assert.deepEqual([...ids], ['another-feature']);
});
