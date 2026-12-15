import type { MediaProvider, MediaTrack } from './media';

export class MediaError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function parseTrack(value: unknown): { track: MediaTrack; previewUrl: string } | null {
  if (!isRecord(value) || value.kind !== 'song' || !Number.isSafeInteger(value.trackId)
    || typeof value.trackName !== 'string' || !value.trackName.trim()
    || typeof value.artistName !== 'string' || !value.artistName.trim()) return null;
  const previewUrl = httpsUrl(value.previewUrl);
  if (!previewUrl) return null;
  return {
    track: {
      id: String(value.trackId),
      provider: 'itunes',
      title: value.trackName,
      artist: value.artistName,
      artworkUrl: httpsUrl(value.artworkUrl100),
      durationSeconds: typeof value.trackTimeMillis === 'number' && Number.isFinite(value.trackTimeMillis)
        ? value.trackTimeMillis / 1000 : null,
    },
    previewUrl,
  };
}

export class ITunesProvider implements MediaProvider {
  private readonly country: string;
  private readonly fetcher: typeof fetch;

  constructor(
    country = 'FR',
    fetcher: typeof fetch = fetch,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) throw new Error('ITUNES_COUNTRY must be a two-letter country code');
    this.country = country;
    this.fetcher = fetcher;
  }

  private async request(path: 'search' | 'lookup', params: Record<string, string>): Promise<unknown[]> {
    const url = new URL(`https://itunes.apple.com/${path}`);
    url.search = new URLSearchParams({ ...params, country: this.country }).toString();
    let response: Response;
    try {
      response = await this.fetcher(url, { signal: AbortSignal.timeout(8000) });
    } catch (error) {
      console.error('iTunes request failed:', error);
      throw new MediaError('Music service unavailable', 502);
    }
    if (!response.ok) {
      throw new MediaError(response.status === 429 ? 'Music service rate limit reached' : 'Music service unavailable',
        response.status === 429 ? 429 : 502);
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      console.error('Invalid iTunes response:', error);
      throw new MediaError('Invalid music service response', 502);
    }
    if (!isRecord(body) || !Array.isArray(body.results)) {
      throw new MediaError('Invalid music service response', 502);
    }
    return body.results;
  }

  async search(query: string, limit: number): Promise<MediaTrack[]> {
    const results = await this.request('search', {
      term: query, media: 'music', entity: 'song', limit: String(limit),
    });
    return results.flatMap((result) => {
      const parsed = parseTrack(result);
      return parsed ? [parsed.track] : [];
    });
  }

  async resolvePlayback(trackId: string): Promise<{ track: MediaTrack; previewUrl: string }> {
    if (!/^[1-9]\d{0,19}$/.test(trackId)) throw new MediaError('Invalid track ID', 400);
    const results = await this.request('lookup', { id: trackId, entity: 'song' });
    const track = results.map(parseTrack).find((result) => result?.track.id === trackId);
    if (!track) throw new MediaError('Preview unavailable', 404);
    return track;
  }
}

export function musicProvider(): ITunesProvider {
  return new ITunesProvider((process.env.ITUNES_COUNTRY ?? 'FR').toUpperCase());
}
