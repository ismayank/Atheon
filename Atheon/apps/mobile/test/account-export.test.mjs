import assert from 'node:assert/strict';
import test from 'node:test';
import { encodeAccountExport, downloadAccountJson, writeAccountJson } from '../src/services/account-export.ts';
import { offlineStorage } from '../src/services/storage.ts';

const payload = { version: 1, exportedAt: '2026-01-01T00:00:00Z', account: { id: 'member', nutritionEntries: [{ name: 'Breakfast' }] } };
const json = encodeAccountExport(payload, 'member');

test('only exports the signed-in account’s actual entries', () => {
  assert.deepEqual(JSON.parse(json), payload);
  assert.throws(() => encodeAccountExport(payload, 'other'), /verify/);
  assert.throws(() => encodeAccountExport(null, 'member'), /verify/);
});

test('web requests a named, downloadable JSON file with the account records', async t => {
  let link;
  const clicks = [];
  t.mock.method(URL, 'createObjectURL', blob => { clicks.push(blob); return 'blob:test'; });
  const timer = t.mock.method(globalThis, 'setTimeout', () => 0);
  globalThis.document = {
    createElement: () => link = { click: t.mock.fn(), remove: t.mock.fn() },
    body: { appendChild: t.mock.fn() },
  };
  try {
    downloadAccountJson('account.json', json);
    assert.equal(link.download, 'account.json');
    assert.equal(link.href, 'blob:test');
    assert.equal(link.click.mock.callCount(), 1);
    assert.equal(link.remove.mock.callCount(), 1);
    assert.deepEqual(JSON.parse(await clicks[0].text()), payload);
    const revoke = t.mock.method(URL, 'revokeObjectURL', () => {});
    timer.mock.calls[0].arguments[0]();
    assert.deepEqual(revoke.mock.calls[0].arguments, ['blob:test']);
  } finally { delete globalThis.document; }
});

test('native saves the selected file, but not after an account switch or picker dismissal', async t => {
  const file = { write: t.mock.fn(async () => {}), delete: t.mock.fn() };
  const directory = { createFile: t.mock.fn(() => file) };
  await writeAccountJson(async () => directory, () => {}, 'records.json', json);
  assert.deepEqual(directory.createFile.mock.calls[0].arguments, ['records.json', 'application/json']);
  assert.deepEqual(file.write.mock.calls[0].arguments, [json]);
  await assert.rejects(writeAccountJson(async () => directory, () => { throw Error('changed'); }, 'records.json', json));
  await assert.rejects(writeAccountJson(async () => { throw Error('cancel'); }, () => {}, 'records.json', json));
  assert.equal(directory.createFile.mock.callCount(), 1);
  file.write.mock.mockImplementation(async () => { throw Error('no space'); });
  await assert.rejects(writeAccountJson(async () => directory, () => {}, 'records.json', json), /no space/);
  assert.equal(file.delete.mock.callCount(), 1);
});

test('explicit local clear removes only app cache keys and surfaces storage failures', async () => {
  const keys = ['atehon_kv_rewards:one', 'unrelated', 'atehon_kv_draft'];
  globalThis.window = { localStorage: {
    get length() { return keys.length; },
    key: i => keys[i], removeItem: key => keys.splice(keys.indexOf(key), 1),
  } };
  try {
    await offlineStorage.clearAllStrict();
    assert.deepEqual(keys, ['unrelated']);
    keys.push('atehon_kv_example');
    window.localStorage.removeItem = () => { throw Error('storage denied'); };
    await assert.rejects(offlineStorage.clearAllStrict(), /storage denied/);
  } finally { delete globalThis.window; }
});
