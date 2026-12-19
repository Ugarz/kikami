import type { MediaTrack } from '../../utils/media';

export type CategoryDraft = {
  query: string;
  results: MediaTrack[];
  track: MediaTrack | null;
  searched: boolean;
};

const prefix = (roomId: string, participantId: string) => `kikami:draft:${roomId}:${participantId}:`;
const key = (roomId: string, participantId: string, categoryId: string) =>
  `${prefix(roomId, participantId)}${categoryId}`;

function isTrack(value: unknown): value is MediaTrack {
  if (!value || typeof value !== 'object') return false;
  const track = value as Record<string, unknown>;
  return track.provider === 'itunes' && typeof track.id === 'string'
    && typeof track.title === 'string' && typeof track.artist === 'string'
    && (track.artworkUrl === null || typeof track.artworkUrl === 'string')
    && (track.durationSeconds === null || typeof track.durationSeconds === 'number');
}

export function readDraft(storage: Storage, roomId: string, participantId: string, categoryId: string): CategoryDraft | null {
  const raw = storage.getItem(key(roomId, participantId, categoryId));
  if (raw === null) return null;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object') throw new Error('Invalid preparation draft');
  const draft = value as Record<string, unknown>;
  if (typeof draft.query !== 'string' || draft.query.length > 200 || typeof draft.searched !== 'boolean'
    || !Array.isArray(draft.results) || !draft.results.every(isTrack)
    || (draft.track !== null && !isTrack(draft.track))) throw new Error('Invalid preparation draft');
  return { query: draft.query, searched: draft.searched, results: draft.results, track: draft.track };
}

export function writeDraft(storage: Storage, roomId: string, participantId: string, categoryId: string, draft: CategoryDraft): void {
  storage.setItem(key(roomId, participantId, categoryId), JSON.stringify(draft));
}

export function removeDraft(storage: Storage, roomId: string, participantId: string, categoryId: string): void {
  storage.removeItem(key(roomId, participantId, categoryId));
}

export function clearDrafts(storage: Storage, roomId: string, participantId: string): void {
  const roomPrefix = prefix(roomId, participantId);
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((entry): entry is string => entry !== null && entry.startsWith(roomPrefix));
  for (const entry of keys) storage.removeItem(entry);
}
