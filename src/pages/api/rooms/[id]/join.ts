import type { APIContext } from 'astro';
import { joinRoom } from '../../../../utils/joinRoom';

export const prerender = false;

export function POST(context: APIContext): Promise<Response> {
  if (!context.params.id) return Promise.resolve(Response.json({ error: 'Room not found' }, { status: 404 }));
  return joinRoom(context, context.params.id);
}
