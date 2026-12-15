import { LABEL_MAX_LENGTH, type RoomMode } from '../db/types';

export interface CategoryInput {
  slug: string;
  label: string;
}

export interface CategoryDef extends CategoryInput {
  audience: RoomMode;
}

export function slugify(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const KIDS_LABELS = [
  'Une musique que tout le monde connait',
  'Une musique que tout le monde connait mais dont l’artiste est inconnu',
  'Une musique dont l’interprète est connu mais pas le morceau',
  'Une musique qui te met le smile direct',
  'Une musique pour accompagner les soirées chialiade',
  'Une musique de niche que personne ne connait sauf toi',
  'Une musique que tu ne peux pas écouter car tu la détestes',
  'Une musique tombée dans l’oubli mais qui méritait pas',
  'Une musique que tu as découvert récemment',
  'Une musique honteuse que tu surkiffes',
  'Une vraie musique de brunch',
  'Une musique qui te motive pour faire du sport',
  'Une musique de colère',
  'Une musique pour un roadtrip',
  'Une musique pour s’endormir',
];

const ADULT_LABELS = ['Une bonne musique pour le sexe'];

const toDefs = (labels: string[], audience: RoomMode): CategoryDef[] =>
  labels.map((label) => ({ slug: slugify(label), label, audience }));

export const DEFAULT_CATEGORY_DEFS: CategoryDef[] = [
  ...toDefs(KIDS_LABELS, 'kids'),
  ...toDefs(ADULT_LABELS, 'adult'),
];

export function isAllowedInMode(audience: RoomMode, mode: RoomMode): boolean {
  return mode === 'adult' || audience === 'kids';
}

export function parseMode(value: unknown): RoomMode | null {
  return value === undefined ? 'adult' : value === 'adult' || value === 'kids' ? value : null;
}

// Accepts `{ slug?, label }` items; the slug is always derived from the label
export function normalizeCategories(value: unknown): CategoryInput[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;

  const categories = new Map<string, CategoryInput>();
  for (const item of value) {
    if (!item || typeof item !== 'object') return null;
    const label = typeof (item as { label?: unknown }).label === 'string' ? (item as { label: string }).label.trim() : '';
    if (!label || label.length > LABEL_MAX_LENGTH) return null;
    const slug = slugify(label);
    if (!slug) return null;
    if (!categories.has(slug)) categories.set(slug, { slug, label });
  }
  return [...categories.values()];
}
