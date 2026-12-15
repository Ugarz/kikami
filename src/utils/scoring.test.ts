import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { scoreAnswer, textMatches } from './scoring';

test('matches text ignoring case, accents, punctuation and feat. suffixes', () => {
  assert.ok(textMatches('  Déjà Vu!', 'deja vu'));
  assert.ok(textMatches('Get Lucky (Radio Edit)', 'get lucky'));
  assert.ok(textMatches('Daft Punk', 'Daft Punk feat. Pharrell'));
  assert.ok(textMatches('Bohemian Rhapsodi', 'Bohemian Rhapsody'));
  assert.ok(!textMatches('Queen', 'Muse'));
  assert.ok(!textMatches('', ''));
});

test('awards one point per correct field, up to four', () => {
  const solution = { title: 'Alive', artist: 'Daft Punk', categoryId: 'c1', ownerId: 'p1' };
  assert.equal(scoreAnswer({ ...solution }, solution), 4);
  assert.equal(scoreAnswer({ title: 'Alive', artist: 'x', categoryId: 'c2', ownerId: 'p1' }, solution), 2);
  assert.equal(scoreAnswer({ title: '', artist: '', categoryId: null, ownerId: null }, solution), 0);
});
