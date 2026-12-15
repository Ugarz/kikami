export interface Answer {
  title: string;
  artist: string;
  categoryId: string | null;
  ownerId: string | null;
}

export interface Solution {
  title: string;
  artist: string;
  categoryId: string;
  ownerId: string;
}

export const MAX_POINTS_PER_ROUND = 4;

export function normalizeText(value: string): string {
  return value
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/\b(feat|ft|featuring)\b.*$/, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

export function textMatches(guess: string, expected: string): boolean {
  const a = normalizeText(guess);
  const b = normalizeText(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  const tolerance = Math.floor(Math.max(a.length, b.length) / 5);
  return distance(a, b) <= tolerance;
}

export function scoreAnswer(answer: Answer, solution: Solution): number {
  return Number(textMatches(answer.title, solution.title))
    + Number(textMatches(answer.artist, solution.artist))
    + Number(answer.categoryId === solution.categoryId)
    + Number(answer.ownerId === solution.ownerId);
}
