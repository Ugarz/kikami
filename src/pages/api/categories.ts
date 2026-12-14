import { db, customCategories } from '../../db';
import { DEFAULT_CATEGORIES, categoryKey } from '../../utils/categories';

export const prerender = false;

export async function GET(): Promise<Response> {
  try {
    const saved = await db.select().from(customCategories);
    const labels = new Map(DEFAULT_CATEGORIES.map((label) => [categoryKey(label), label]));
    for (const category of saved) {
      if (!labels.has(category.key)) labels.set(category.key, category.label);
    }
    return Response.json({ categories: [...labels.values()] });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return Response.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}
