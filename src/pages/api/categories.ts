import type { APIContext } from 'astro';
import { db, customCategories } from '../../db';
import { DEFAULT_CATEGORY_DEFS, categoryKey, isAllowedInMode, parseMode } from '../../utils/categories';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const mode = parseMode(context.url.searchParams.get('mode') ?? undefined);
    if (!mode) return Response.json({ error: 'Invalid room mode' }, { status: 400 });
    const saved = await db.select().from(customCategories);
    const labels = new Map(DEFAULT_CATEGORY_DEFS
      .filter((category) => isAllowedInMode(category.audience, mode))
      .map((category) => [categoryKey(category.label), category.label]));
    for (const category of saved) {
      if (isAllowedInMode(category.audience, mode) && !labels.has(category.key)) labels.set(category.key, category.label);
    }
    return Response.json({ categories: [...labels.values()] });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return Response.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}
