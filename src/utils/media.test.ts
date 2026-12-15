import assert from 'node:assert/strict';
import test from 'node:test';
import { ITunesProvider, MediaError } from './itunes';
import { previewDuration } from './media';

const song = {
  kind: 'song', trackId: 123, trackName: 'A song', artistName: 'An artist',
  artworkUrl100: 'https://example.com/art.jpg', previewUrl: 'https://example.com/preview.m4a',
  trackTimeMillis: 200000,
};

test('preview duration is clamped and rejects non-finite values', () => {
  assert.equal(previewDuration(-1), 10);
  assert.equal(previewDuration(10), 10);
  assert.equal(previewDuration(22.9), 22);
  assert.equal(previewDuration(30), 30);
  assert.equal(previewDuration(100), 30);
  assert.throws(() => previewDuration(NaN));
  assert.throws(() => previewDuration(Infinity));
});

test('iTunes search and lookup normalize playable songs', async () => {
  const urls: URL[] = [];
  const fetcher: typeof fetch = async (input) => {
    urls.push(new URL(String(input)));
    return Response.json({ results: [song, { ...song, trackId: 124, previewUrl: null }] });
  };
  const provider = new ITunesProvider('FR', fetcher);
  const tracks = await provider.search('A song', 5);
  assert.deepEqual(tracks, [{
    id: '123', provider: 'itunes', title: 'A song', artist: 'An artist',
    artworkUrl: 'https://example.com/art.jpg', durationSeconds: 200,
  }]);
  assert.equal(urls[0].searchParams.get('country'), 'FR');
  assert.equal(urls[0].searchParams.get('term'), 'A song');
  const resolved = await provider.resolvePlayback('123');
  assert.equal(resolved.previewUrl, 'https://example.com/preview.m4a');
  assert.equal(urls[1].pathname, '/lookup');
  await assert.rejects(() => provider.resolvePlayback('124'), (error: unknown) =>
    error instanceof MediaError && error.status === 404);
  await assert.rejects(() => provider.resolvePlayback('../123'), (error: unknown) =>
    error instanceof MediaError && error.status === 400);
});

test('iTunes reports rate limits and invalid responses explicitly', async () => {
  const limited = new ITunesProvider('FR', async () => new Response(null, { status: 429 }));
  await assert.rejects(() => limited.search('song', 5), (error: unknown) =>
    error instanceof MediaError && error.status === 429);
  const invalid = new ITunesProvider('FR', async () => Response.json({ unexpected: true }));
  await assert.rejects(() => invalid.search('song', 5), (error: unknown) =>
    error instanceof MediaError && error.status === 502);
  assert.throws(() => new ITunesProvider('invalid'));
});

test('iTunes reports network timeouts as service failures', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const provider = new ITunesProvider('FR', async () => {
    throw new DOMException('Timed out', 'TimeoutError');
  });
  await assert.rejects(() => provider.search('song', 5), (error: unknown) =>
    error instanceof MediaError && error.status === 502);
  assert.equal(log.mock.callCount(), 1);
});
