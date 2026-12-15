export const MIN_PREVIEW_SECONDS = 10;
export const MAX_PREVIEW_SECONDS = 30;

export function previewDuration(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Invalid preview duration');
  return Math.max(MIN_PREVIEW_SECONDS, Math.min(MAX_PREVIEW_SECONDS, Math.floor(value)));
}

export interface MediaTrack {
  id: string;
  provider: 'itunes';
  title: string;
  artist: string;
  artworkUrl: string | null;
  durationSeconds: number | null;
}

export interface MediaProvider {
  // ESLint's JavaScript rule treats TypeScript interface parameters as unused.
  // eslint-disable-next-line no-unused-vars
  search(query: string, limit: number): Promise<MediaTrack[]>;
  // eslint-disable-next-line no-unused-vars
  resolvePlayback(trackId: string): Promise<{ track: MediaTrack; previewUrl: string }>;
}
