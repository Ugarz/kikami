import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getRoomApiMessage } from './roomApiMessages';

test('translates room creation errors, including errors in arrays', () => {
  assert.equal(getRoomApiMessage('Invalid request body', 'fallback'), 'La requête est invalide.');
  assert.equal(
    getRoomApiMessage(['Room is closed'], 'fallback'),
    'Les inscriptions à ce salon sont fermées.',
  );
});
