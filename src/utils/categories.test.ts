import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { displayCategoryLabel, normalizeCategories } from './categories';

test('displays existing default categories in French without changing custom labels', () => {
  assert.equal(displayCategoryLabel('Songs for working out'), 'Une musique pour faire du sport');
  assert.equal(displayCategoryLabel('  SONGS FOR A HIKE  '), 'Une musique pour une balade en nature');
  assert.equal(displayCategoryLabel('My personal category'), 'My personal category');
});

test('normalizes and deduplicates selected categories', () => {
  assert.deepEqual(normalizeCategories(['  Sport ', 'SPORT', 'Summer']), ['Sport', 'Summer']);
});

test('rejects empty or invalid category selections', () => {
  for (const value of [[], [' '], ['x'.repeat(51)], ['valid', 1], null]) {
    assert.equal(normalizeCategories(value), null);
  }
});
