import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionAccess } from '../src/services/session-access.ts';

const expired = { user: { id: 'a' }, tokens: { accessToken: 'expired', refreshToken: 'old' } };
const renewed = { user: expired.user, tokens: { accessToken: 'new', refreshToken: 'rotated' } };
const denied = new Error('unauthorized');
async function request(token) {
  if (token === 'expired') throw denied;
  return token;
}

test('concurrent unauthorized reads share one rotation and retry with the new token', async () => {
  let current = expired;
  let calls = 0;
  const access = createSessionAccess({
    current: () => current,
    refresh: async (token) => {
      calls++;
      assert.equal(token, 'old');
      return renewed;
    },
    replace: async (session) => {
      current = session;
    },
    unauthorized: (e) => e === denied,
  });
  assert.deepEqual(await Promise.all([access(expired, request), access(expired, request)]), [
    'new',
    'new',
  ]);
  assert.equal(calls, 1);
  assert.equal(current, renewed);
});

test('revoked sessions are removed; transport errors preserve the session', async () => {
  for (const failure of [denied, new Error('offline')]) {
    let current = expired;
    const access = createSessionAccess({
      current: () => current,
      refresh: async () => {
        throw failure;
      },
      replace: async (session) => {
        current = session;
      },
      unauthorized: (e) => e === denied,
    });
    await assert.rejects(access(expired, request), failure);
    assert.equal(current, failure === denied ? null : expired);
  }
});

test('sign-out during refresh cannot restore the previous account', async () => {
  let current = expired;
  const access = createSessionAccess({
    current: () => current,
    refresh: async () => {
      current = null;
      return renewed;
    },
    replace: async () => assert.fail('stale session persisted'),
    unauthorized: (e) => e === denied,
  });
  await assert.rejects(access(expired, request), /Account changed/);
});
