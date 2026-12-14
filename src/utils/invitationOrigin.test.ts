import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getInvitationOrigin } from './invitationOrigin';

test('uses the configured LAN address for localhost invitations and keeps the port', () => {
  const previous = process.env.KIKAMI_NETWORK_HOST;
  try {
    process.env.KIKAMI_NETWORK_HOST = '192.168.1.50';
    assert.equal(getInvitationOrigin('http://localhost:4321/room/ABCD'), 'http://192.168.1.50:4321');
    assert.equal(getInvitationOrigin('http://127.0.0.1:4321/room/ABCD'), 'http://192.168.1.50:4321');
    assert.equal(getInvitationOrigin('https://quiz.ugoarzur.fr/room/ABCD'), 'https://quiz.ugoarzur.fr');
    process.env.KIKAMI_NETWORK_HOST = 'not-an-ip';
    assert.throws(() => getInvitationOrigin('http://localhost:4321/room/ABCD'), /private IPv4/);
  } finally {
    if (previous === undefined) delete process.env.KIKAMI_NETWORK_HOST;
    else process.env.KIKAMI_NETWORK_HOST = previous;
  }
});
