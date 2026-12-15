import type { APIContext } from 'astro';
import { DEFAULT_CATEGORY_DEFS, isAllowedInMode, parseMode } from '../../utils/categories';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  const mode = parseMode(context.url.searchParams.get('mode') ?? undefined);
  if (!mode) return Response.json({ error: 'Invalid room mode' }, { status: 400 });
  const categories = DEFAULT_CATEGORY_DEFS
    .filter((category) => isAllowedInMode(category.audience, mode))
    .map(({ slug, label }) => ({ slug, label }));
  return Response.json({ categories });
}
