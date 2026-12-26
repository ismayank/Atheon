import assert from 'node:assert/strict';
import test from 'node:test';
import { bindAccountRequest } from '../src/services/account-request.ts';

const first = { user: { id: 'first' }, tokens: { accessToken: 'one' } };
const second = { user: { id: 'second' }, tokens: { accessToken: 'two' } };
const authorized = (session, run) => run(session.tokens.accessToken);

test('a link request uses the captured account, not a caller-supplied bearer', async () => {
  const link = bindAccountRequest('first', () => first, authorized, async (_, { headers }) => {
    assert.equal(headers.get('authorization'), 'Bearer one');
    assert.equal(headers.get('x-request-id'), 'test');
    return 'linked';
  });
  const headers = new Headers({ authorization: 'Bearer stale', 'x-request-id': 'test' });
  assert.equal(await link('/auth/google/link', { headers }), 'linked');
  assert.equal(headers.get('authorization'), 'Bearer stale');
});

test('account changes block stale requests and discard in-flight results', async () => {
  let session = first;
  let calls = 0;
  const request = bindAccountRequest('first', () => session, authorized, async () => {
    calls++;
    session = second;
    return 'first account response';
  });
  await assert.rejects(request('/profile'), /Account changed/);
  await assert.rejects(request('/auth/google/link'), /Account changed/);
  assert.equal(calls, 1);
});
