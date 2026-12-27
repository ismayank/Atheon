import assert from 'node:assert/strict';
import test from 'node:test';
import { playbackOwner } from '../src/services/playback-owner.ts';

test('voice survives unrelated route cleanup, but Stop also cancels pending synthesis', () => {
  const ended = [];
  const player = playbackOwner(() => {});
  const voice = player.begin('voice', interrupted => ended.push(interrupted));
  player.stop('home');
  player.stop('chat');
  assert.equal(voice.active(), true);
  player.stop('voice');
  assert.equal(voice.active(), false);
  voice.finish();
  assert.deepEqual(ended, [true]);
});

test('another playback interrupts once, stale completion does not stop its replacement', () => {
  const player = playbackOwner(() => {});
  const ended = [];
  const old = player.begin('voice', value => ended.push(value));
  const next = player.begin('home', value => ended.push(value));
  old.finish();
  assert.equal(next.active(), true);
  next.finish();
  assert.deepEqual(ended, [true, undefined]);
});
