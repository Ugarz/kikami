import { LABEL_MAX_LENGTH } from '../db/types';

export const DEFAULT_CATEGORIES = [
  'Songs for working out',
  'Songs for sex',
  'Know the artist, not the song',
  'Know the song, not the artist',
];

const defaultCategoryLabels: Record<string, string> = {
  'songs for working out': 'Une musique pour faire du sport',
  'songs for sex': 'Une musique pour faire l’amour',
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
