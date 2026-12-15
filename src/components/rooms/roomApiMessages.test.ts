import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getAudioPlaybackMessage, getRoomApiMessage } from './roomApiMessages';

test('translates room creation errors, including errors in arrays', () => {
  assert.equal(getRoomApiMessage('Invalid request body', 'fallback'), 'La requête est invalide.');
  assert.equal(
    getRoomApiMessage(['Room is closed'], 'fallback'),
    'Les inscriptions à ce salon sont fermées.',
  );
});

test('distinguishes unsupported AAC from network and unavailable media errors', () => {
  assert.match(getAudioPlaybackMessage(4, false), /lien de reprise.*Firefox ou Chrome/);
  assert.match(getAudioPlaybackMessage(4, true), /indisponible/);
  assert.match(getAudioPlaybackMessage(2, false), /connexion Internet/);
  assert.match(getAudioPlaybackMessage(3, false), /décoder/);
});
