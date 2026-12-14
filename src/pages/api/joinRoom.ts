import type { APIContext } from 'astro';
import { joinRoom } from '../../utils/joinRoom';

export const prerender = false;

export function POST(context: APIContext): Promise<Response> {
  return joinRoom(context);
}
