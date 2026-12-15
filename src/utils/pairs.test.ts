import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isValidGuess, remainingPairs } from './pairs';

const tracks = [
  { id: 't1', categoryId: 'c1', participantId: 'a' },
  { id: 't2', categoryId: 'c2', participantId: 'a' },
  { id: 't3', categoryId: 'c1', participantId: 'b' },
  { id: 't4', categoryId: 'c2', participantId: 'b' },
];

test('keeps only unrevealed tracks that are not the player’s own', () => {
  const pairs = remainingPairs(tracks, ['t1', 't3', 't2', 't4'], 2, 'a');
  assert.deepEqual(pairs, [{ categoryId: 'c2', ownerId: 'b' }]);
  assert.equal(remainingPairs(tracks, ['t1', 't3', 't2', 't4'], 0, 'a').length, 2);
});

test('rejects guesses that no remaining track can match', () => {
  const pairs = [{ categoryId: 'c1', ownerId: 'b' }, { categoryId: 'c2', ownerId: 'c' }];
  assert.ok(isValidGuess(pairs, 'c1', 'b'));
  assert.ok(isValidGuess(pairs, null, 'c'));
  assert.ok(!isValidGuess(pairs, 'c1', 'c'));
  assert.ok(!isValidGuess(pairs, 'c3', null));
});
