import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_FOOD_DB } from '../src/data/mock-data.ts';
import { catalogMeal } from '../src/services/catalog-meal.ts';

test('parses the spoken list without conjunctions and scales only the counted item', () => {
  const rows = catalogMeal('2 rotis dal paneer.', INITIAL_FOOD_DB);
  assert.deepEqual(rows.map(row => [row.name, row.serving, row.kcal]), [
    ['Roti', '2 pieces', 240], ['Dal', '1 bowl', 180], ['Paneer', '150 g', 400],
  ]);
});

test('leaves mixed descriptions, negation, and other measurement units to the full parser', () => {
  for (const text of ['2 rotis and soup', 'no paneer', '100 g paneer', '2.5 rotis', '2 bowls dal']) {
    assert.equal(catalogMeal(text, INITIAL_FOOD_DB), null);
  }
});
