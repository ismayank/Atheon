import assert from 'node:assert/strict';
import test from 'node:test';
import { planText } from '../src/services/plan-text.ts';

test('extracts the full reference across pages in DocAI reading order', () => {
  assert.equal(planText({ documents: [{ pages: [
    { page_num: 2, blocks: [{ text: 'Friday' }] },
    { page_num: 1, blocks: [{ reading_order: 2, text: 'Lunch' }, { reading_order: 1, text: 'Monday' }] },
  ] }] }), 'Monday\nLunch\n\nFriday');
  assert.equal(planText({ documents: [{ pages: [{}] }] }), '');
});
