import { LABEL_MAX_LENGTH, type RoomMode } from '../db/types';

export const DEFAULT_CATEGORY_DEFS: { label: string; audience: RoomMode }[] = [
  { label: 'Songs for working out', audience: 'kids' },
  { label: 'Songs for sex', audience: 'adult' },
  { label: 'Songs for a hike', audience: 'kids' },
  { label: 'Know the artist, not the song', audience: 'kids' },
  { label: 'Know the song, not the artist', audience: 'kids' },
];

export const DEFAULT_CATEGORIES = DEFAULT_CATEGORY_DEFS.map((category) => category.label);

export function isAllowedInMode(audience: RoomMode, mode: RoomMode): boolean {
  return mode === 'adult' || audience === 'kids';
}

export function parseMode(value: unknown): RoomMode | null {
  return value === undefined ? 'adult' : value === 'adult' || value === 'kids' ? value : null;
}

const defaultCategoryLabels: Record<string, string> = {
  'songs for working out': 'Une musique pour faire du sport',
  'songs for a hike': 'Une musique pour randonner',
  'know the artist, not the song': 'Je connais l’artiste, mais pas la chanson',
  'know the song, not the artist': 'Je connais la chanson, mais pas l’artiste',
};

export function categoryKey(label: string): string {
  return label.trim().toLowerCase();
}

export function displayCategoryLabel(label: string): string {
  return defaultCategoryLabels[categoryKey(label)] ?? label;
}

export function normalizeCategories(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;

  const categories = new Map<string, string>();
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const label = item.trim();
    if (!label || label.length > LABEL_MAX_LENGTH) return null;
    const key = categoryKey(label);
    if (!categories.has(key)) categories.set(key, label);
  }
  return [...categories.values()];
}
