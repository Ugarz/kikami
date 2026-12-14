import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getRoomApiMessage } from './roomApiMessages';

test('translates room creation errors, including errors in arrays', () => {
  assert.equal(getRoomApiMessage('Invalid request body', 'fallback'), 'La requête est invalide.');
  assert.equal(
    getRoomApiMessage(['Round duration must be between 10 and 300 seconds'], 'fallback'),
    'La durée d’une manche doit être comprise entre 10 et 300 secondes.',
  );
});
