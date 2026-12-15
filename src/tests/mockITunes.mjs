const originalFetch = globalThis.fetch;
const tracks = new Map([
  ['101', ['Host secret', 'Host artist']],
  ['102', ['Player secret', 'Player artist']],
  ['103', ['Changed', 'Artist']],
  ['104', ['Slow track', 'Artist']],
]);

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname !== 'itunes.apple.com') return originalFetch(input, init);
  const song = (id, [title, artist]) => ({
    kind: 'song', trackId: Number(id), trackName: title, artistName: artist,
    artworkUrl100: 'https://example.com/cover.jpg',
    previewUrl: process.env.TEST_PREVIEW_URL ?? 'https://example.com/preview.m4a',
    trackTimeMillis: 180000,
  });
  if (url.pathname === '/search') {
    if (url.searchParams.get('term') === 'empty') return Response.json({ results: [] });
    if (url.searchParams.get('term') === 'limit') return new Response(null, { status: 429 });
    if (url.searchParams.get('term') === 'invalid') return Response.json({ bad: true });
    return Response.json({ results: [...tracks].map(([id, names]) => song(id, names)) });
  }
  const id = url.searchParams.get('id');
  const names = tracks.get(id);
  if (id === '104') await new Promise((resolve) => setTimeout(resolve, 500));
  return Response.json({ results: names ? [song(id, names)] : [] });
};
