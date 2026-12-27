import assert from 'node:assert/strict';
import test from 'node:test';
import { conversation, createCoachApi } from '../src/services/coach-api.ts';

function fixture(...responses) {
  const calls = [];
  const api = createCoachApi(async (path, init) => {
    calls.push([path, init?.body && JSON.parse(init.body)]);
    assert.ok(responses.length, `Unexpected request: ${path}`);
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  return { api, calls };
}

test('opens account history and continues the selected thread; summary is per-reply opt-in', async () => {
  const thread = { id: 'thread', title: 'My workout' };
  const messages = [{ role: 'USER', content: 'Hello' }];
  const reply = { conversationId: thread.id, reply: 'Answer' };
  const { api, calls } = fixture([thread], { ...thread, messages }, reply, reply);
  const [selected] = await api.threads();
  assert.deepEqual((await api.history(selected.id)).messages, messages);
  await api.chat('Follow up', selected.id);
  await api.chat('My week?', selected.id, true);
  assert.deepEqual(calls, [
    ['/ai/conversations', undefined], ['/ai/conversations/thread', undefined],
    ['/ai/chat', { prompt: 'Follow up', conversationId: 'thread' }],
    ['/ai/chat', { prompt: 'My week?', conversationId: 'thread', includeSummary: true }],
  ]);
});

test('text and voice share the selected conversation and restore it after reopening', async () => {
  const threads = [{ id: 'recent', title: 'Today' }, { id: 'old', title: 'Last week' }];
  let selected = null;
  const storage = { read: async () => selected, write: async id => { selected = id; } };
  const messages = [{ role: 'USER', content: 'Plan?' }, { role: 'ASSISTANT', content: 'Rest.' }];
  const response = { reply: 'Follow up', conversationId: 'old' };
  const { api, calls } = fixture(threads, { ...threads[0], messages: [] }, threads, { ...threads[1], messages },
    threads, { ...threads[1], messages }, response, response);
  const text = conversation(api, storage);
  await text.restore();
  assert.equal(text.snapshot().id, 'recent');
  await text.open('old');
  const resumed = conversation(api, storage);
  await resumed.restore();
  assert.deepEqual(resumed.snapshot().messages, messages);
  const turn = resumed.send('Text', 'en-IN', true);
  assert.equal(await resumed.send('Duplicate', 'en-IN'), undefined);
  await turn;
  await resumed.send('Spoken', 'hi-IN');
  assert.deepEqual(calls.slice(-2).map(c => c[1]), [
    { conversationId: 'old', prompt: 'Text', language: 'en-IN', includeSummary: true },
    { conversationId: 'old', prompt: 'Spoken', language: 'hi-IN' },
  ]);
  assert.equal(resumed.snapshot().messages.length, 6);
  await resumed.startNew();
  const fresh = conversation(fixture(threads).api, storage);
  await fresh.restore();
  assert.deepEqual(fresh.snapshot().messages, []);
});

test('failed history restoration never sends the prompt as an unrelated new conversation', async () => {
  const { api, calls } = fixture([{ id: 'old' }], new Error('History unavailable'));
  const chat = conversation(api);
  assert.equal(await chat.send('Continue', 'en-IN'), undefined);
  assert.equal(chat.snapshot().error, 'History unavailable');
  assert.equal(chat.snapshot().loaded, false);
  assert.equal(calls.length, 2);
});

test('parse previews do not log; explicit saves map estimates and omit unknown weight', async () => {
  const item = { name: 'Dal', serving: '1 bowl', kcal: 201, p: 9, c: 24, f: 2 };
  const set = { exercise: 'Row', reps: 8, weightKg: null };
  const { api, calls } = fixture({ items: [item] }, { sets: [set] }, { id: 'meal' }, { id: 'set' });
  const [meal] = await api.previewMeal('Dal');
  const [row] = await api.previewWorkout('Row for 8');
  assert.deepEqual(calls.map(([p]) => p), ['/ai/parse-meal', '/ai/parse-workout']);
  await api.logMeal(meal, 'LUNCH');
  await api.logSet('active', { sessionExerciseId: 'selected' }, row);
  assert.deepEqual(calls.slice(2), [
    ['/meals', { name: 'Dal', mealType: 'LUNCH', calories: 201, proteinGrams: 9, carbsGrams: 24, fatGrams: 2, quantity: 1, quantityUnit: '1 bowl' }],
    ['/workouts/active/sets', { sessionExerciseId: 'selected', reps: 8 }],
  ]);
});

test('duplicate exercises use distinct session entries; catalog lookup does not create exercises', async () => {
  const { api, calls } = fixture([{ id: 'catalog', name: 'Cable Row' }]);
  const workout = { exercises: ['a', 'b'].map((id, i) => ({ id, exerciseName: 'Squat', order: i + 1 })) };
  const matches = await api.exercises(workout, 'squat');
  assert.deepEqual(matches.map(m => m.target), [{ sessionExerciseId: 'a' }, { sessionExerciseId: 'b' }]);
  assert.deepEqual((await api.exercises(workout, 'cable row'))[0].target, { exerciseId: 'catalog' });
  assert.deepEqual(calls, [['/exercises?q=cable%20row&limit=20', undefined]]);
});

test('logging does not report success without a backend receipt', async () => {
  const { api } = fixture(null);
  await assert.rejects(api.logSet('session', { exerciseId: 'row' }, { reps: 3, weightKg: 20 }), /not acknowledged/);
});

test('STT and TTS use the backend, reject empty results, and do not invent success', async () => {
  const offline = new Error('Server unavailable');
  const { api, calls } = fixture({ transcript: '  hello ' }, { transcript: '' }, { mimeType: 'audio/wav', audioBase64: 'YQ==' }, {}, offline);
  const recording = { audioBase64: 'YQ==', mimeType: 'audio/webm' };
  assert.equal(await api.transcribe(recording, 'hi-IN'), 'hello');
  await assert.rejects(api.transcribe(recording, 'en-IN'), /No speech/);
  assert.equal(await api.speech('hello', 'en-IN'), 'data:audio/wav;base64,YQ==');
  await assert.rejects(api.speech('hello', 'en-IN'), /No playable audio/);
  await assert.rejects(api.chat('hello'), offline);
  assert.deepEqual(calls[0], ['/ai/speech-to-text', { ...recording, language: 'hi-IN' }]);
  assert.deepEqual(calls[2], ['/ai/text-to-speech', { text: 'hello', language: 'en-IN' }]);
});
